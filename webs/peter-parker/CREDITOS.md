# Créditos de imágenes

Fotos de [Unsplash](https://unsplash.com/license) (licencia Unsplash, uso libre):

| Archivo | Autor | Página |
|---|---|---|
| `fachada.webp` | Jason Leung | https://unsplash.com/photos/xzy8tt1i0Ao |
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

Vídeos de la escena de la ciudad (`public/img/ciudad/`, fotogramas sacados con `scripts/fotogramas.sh`), de uso libre:

| Carpeta | Vídeo | Licencia |
|---|---|---|
| `midtown/` | Mixkit 30386, «Zoom out shot of buildings and skyscrapers in NYC» | [Mixkit](https://mixkit.co/license/#videoFree) |
| `calles/` | Mixkit 26920, «Top aerial shot of the city life at night» | [Mixkit](https://mixkit.co/license/#videoFree) |
| `puente/` | Mixkit 4087, «New York City view at night» | [Mixkit](https://mixkit.co/license/#videoFree) |
| `barrio/` | Coverr, «The streets at sunset» | [Coverr](https://coverr.co/license) |
| `ventana/` | Mixkit 27662, «Looking out from a hotel window» | [Mixkit](https://mixkit.co/license/#videoFree) |

`public/img/privadas/` (no se sube al repo, está en `.gitignore`): el retrato recortado que aportó el usuario, para uso privado. Sus derechos son de sus titulares. La foto de estreno y el fotograma de la película no se usan: el traje, el muñeco 3D que cruza la ciudad y las máscaras son un diseño propio (rojo y azul, red fina de costuras oscuras y un diafragma de cámara plateado como emblema). En la escena de la ciudad solo el muñeco es 3D; la ciudad son esos vídeos reales.

Si falta esa carpeta, la web enseña una silueta (`hero-marcador.svg`) en su lugar. Para ponerla:

- `privadas/hero.webp`: retrato sin fondo (PNG/WebP con transparencia), 1714×2576. Si cambias de foto, ajusta `RETRATO.cara` en `content/datos.ts` (centro de la cara, ojos y pecho en 0–1).
