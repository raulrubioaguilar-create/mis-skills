#!/usr/bin/env bash
# Prepara los cinco vídeos reales de la ciudad (de libre uso, Mixkit y Coverr: ver CREDITOS.md) para el
# juego: recortados, sin ruido, 720p a 30 fps, sin audio y con un fotograma clave cada medio segundo
# (para que saltar a cualquier punto vaya rápido). Saca también un póster por plano: la imagen de su
# zona, que se ve mientras carga el vídeo. Uso: scripts/videos.sh [carpeta de descarga]
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=${1:-$(mktemp -d)}
mkdir -p public/video public/img/ciudad

# plano | url | desde (s) | hasta (s) | segundo de su zona (lib/juego.ts, ZONAS)
planos=(
  "midtown|https://assets.mixkit.co/videos/30386/30386-720.mp4|2|28|12"
  "calles|https://assets.mixkit.co/videos/26920/26920-720.mp4|0.5|21.5|13"
  "puente|https://assets.mixkit.co/videos/4087/4087-720.mp4|0|15.6|9.5"
  "barrio|https://cdn.coverr.co/videos/coverr-the-streets-at-sunset-6456/1080p.mp4|0|16.6|10.5"
  "ventana|https://assets.mixkit.co/videos/27662/27662-720.mp4|0|10|2.4"
)

for p in "${planos[@]}"; do
  IFS='|' read -r nombre url desde hasta zona <<<"$p"
  [ -s "$tmp/$nombre.mp4" ] || curl -sfL --max-time 300 "$url" -o "$tmp/$nombre.mp4"
  ffmpeg -v error -y -ss "$desde" -to "$hasta" -i "$tmp/$nombre.mp4" -an \
    -vf "hqdn3d=1.5:1.5:4:4,scale=1280:720:flags=lanczos,setsar=1,fps=30" \
    -c:v libx264 -profile:v high -pix_fmt yuv420p -preset slow -crf 26 -g 15 -keyint_min 15 -sc_threshold 0 \
    -movflags +faststart "public/video/$nombre.mp4"
  ffmpeg -v error -y -ss "$zona" -i "public/video/$nombre.mp4" -frames:v 1 -c:v libwebp -quality 60 "public/img/ciudad/$nombre.webp"
  echo "$nombre: $(du -h "public/video/$nombre.mp4" | cut -f1)"
done
