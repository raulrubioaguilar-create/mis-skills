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
| `barrio-azoteas.webp` | Clay LeConey | https://unsplash.com/photos/qNsXqackgPI |
| `barrio-tren7.webp` | Harry Gillen | https://unsplash.com/photos/c6fFCbbQky8 |
| `barrio-midtown.webp` | Bobby Stef | https://unsplash.com/photos/tp14k-3OOhg |
| `barrio-puente.webp` | Colin Avery | https://unsplash.com/photos/XG6nd4MYKlY |
| `cierre-lluvia.webp` | Jason Zeis | https://unsplash.com/photos/GBDKV1fSPlg |
| `foto-pizza.webp` | Jose Figueroa | https://unsplash.com/photos/uoMd234p0Uk |
| `foto-vagon.webp` | Chris Linnett | https://unsplash.com/photos/vFBx9xRMunM |
| `foto-anden.webp` | Arthur Hutterer | https://unsplash.com/photos/wUIbb7RElRA |
| `foto-acera.webp` | Clay LeConey | https://unsplash.com/photos/-8zMKzmXdKQ |
| `foto-deposito.webp` | Brooke Balentine | https://unsplash.com/photos/z1BZnQfsPW4 |

`public/img/privadas/` (no se sube al repo, está en `.gitignore`): el retrato recortado que aportó el usuario, para uso privado. Sus derechos son de sus titulares. La foto de estreno y el fotograma de la película no se usan: el traje, la figura que salta entre azoteas y las máscaras son un diseño original (marino con costuras rojas, visor corrido y un diafragma de cámara como emblema).

Si falta esa carpeta, la web enseña una silueta (`hero-marcador.svg`) en su lugar. Para ponerla:

- `privadas/hero.webp`: retrato sin fondo (PNG/WebP con transparencia), 1714×2576. Si cambias de foto, ajusta `RETRATO.cara` en `content/datos.ts` (centro de la cara, ojos y pecho en 0–1).
