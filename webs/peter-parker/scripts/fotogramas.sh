#!/usr/bin/env bash
# Saca los fotogramas de la escena de la ciudad de cinco vídeos reales de libre uso (Mixkit y Coverr,
# ver CREDITOS.md). El scroll los recorre como si fuera un solo vuelo. Uso: scripts/fotogramas.sh [carpeta de descarga]
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=${1:-$(mktemp -d)}
destino=public/img/ciudad

# plano | url | desde (s) | hasta (s) | fotogramas
planos=(
  "midtown|https://assets.mixkit.co/videos/30386/30386-720.mp4|2|28|96"
  "calles|https://assets.mixkit.co/videos/26920/26920-720.mp4|0.5|21.5|84"
  "puente|https://assets.mixkit.co/videos/4087/4087-720.mp4|0|15.6|96"
  "barrio|https://cdn.coverr.co/videos/coverr-the-streets-at-sunset-6456/1080p.mp4|0|16.6|40"
  "ventana|https://assets.mixkit.co/videos/27662/27662-720.mp4|0|26|12"
)

for p in "${planos[@]}"; do
  IFS='|' read -r nombre url desde hasta n <<<"$p"
  [ -s "$tmp/$nombre.mp4" ] || curl -sfL --max-time 300 "$url" -o "$tmp/$nombre.mp4"
  rm -rf "${destino:?}/$nombre" && mkdir -p "$destino/$nombre"
  fps=$(python3 -c "print($n / ($hasta - $desde))")
  ffmpeg -v error -y -ss "$desde" -to "$hasta" -i "$tmp/$nombre.mp4" \
    -vf "fps=$fps,scale=1280:720:flags=lanczos,setsar=1" -frames:v "$n" -start_number 0 \
    -c:v libwebp -quality 50 -compression_level 6 "$destino/$nombre/%03d.webp"
  echo "$nombre: $(ls "$destino/$nombre" | wc -l) fotogramas, $(du -sh "$destino/$nombre" | cut -f1)"
done
