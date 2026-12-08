#!/usr/bin/env bash
# Prepara los seis vídeos reales de la ciudad (de libre uso, Mixkit y Coverr: ver CREDITOS.md): recortados,
# sin ruido, 720p, sin audio y con un fotograma clave cada 0,4 s (el scroll salta dentro de ellos, también
# hacia atrás). Saca también un póster por plano: el fotograma de su parada (segundoZona en lib/vuelo.ts),
# que se ve mientras carga el vídeo. Uso: scripts/videos.sh [carpeta de descarga]
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=${1:-$(mktemp -d)}
mkdir -p public/video public/img/ciudad

# plano | url | desde (s) | hasta (s) | segundo del póster (ya recortado)
planos=(
  "despegue|https://assets.mixkit.co/videos/30400/30400-720.mp4|2|31|22.3"
  "avenida|https://assets.mixkit.co/videos/30465/30465-720.mp4|0|21|10.5"
  "calle|https://assets.mixkit.co/videos/27066/27066-720.mp4|0|16.8|12.7"
  "puente|https://assets.mixkit.co/videos/26921/26921-720.mp4|0|30|23.2"
  "barrio|https://cdn.coverr.co/videos/coverr-the-streets-at-sunset-6456/1080p.mp4|0|16.6|8"
  "ventana|https://assets.mixkit.co/videos/27662/27662-720.mp4|0|10|9"
)

for p in "${planos[@]}"; do
  IFS='|' read -r nombre url desde hasta poster <<<"$p"
  [ -s "$tmp/$nombre.mp4" ] || curl -sfL --max-time 300 "$url" -o "$tmp/$nombre.mp4"
  ffmpeg -v error -y -ss "$desde" -to "$hasta" -i "$tmp/$nombre.mp4" -an \
    -vf "hqdn3d=1.5:1.5:4:4,scale=1280:720:flags=lanczos,setsar=1" \
    -c:v libx264 -profile:v high -pix_fmt yuv420p -preset slow -crf 26 \
    -force_key_frames "expr:gte(t,n_forced*0.4)" -sc_threshold 0 \
    -movflags +faststart "public/video/$nombre.mp4"
  ffmpeg -v error -y -ss "$poster" -i "public/video/$nombre.mp4" -frames:v 1 -c:v libwebp -quality 60 "public/img/ciudad/$nombre.webp"
  echo "$nombre: $(du -h "public/video/$nombre.mp4" | cut -f1)"
done
