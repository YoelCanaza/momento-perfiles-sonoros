#!/usr/bin/env bash
# Sube Momento a un Space de Hugging Face (SDK Docker).
# Uso (desde app/):   ./desplegar_hf.sh usuario/momento
# Requisitos: pip install -U huggingface_hub   y   hf auth login   (token con permiso Write)
set -euo pipefail
ESPACIO="${1:?Uso: ./desplegar_hf.sh usuario/nombre-del-space}"
AQUI="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# Copia limpia: solo lo necesario para construir la imagen.
mkdir -p "$TMP/backend" "$TMP/frontend"
cp "$AQUI/Dockerfile" "$AQUI/.dockerignore" "$TMP/"
cp "$AQUI/backend/"{main.py,servicio.py,requirements.txt} "$TMP/backend/"
cp -r "$AQUI/backend/datos" "$TMP/backend/"
cp -r "$AQUI/frontend/"{src,public,index.html,package.json,package-lock.json,vite.config.js} "$TMP/frontend/"

# Ficha del Space (Hugging Face lee la configuración del encabezado YAML).
cat > "$TMP/README.md" <<'FICHA'
---
title: Momento
emoji: 🎧
colorFrom: green
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
short_description: La música según tu momento (K-Means, k = 7)
---

# Momento

Aplicación web del proyecto **Perfiles sonoros** (Aprendizaje de Máquina U2, UNA Puno).
Usa el modelo K-Means (k = 7) entrenado en el notebook del proyecto para clasificar
81 128 canciones del Spotify Tracks Dataset en 7 momentos de escucha.
FICHA

hf upload "$ESPACIO" "$TMP" . --repo-type space --commit-message "Despliegue de Momento"
echo
echo "Listo. La imagen se construye en unos 3-5 minutos: https://huggingface.co/spaces/$ESPACIO"
echo "URL directa de la app: https://$(echo "$ESPACIO" | tr '/' '-' | tr '[:upper:]' '[:lower:]').hf.space"
