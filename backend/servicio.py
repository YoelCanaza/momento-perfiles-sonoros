"""Carga del modelo exportado por el notebook y consultas sobre el catálogo de canciones.

Todo lo que se calcula aquí sale de los artefactos de `datos/` (copiados desde
`notebook/artefactos/`): el pipeline de scikit-learn (joblib), su versión JSON y el
catálogo de 81 128 canciones con su perfil asignado.
"""

from __future__ import annotations

import json
import unicodedata
from functools import cached_property
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

DATOS = Path(__file__).resolve().parent / "datos"

ETIQUETAS = {
    "danceability": "Bailabilidad",
    "energy": "Energía",
    "valence": "Positividad",
    "acousticness": "Acústica",
    "instrumentalness": "Instrumental",
    "speechiness": "Habla",
    "liveness": "En vivo",
    "loudness": "Volumen",
    "tempo": "Tempo",
    "duration_ms": "Duración",
}


def normalizar(texto: str) -> str:
    """Minúsculas y sin tildes, para buscar "cancion" y encontrar "Canción"."""
    texto = unicodedata.normalize("NFKD", str(texto))
    return "".join(c for c in texto if not unicodedata.combining(c)).lower()


def slug(nombre: str) -> str:
    return normalizar(nombre).replace(" ", "-")


