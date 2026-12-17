# Momento: imagen única con el frontend compilado + la API FastAPI que carga el modelo.
# Sirve para Hugging Face Spaces (puerto 7860) y para Render (usa $PORT).

# --- 1) Compilar el frontend (React + Vite) -----------------------------------
FROM node:22-slim AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- 2) Backend con el modelo del notebook ------------------------------------
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
# Usuario sin privilegios (Hugging Face Spaces ejecuta con uid 1000)
RUN useradd -m -u 1000 momento
WORKDIR /app
COPY backend/requirements.txt backend/requirements.txt
RUN pip install -r backend/requirements.txt
COPY backend/ backend/
COPY --from=frontend /frontend/dist frontend/dist
USER momento
WORKDIR /app/backend
EXPOSE 7860
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-7860} --proxy-headers"]
