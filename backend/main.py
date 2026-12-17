"""API de Momento: sirve el modelo de perfiles sonoros entrenado en el notebook.

Desarrollo:  ../../.venv/bin/uvicorn main:app --reload --port 8000   (desde app/backend)
"""

from __future__ import annotations

import os
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from servicio import Catalogo

app = FastAPI(title="Momento API", version="1.0")

origenes = os.environ.get("MOMENTO_ORIGENES", "http://localhost:5173,http://127.0.0.1:5173").split(",")
app.add_middleware(CORSMiddleware, allow_origins=origenes, allow_methods=["GET", "POST"], allow_headers=["*"])
app.add_middleware(GZipMiddleware, minimum_size=1000)

catalogo = Catalogo()


class Rasgos(BaseModel):
    danceability: float = Field(ge=0, le=1)
    energy: float = Field(ge=0, le=1)
    valence: float = Field(ge=0, le=1)
    acousticness: float = Field(ge=0, le=1)
    instrumentalness: float = Field(ge=0, le=1)
    speechiness: float = Field(ge=0, le=1)
    liveness: float = Field(ge=0, le=1)
    loudness: float = Field(ge=-60, le=5)
    tempo: float = Field(gt=0, le=250)
    duration_ms: float = Field(gt=0, le=1_200_000)


class Favoritas(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=50)


def lista_generos(generos: str | None) -> list[str] | None:
    """"rock,indie" -> ["rock", "indie"]; solo géneros que existen en el catálogo."""
    if not generos:
        return None
    validos = {g["genero"] for g in catalogo.generos}
    elegidos = [g for g in generos.split(",") if g in validos]
    return elegidos or None


def exigir_momento(id_: str) -> None:
    if catalogo.perfil(id_) is None:
        raise HTTPException(404, f"Momento no encontrado: {id_}")


@app.get("/api/salud")
def salud():
    return {"ok": True, "canciones": len(catalogo.df), "k": catalogo.json["k"]}


@app.get("/api/modelo")
def modelo():
    return catalogo.modelo()


@app.get("/api/momentos/{id_}/destacadas")
def destacadas(id_: str, n: int = Query(12, ge=1, le=50), estilo: str | None = Query(None, pattern="^alternativo$")):
    if catalogo.perfil(id_) is None:
        raise HTTPException(404, "Momento no encontrado")
    return catalogo.destacadas(id_, n, estilo)


@app.get("/api/seleccion")
def seleccion():
    return catalogo.seleccion()


@app.get("/api/populares")
def populares(n: int = Query(10, ge=1, le=30)):
    return catalogo.populares(n)


@app.get("/api/buscar")
def buscar(q: str = Query(..., min_length=1, max_length=100), limite: int = Query(8, ge=1, le=30)):
    return catalogo.buscar(q, limite)


@app.get("/api/canciones/{track_id}")
def cancion(track_id: str):
    detalle = catalogo.detalle(track_id)
    if detalle is None:
        raise HTTPException(404, "Canción no encontrada")
    return detalle


@app.post("/api/predecir")
def predecir(rasgos: Rasgos):
    return catalogo.predecir(rasgos.model_dump())


@app.get("/api/modelo/json")
def modelo_json():
    """El modelo exportado por el notebook en JSON (sin pickle): se puede descargar y volver a cargar."""
    return FileResponse(Path(__file__).resolve().parent / "datos" / "modelo_perfiles.json",
                        media_type="application/json", filename="modelo_perfiles.json")


@app.get("/api/generos")
def generos():
    return catalogo.generos


@app.get("/api/playlist")
def playlist(
    momento: str,
    generos: str | None = Query(None, max_length=2000),
    n: int = Query(20, ge=5, le=50),
    semilla: int = Query(0, ge=0, le=1_000_000),
):
    exigir_momento(momento)
    return catalogo.playlist(momento, lista_generos(generos), n, semilla)


@app.get("/api/transicion")
def transicion(
    desde: str,
    hasta: str,
    pasos: int = Query(8, ge=3, le=15),
    generos: str | None = Query(None, max_length=2000),
):
    exigir_momento(desde)
    exigir_momento(hasta)
    return catalogo.transicion(desde, hasta, pasos, lista_generos(generos))


@app.post("/api/adn")
def adn(favoritas: Favoritas):
    return catalogo.adn(favoritas.ids)


@app.get("/api/mapa")
def mapa():
    return catalogo.mapa


@app.get("/api/mapa/puntos")
def mapa_puntos():
    return Response(catalogo.mapa_binario, media_type="application/octet-stream",
                    headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/mapa/cerca")
def mapa_cerca(x: float = Query(ge=0, le=1000), y: float = Query(ge=0, le=1000), perfiles: str | None = None):
    c = catalogo.cerca_en_mapa(x, y, perfiles.split(",") if perfiles else None)
    if c is None:
        raise HTTPException(404, "Sin canciones visibles")
    return c


# En producción el mismo servidor puede entregar el frontend compilado (app/frontend/dist).
DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if DIST.exists():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="assets")

    @app.get("/{ruta:path}", include_in_schema=False)
    def spa(ruta: str):
        archivo = DIST / ruta
        return FileResponse(archivo if archivo.is_file() else DIST / "index.html")