class Catalogo:
    def __init__(self, carpeta: Path = DATOS):
        paquete = joblib.load(carpeta / "modelo_perfiles.joblib")
        self.pipeline = paquete["pipeline"]
        self.json = json.loads((carpeta / "modelo_perfiles.json").read_text(encoding="utf-8"))
        self.features: list[str] = self.json["features"]

        # idx del cluster -> información del perfil
        self.perfil_por_idx = {int(k): v for k, v in self.json["perfiles"].items()}
        self.orden: list[str] = self.json["orden"]
        self.idx_por_nombre = {v["nombre"]: k for k, v in self.perfil_por_idx.items()}
        self.centroides = np.asarray(self.json["centroides_escalados"], dtype=float)

        df = pd.read_csv(carpeta / "canciones_app.csv.gz")
        df["generos"] = df["generos"].fillna("").str.split("|")
        df["artistas"] = df["artists"].fillna("").str.replace(";", ", ", regex=False)
        df["clave"] = (df["track_name"].fillna("") + " " + df["artistas"]).map(normalizar)
        self.df = df.reset_index(drop=True)
        self.indice = pd.Series(self.df.index, index=self.df["track_id"])

        sel = carpeta / "seleccion.json"
        self.seleccion_cfg = json.loads(sel.read_text(encoding="utf-8")) if sel.exists() else {"ids": [], "generos": []}
        alt = set(self.seleccion_cfg["generos"])
        self.df["alternativo"] = self.df["generos"].map(lambda gs: bool(alt.intersection(gs)))

        # Variables escaladas con el mismo preprocesador del modelo (log1p + StandardScaler)
        preproc = self.pipeline[:-1]
        self.X = np.asarray(preproc.transform(self.df[self.features]), dtype=np.float32)

        # Índice género -> filas, para filtrar por géneros sin recorrer todo el catálogo.
        pares = self.df["generos"].explode()
        pares = pares[pares != ""]
        self.filas_genero = {g: idx.to_numpy() for g, idx in pares.groupby(pares).groups.items()}

        # Precalcula lo que usa la primera visita (en un servidor lento evita esperas de segundos).
        self.perfiles, self.generos, self.mapa, self.mapa_binario

    # ------------------------------------------------------------------ perfiles
    @cached_property
    def perfiles(self) -> list[dict]:
        total = len(self.df)
        # Géneros característicos: qué fracción de las canciones de cada género cae en cada perfil
        pares = self.df[["perfil", "generos"]].explode("generos")
        pares = pares[pares["generos"] != ""]
        cruce = pd.crosstab(pares["generos"], pares["perfil"])
        fraccion = cruce.div(cruce.sum(axis=1), axis=0)
        salida = []
        for nombre in self.orden:
            idx = self.idx_por_nombre[nombre]
            info = self.perfil_por_idx[idx]
            sub = self.df[self.df["perfil"] == nombre]
            fr = fraccion[nombre][cruce[nombre] >= 100].sort_values(ascending=False).head(6)
            salida.append({
                "id": slug(nombre),
                "idx": idx,
                "nombre": nombre,
                "momento": info["momento"],
                "color": info["color"],
                "n": int(len(sub)),
                "pct": round(100 * len(sub) / total, 1),
                "z": dict(zip(self.features, np.round(self.centroides[idx], 3).tolist())),
                "medianas": {f: float(sub[f].median()) for f in self.features},
                "popularidad_mediana": float(sub["popularity"].median()),
                "generos_top": [
                    {"genero": g, "n": int(cruce.at[g, nombre]), "pct_del_genero": round(100 * float(f), 1)}
                    for g, f in fr.items()
                ],
            })
        return salida

    def perfil(self, id_: str) -> dict | None:
        return next((p for p in self.perfiles if p["id"] == id_), None)

    def modelo(self) -> dict:
        j = self.json
        return {
            "proyecto": j["proyecto"],
            "algoritmo": j["algoritmo"],
            "k": j["k"],
            "n_canciones": j["n_canciones"],
            "features": [{"id": f, "etiqueta": ETIQUETAS[f]} for f in self.features],
            "metricas": j["metricas"],
            "versiones": j["versiones"],
            "dataset": j["dataset"],
            "escalador": {"media": j["scaler_mean"], "escala": j["scaler_scale"], "log1p": j["log1p"]},
            "perfiles": self.perfiles,
        }

    # ---------------------------------------------------------------- canciones
    def _cancion(self, i: int) -> dict:
        fila = self.df.iloc[i]
        return {
            "id": fila["track_id"],
            "nombre": fila["track_name"],
            "artistas": fila["artistas"],
            "album": fila["album_name"],
            "popularidad": int(fila["popularity"]),
            "explicita": bool(fila["explicit"]),
            "perfil": slug(fila["perfil"]),
            "macro": fila["macro"],
            "generos": [g for g in fila["generos"] if g],
            "rasgos": {f: float(fila[f]) for f in self.features},
        }

    def destacadas(self, id_: str, n: int = 12, estilo: str | None = None) -> list[dict]:
        """Canciones representativas: cerca del centro del perfil y populares, un tema por artista.

        Con estilo="alternativo" solo considera canciones con algún género alternativo/indie/rock.
        """
        p = self.perfil(id_)
        if p is None:
            return []
        sub = self.df[self.df["perfil"] == p["nombre"]]
        if estilo == "alternativo":
            sub = sub[sub["alternativo"]]
            if sub.empty:
                return []
        cercanas = sub[sub["dist_centro"] <= sub["dist_centro"].quantile(0.4)]
        cercanas = cercanas.sort_values("popularity", ascending=False)
        cercanas = cercanas.drop_duplicates("artists")
        return [self._cancion(i) for i in cercanas.index[:n]]

    def seleccion(self) -> dict:
        ids = [i for i in self.seleccion_cfg["ids"] if i in self.indice]
        return {
            "nombre": self.seleccion_cfg.get("nombre", ""),
            "descripcion": self.seleccion_cfg.get("descripcion", ""),
            "canciones": [self._cancion(int(self.indice[i])) for i in ids],
        }

    def populares(self, n: int = 10) -> list[dict]:
        top = self.df.sort_values("popularity", ascending=False).drop_duplicates("artists")
        return [self._cancion(i) for i in top.index[:n]]

    def buscar(self, q: str, limite: int = 8) -> list[dict]:
        terminos = normalizar(q).split()
        if not terminos:
            return []
        mascara = np.ones(len(self.df), dtype=bool)
        for t in terminos:
            mascara &= self.df["clave"].str.contains(t, regex=False).to_numpy()
        hallados = self.df[mascara].nlargest(limite, "popularity")
        return [self._cancion(i) for i in hallados.index]

    def _distancias(self, z: np.ndarray) -> list[dict]:
        d = np.linalg.norm(self.centroides - z, axis=1)
        orden = np.argsort(d)
        return [
            {"perfil": slug(self.perfil_por_idx[int(k)]["nombre"]), "distancia": round(float(d[k]), 3)}
            for k in orden
        ]

    def _similares(self, z: np.ndarray, excluir: int | None, n: int = 8, mascara: np.ndarray | None = None) -> list[dict]:
        d = np.linalg.norm(self.X - z.astype(np.float32), axis=1)
        if excluir is not None:
            d[excluir] = np.inf
        if mascara is not None:
            d[~mascara] = np.inf
        candidatos = np.argsort(d)[: n * 4]
        vistos, salida = set(), []
        for i in candidatos:
            fila = self.df.iloc[i]
            clave = (normalizar(fila["track_name"]), fila["artists"])
            if clave in vistos:
                continue
            vistos.add(clave)
            c = self._cancion(int(i))
            c["distancia"] = round(float(d[i]), 3)
            salida.append(c)
            if len(salida) == n:
                break
        return salida

    def detalle(self, track_id: str) -> dict | None:
        if track_id not in self.indice:
            return None
        i = int(self.indice[track_id])
        z = self.X[i].astype(float)
        return {
            "cancion": self._cancion(i),
            "z": dict(zip(self.features, np.round(z, 3).tolist())),
            "distancias": self._distancias(z),
            "similares": self._similares(z, excluir=i),
            "mapa": list(self.punto_mapa(i)),
        }

    def predecir(self, rasgos: dict) -> dict:
        fila = pd.DataFrame([{f: float(rasgos[f]) for f in self.features}])
        idx = int(self.pipeline.predict(fila)[0])
        z = np.asarray(self.pipeline[:-1].transform(fila), dtype=float)[0]
        return {
            "perfil": slug(self.perfil_por_idx[idx]["nombre"]),
            "z": dict(zip(self.features, np.round(z, 3).tolist())),
            "distancias": self._distancias(z),
            "similares": self._similares(z, excluir=None),
        }

    # ------------------------------------------------------------- géneros
    @cached_property
    def generos(self) -> list[dict]:
        """Los 114 géneros con su número de canciones y su macrogénero (para filtros de la interfaz)."""
        pares = self.df[["generos", "macro"]].explode("generos")
        pares = pares[pares["generos"] != ""]
        conteo = pares["generos"].value_counts()
        # macrogénero de cada género: el más frecuente entre las canciones que lo tienen
        macro = pares.groupby("generos")["macro"].agg(lambda s: s.value_counts().index[0])
        return sorted(
            ({"genero": g, "n": int(n), "macro": macro[g]} for g, n in conteo.items()),
            key=lambda d: (d["macro"], d["genero"]),
        )

    def _mascara_generos(self, generos: list[str] | None) -> np.ndarray:
        if not generos:
            return np.ones(len(self.df), dtype=bool)
        mascara = np.zeros(len(self.df), dtype=bool)
        for g in generos:
            mascara[self.filas_genero.get(g, [])] = True
        return mascara

    # ------------------------------------------------------------ playlist
    def playlist(self, id_: str, generos: list[str] | None, n: int = 20, semilla: int = 0) -> dict:
        """Canciones de un momento que además pertenecen a los géneros elegidos.

        Se priorizan las típicas del momento (40 % más cercano a su centro) y, entre ellas, las
        más populares; una por artista. `semilla` > 0 baraja entre las mejores para variar.
        """
        p = self.perfil(id_)
        if p is None:
            return {"total": 0, "canciones": []}
        mascara = (self.df["perfil"] == p["nombre"]).to_numpy() & self._mascara_generos(generos)
        sub = self.df[mascara]
        total = int(len(sub))
        if sub.empty:
            return {"total": 0, "canciones": []}
        tipicas = sub[sub["dist_centro"] <= sub["dist_centro"].quantile(0.4)]
        if len(tipicas.drop_duplicates("artists")) < n:
            tipicas = sub
        tipicas = tipicas.sort_values("popularity", ascending=False).drop_duplicates("artists")
        if semilla:
            grupo = tipicas.head(n * 4)
            tipicas = grupo.sample(n=min(n, len(grupo)), random_state=semilla).sort_values("popularity", ascending=False)
        return {"total": total, "canciones": [self._cancion(i) for i in tipicas.index[:n]]}

    # ----------------------------------------------------------- transición
    def transicion(self, desde: str, hasta: str, pasos: int = 8, generos: list[str] | None = None) -> list[dict]:
        """Recorrido en línea recta entre los centros de dos momentos (espacio estandarizado).

        En cada paso se elige la canción más cercana al punto intermedio (sin repetir artista);
        se limita a canciones con popularidad ≥ 30 para que sean reconocibles.
        """
        a, b = self.perfil(desde), self.perfil(hasta)
        if a is None or b is None:
            return []
        ca, cb = self.centroides[a["idx"]], self.centroides[b["idx"]]
        mascara = self._mascara_generos(generos) & (self.df["popularity"] >= 30).to_numpy()
        if mascara.sum() < pasos * 5:
            mascara = self._mascara_generos(generos)
        idx = np.flatnonzero(mascara)
        X = self.X[idx]
        artistas_usados, salida = set(), []
        for t in np.linspace(0, 1, pasos):
            punto = ((1 - t) * ca + t * cb).astype(np.float32)
            d = np.linalg.norm(X - punto, axis=1)
            for j in np.argsort(d)[:200]:
                i = int(idx[j])
                artista = self.df.at[i, "artists"]
                if artista in artistas_usados:
                    continue
                artistas_usados.add(artista)
                c = self._cancion(i)
                c["t"] = round(float(t), 3)
                c["distancia_ruta"] = round(float(d[j]), 3)
                salida.append(c)
                break
        return salida

    # ------------------------------------------------------------------ ADN
    def adn(self, ids: list[str], n_recomendadas: int = 12) -> dict:
        """Reparto de las canciones favoritas entre los 7 momentos y su punto medio sonoro."""
        filas = [int(self.indice[i]) for i in dict.fromkeys(ids) if i in self.indice]
        if not filas:
            return {"canciones": [], "reparto": [], "centro": None}
        canciones = [self._cancion(i) for i in filas]
        conteo = pd.Series([c["perfil"] for c in canciones]).value_counts()
        reparto = [
            {"perfil": p["id"], "n": int(conteo.get(p["id"], 0)), "pct": round(100 * conteo.get(p["id"], 0) / len(filas), 1)}
            for p in self.perfiles
        ]
        z = self.X[filas].astype(float).mean(axis=0)
        distancias = self._distancias(z)
        # Recomendación: lo más cercano al punto medio, dentro de los géneros de las favoritas y
        # con popularidad ≥ 30 (reconocibles), sin repetir las elegidas.
        generos = sorted({g for c in canciones for g in c["generos"]})
        mascara = self._mascara_generos(generos) & (self.df["popularity"] >= 30).to_numpy()
        mascara[filas] = False
        if mascara.sum() < n_recomendadas:
            mascara = None
        recomendadas = self._similares(z, excluir=None, n=n_recomendadas, mascara=mascara)
        return {
            "canciones": canciones,
            "reparto": reparto,
            "z": dict(zip(self.features, np.round(z, 3).tolist())),
            "centro": distancias[0]["perfil"],
            "distancias": distancias,
            "generos": generos,
            "recomendadas": recomendadas,
        }

    # ----------------------------------------------------------------- mapa
    @cached_property
    def _mapa_q(self) -> tuple[np.ndarray, np.ndarray]:
        """Proyección UMAP 2D del notebook (solo para visualizar; el modelo no la usa),
        cuantizada a 0–1000 en cada eje."""
        x, y = self.df["umap_x"].to_numpy(), self.df["umap_y"].to_numpy()
        qx = np.round((x - x.min()) / (x.max() - x.min()) * 1000).astype(np.uint16)
        qy = np.round((y - y.min()) / (y.max() - y.min()) * 1000).astype(np.uint16)
        return qx, qy

    @cached_property
    def mapa(self) -> dict:
        """Metadatos del mapa: orden de perfiles, cuántos puntos hay de cada uno y sus centros."""
        qx, qy = self._mapa_q
        grupos = []
        for nombre in self.orden:
            m = (self.df["perfil"] == nombre).to_numpy()
            grupos.append({"perfil": slug(nombre), "n": int(m.sum()),
                           "x": int(np.median(qx[m])), "y": int(np.median(qy[m]))})
        return {"n": int(len(self.df)), "grupos": grupos,
                "formato": "uint16 little-endian: x de todos los puntos y luego y; ordenados por perfil según 'grupos'"}

    @cached_property
    def mapa_binario(self) -> bytes:
        """Puntos ordenados por perfil (en el orden de `mapa['grupos']`): x[0..n) y luego y[0..n)."""
        qx, qy = self._mapa_q
        rango = {nombre: k for k, nombre in enumerate(self.orden)}
        orden = np.argsort(self.df["perfil"].map(rango).to_numpy(), kind="stable")
        return qx[orden].astype("<u2").tobytes() + qy[orden].astype("<u2").tobytes()

    def punto_mapa(self, i: int) -> tuple[int, int]:
        qx, qy = self._mapa_q
        return int(qx[i]), int(qy[i])

    def cerca_en_mapa(self, x: float, y: float, perfiles: list[str] | None = None) -> dict | None:
        """Canción más cercana a un punto del mapa (coordenadas 0–1000)."""
        qx, qy = (q.astype(float) for q in self._mapa_q)
        d = (qx - x) ** 2 + (qy - y) ** 2
        if perfiles:
            visibles = self.df["perfil"].map(slug).isin(perfiles).to_numpy()
            d = np.where(visibles, d, np.inf)
        i = int(np.argmin(d))
        if not np.isfinite(d[i]):
            return None
        c = self._cancion(i)
        c["mapa"] = [int(qx[i]), int(qy[i])]
        return c
