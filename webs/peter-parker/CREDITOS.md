# Créditos de imágenes

Fotos de [Unsplash](https://unsplash.com/license) (licencia Unsplash, uso libre):

| Archivo | Autor | Página |
|---|---|---|
| `cuarto-ventana.webp` | Annie Spratt | https://unsplash.com/photos/2aeqJ5sLO-0 |
| `cuarto-cama.webp` | Krišjānis Kazaks | https://unsplash.com/photos/MB4CeaxOw88 |
| `barrio-puente.webp` | Colin Avery | https://unsplash.com/photos/XG6nd4MYKlY |
| `cierre-lluvia.webp` | Jason Zeis | https://unsplash.com/photos/GBDKV1fSPlg |
| `foto-pizza.webp` | Jose Figueroa | https://unsplash.com/photos/uoMd234p0Uk |
| `foto-vagon.webp` | Chris Linnett | https://unsplash.com/photos/vFBx9xRMunM |
| `foto-anden.webp` | Arthur Hutterer | https://unsplash.com/photos/wUIbb7RElRA |
| `foto-acera.webp` | Clay LeConey | https://unsplash.com/photos/-8zMKzmXdKQ |
| `foto-deposito.webp` | Brooke Balentine | https://unsplash.com/photos/z1BZnQfsPW4 |

La ciudad 3D:

- Calles y edificios de Midtown (`public/ciudad/datos.json`, sacado con `scripts/osm2ciudad.py`): © colaboradores de [OpenStreetMap](https://www.openstreetmap.org/copyright), licencia ODbL.
- Fachadas, acera y asfalto (`public/ciudad/tex/`): texturas de [ambientCG](https://ambientcg.com) (CC0), entre ellas Facade001, Facade006, Facade014 y Facade018A–Facade025A.
- `public/ciudad/poster.webp`: una captura de esa misma ciudad, para cuando no hay 3D.

El cuerpo del muñeco (`components/cuerpo-datos.ts`, un .glb dentro del código preparado con `scripts/cuerpo.mjs`) es el X Bot de [Mixamo](https://www.mixamo.com) (Adobe) que trae three.js en sus ejemplos (`examples/models/gltf/Xbot.glb`), con las proporciones retocadas en el navegador. El traje (rojo y azul, red fina de rombos, ojos grandes y el diafragma de cámara como emblema) es diseño propio, pintado en un shader.

`public/img/privadas/` (no se sube al repo, está en `.gitignore`): el retrato recortado que aportó el usuario, para uso privado. Sus derechos son de sus titulares. La foto de estreno y el fotograma de la película no se usan: el traje, el muñeco 3D que cruza la ciudad y las máscaras son un diseño propio (rojo y azul, red fina de costuras oscuras y un diafragma de cámara plateado como emblema). La ciudad es un modelo 3D hecho con el mapa de arriba.

Si falta esa carpeta, la web enseña una silueta (`hero-marcador.svg`) en su lugar. Para ponerla:

- `privadas/hero.webp`: retrato sin fondo (PNG/WebP con transparencia), 1714×2576. Si cambias de foto, ajusta `RETRATO.cara` en `content/datos.ts` (centro de la cara, ojos y pecho en 0–1).
