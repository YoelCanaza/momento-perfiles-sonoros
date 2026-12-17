# Momento · aplicación web (extra)

*"La música según tu momento".* Usa el modelo K-Means (k = 7) entrenado en
`notebook/PerfilesSonoros_U2.ipynb` para clasificar canciones en 7 momentos de escucha.

```
app/
├── backend/            FastAPI: carga el modelo y responde la API
│   ├── main.py         rutas /api/...
│   ├── servicio.py     carga de artefactos y consultas (búsqueda, vecinos, perfiles)
│   └── datos/          copia de notebook/artefactos/ (joblib, JSON, catálogo .csv.gz)
└── frontend/           React + Vite (tema oscuro propio)
```

## Ejecutar en local

```bash
# 1) Backend (desde app/backend), con el entorno del proyecto
../../.venv/bin/uvicorn main:app --reload --port 8000

# 2) Frontend (desde app/frontend)
npm install
npm run dev          # http://localhost:5173 (redirige /api al puerto 8000)
```

Si se vuelve a ejecutar el notebook, copiar de nuevo los artefactos:
`cp notebook/artefactos/* app/backend/datos/`.

## API

| Ruta | Qué devuelve |
|---|---|
| `GET /api/salud` | estado del servidor |
| `GET /api/modelo` | perfiles (centro z, medianas, géneros característicos), métricas, escalador |
| `GET /api/momentos/{id}/destacadas?n=&estilo=alternativo` | canciones representativas de un momento (opcionalmente solo alternativas) |
| `GET /api/seleccion` | selección alternativa/indie de ejemplo |
| `GET /api/populares?n=` | canciones más populares (una por artista) |
| `GET /api/buscar?q=` | búsqueda por título o artista (sin tildes ni mayúsculas) |
| `GET /api/canciones/{track_id}` | momento, valores z, distancia a los 7 centros y canciones parecidas |
| `POST /api/predecir` | momento para 10 rasgos de audio arbitrarios |
| `GET /api/modelo/json` | el modelo en JSON (para descargarlo y volver a cargarlo) |
| `GET /api/generos` | los 114 géneros con su número de canciones y macrogénero |
| `GET /api/playlist?momento=&generos=&n=&semilla=` | playlist de un momento filtrada por géneros |
| `GET /api/transicion?desde=&hasta=&pasos=&generos=` | canciones a lo largo de la recta entre dos centroides |
| `POST /api/adn` | reparto de unas canciones favoritas entre los momentos, su promedio y recomendaciones |
| `GET /api/mapa` · `/api/mapa/puntos` | metadatos del mapa UMAP · coordenadas en binario (uint16) |
| `GET /api/mapa/cerca?x=&y=` | canción más cercana a un punto del mapa |

## Decisiones de diseño

- **Marca propia:** nombre *Momento*, logo de anillo con 7 arcos (uno por momento) y fuente Figtree.
  Tema oscuro con acento verde menta `#3ee09a`. No se usa nombre, logo, fuente ni verde de Spotify;
  solo su reproductor embebido oficial.
- **Colores de los momentos:** los mismos del notebook, informe y diapositivas. Fiesta (`#d48a00`)
  y En vivo (`#df729f`) se oscurecieron para fondo oscuro. Paleta validada (luminosidad, croma,
  contraste ≥ 3:1). El par rojo–ámbar queda en zona de aviso para daltonismo, por eso cada momento
  lleva siempre nombre e ícono.
- **Huella:** en lugar de la carátula, cada canción muestra una portada generada con sus 10 rasgos
  estandarizados (una barra por rasgo).
- **Portadas reales:** desde el oEmbed público de Spotify (se cargan en vivo desde su CDN, sin
  modificarlas ni guardarlas en el proyecto) y siempre con enlace "Abrir en Spotify"; si fallan, se
  muestra la huella.
- **Fotos de los momentos:** 7 fotos de Wikimedia Commons con licencias libres (CC0, CC BY 2.0,
  CC BY-SA 3.0/4.0) en `frontend/public/momentos/`, con autor, licencia y fuente en
  `creditos.json` y en la página `/creditos` (la atribución es obligatoria). Se evitaron fotos de
  personas identificables y de artistas reales.
- **Selección alternativa/indie:** `backend/datos/seleccion.json` (35 clásicos: The Smiths,
  Radiohead, Arctic Monkeys, The Strokes, The Cure, Joy Division, Pixies, Soda Stereo…). Se usa
  como ejemplos en Inicio y en "¿Qué momento es?", y como filtro "Alternativo / indie" en cada
  momento. Morrissey no está en el dataset.
- **Seguridad:** un `.joblib` es un *pickle* y cargarlo puede ejecutar código, así que la app pública
  solo aceptará modelos subidos en **JSON**.

## Secciones

Inicio · Momento (una página por momento) · ¿Qué momento es? · Crear playlist (momento × géneros) ·
Transición (recta entre dos centroides) · Mi ADN sonoro (favoritas → reparto y recomendaciones) ·
Mapa sonoro (UMAP del notebook, canvas con 81 128 puntos) · Modelo (métricas, centroides, probador y
carga de un modelo JSON en el navegador) · Créditos.

## Despliegue

Una sola imagen Docker (`Dockerfile`): compila el frontend y FastAPI lo sirve junto con la API
(mismo dominio: no hace falta `VITE_API_URL` ni CORS).

**Render (plan gratuito, elegido):** Web Service con runtime Docker desde un repositorio de GitHub que
contiene esta carpeta (`render.yaml` lo configura). Límites del plan Free: 512 MB de RAM y 0,1 CPU; se
duerme tras 15 min sin tráfico y al despertar tarda ~2–3 min (arranque medido con 0,1 CPU: ~90 s; memoria
~265 MB). Con las cachés precalculadas, las consultas responden en < 0,4 s aun con 0,1 CPU.
Para que no se duerma durante la exposición: un ping a `/api/salud` cada 10 min (p. ej. cron-job.org);
750 h gratis al mes alcanzan para tenerlo despierto todo el mes.

```bash
# desde app/, una vez creado el repositorio vacío en GitHub
git init -b main && git add . && git commit -m "Momento: app web del proyecto Perfiles sonoros"
git remote add origin git@github.com:USUARIO/momento.git
git push -u origin main
# en Render: New → Blueprint (o Web Service) → elegir el repositorio → plan Free
```

**Hugging Face Spaces:** desde 2026 los Spaces Docker en CPU Basic requieren el plan PRO (9 USD/mes). Con PRO,
`./desplegar_hf.sh USUARIO/momento` sube la app.
