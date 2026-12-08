# Créditos de imágenes

Fotos de [Unsplash](https://unsplash.com/license) (licencia Unsplash, uso libre):

| Archivo | Autor | Página |
|---|---|---|
| `cuarto-ventana.webp` | Annie Spratt | https://unsplash.com/photos/2aeqJ5sLO-0 |
| `cuarto-cama.webp` | Krišjānis Kazaks | https://unsplash.com/photos/MB4CeaxOw88 |
| `tienda-sudadera.webp` | Mediamodifier | https://images.unsplash.com/photo-1620799140188-3b2a02fd9a77 |
| `tienda-gorra.webp` | Mediamodifier | https://images.unsplash.com/photo-1588850561407-ed78c282e89b |
| `tienda-bolsa.webp` | Brando Makes Branding | https://images.unsplash.com/photo-1574365569389-a10d488ca3fb |
| `barrio-puente.webp` | Colin Avery | https://unsplash.com/photos/XG6nd4MYKlY |
| `cierre-lluvia.webp` | Jason Zeis | https://unsplash.com/photos/GBDKV1fSPlg |
| `foto-pizza.webp` | Jose Figueroa | https://unsplash.com/photos/uoMd234p0Uk |
| `foto-vagon.webp` | Chris Linnett | https://unsplash.com/photos/vFBx9xRMunM |
| `foto-anden.webp` | Arthur Hutterer | https://unsplash.com/photos/wUIbb7RElRA |
| `foto-acera.webp` | Clay LeConey | https://unsplash.com/photos/-8zMKzmXdKQ |
| `foto-deposito.webp` | Brooke Balentine | https://unsplash.com/photos/z1BZnQfsPW4 |

Vídeos de la ciudad (`public/video/`, preparados con `scripts/videos.sh`, que también saca los pósters de `public/img/ciudad/`), de uso libre:

| Archivo | Vídeo | Licencia |
|---|---|---|
| `despegue.mp4` | Mixkit 30400, «Tilt aerial shot revealing the New York skyline» | [Mixkit](https://mixkit.co/license/#videoFree) |
| `avenida.mp4` | Mixkit 30465, «Aerial tour between city blocks in New York» | [Mixkit](https://mixkit.co/license/#videoFree) |
| `calle.mp4` | Mixkit 27066, «Flying over a street in a New York neighborhood» | [Mixkit](https://mixkit.co/license/#videoFree) |
| `puente.mp4` | Mixkit 26921, «Aerial shot of the urban life in New York City» | [Mixkit](https://mixkit.co/license/#videoFree) |
| `barrio.mp4` | Coverr, «The streets at sunset» | [Coverr](https://coverr.co/license) |
| `ventana.mp4` | Mixkit 27662, «Looking out from a hotel window» | [Mixkit](https://mixkit.co/license/#videoFree) |

El cuerpo del muñeco (`components/cuerpo-datos.ts`, un .glb dentro del código preparado con `scripts/cuerpo.mjs`) es el X Bot de [Mixamo](https://www.mixamo.com) (Adobe) que trae three.js en sus ejemplos (`examples/models/gltf/Xbot.glb`), con las proporciones retocadas en el navegador. El traje (rojo y azul, red fina de rombos, ojos grandes y el diafragma de cámara como emblema) es diseño propio, pintado en un shader.

`public/img/privadas/` (no se sube al repo, está en `.gitignore`): el retrato recortado que aportó el usuario, para uso privado. Sus derechos son de sus titulares. La foto de estreno y el fotograma de la película no se usan: el traje, el muñeco 3D que cruza la ciudad y las máscaras son un diseño propio (rojo y azul, red fina de costuras oscuras y un diafragma de cámara plateado como emblema). En la ciudad solo el muñeco es 3D; la ciudad son esos vídeos reales.

Si falta esa carpeta, la web enseña una silueta (`hero-marcador.svg`) en su lugar. Para ponerla:

- `privadas/hero.webp`: retrato sin fondo (PNG/WebP con transparencia), 1714×2576. Si cambias de foto, ajusta `RETRATO.cara` en `content/datos.ts` (centro de la cara, ojos y pecho en 0–1).
