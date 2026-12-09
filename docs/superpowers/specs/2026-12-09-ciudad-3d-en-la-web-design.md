# La ciudad 3D entra en la web (y se va la tienda): diseño

Fecha: 2026-12-09 · Estado: pendiente de aprobación · Sustituye la parte «ciudad» de `2026-12-08-web-peter-parker-design.md` (allí ponía «No 3D en tiempo real»: eso ya no vale).

## 1. Intención

La web de Peter Parker (`webs/peter-parker`) tiene ahora una portada y una ciudad que se recorre bajando la página: vídeo real de Nueva York con el muñeco 3D delante y cinco paradas que abren cada parte (Mis fotos, Con y sin máscara, Mis trajes, Mi tienda, Hasta mañana).

El usuario probó un prototipo aparte (artefacto `2eab2fbc…`, código en el scratchpad `calle/`) en el que **él maneja** a Spider-Man por el Manhattan real, de Times Square al Empire State: mantener el dedo = telaraña, soltar = vuela, deslizar a los lados = gira, hacia arriba = pirueta, y piloto automático si no toca. Le gustó y pide:

1. «Completa la web»: esa ciudad 3D pasa a ser la ciudad de la web.
2. «Quita la tienda»: fuera entera.

**No es un juego** (palabras del usuario): es la forma de moverse por la web. **A cada parte se llega balanceándose**; nada te lleva a una parte de golpe. En los textos de la web no aparece la palabra «juego».

Eligió la opción **A**: la ruta tiene paradas, una por parte. Al llegar a una, Spider-Man se queda colgado y sale un botón para entrar; la parte se abre y, al cerrarla, se sigue hacia la siguiente. En el Empire State, «Hasta mañana».

Es su web personal de portafolio: se juzga la sensación (que parezca una película y se maneje bien en su iPhone).

## 2. Lo que ve el visitante

```
[Portada: pintar la máscara]           ← igual que ahora
        ↓ baja la página
[Ciudad 3D a pantalla completa]
  arriba: barra de la web (Atrás · 2/5 Mi barrio · Índice)
  debajo: «Mis fotos · 280 m»  ·  «Piloto automático»
  baliza roja en la próxima parada, flechas rojas en el suelo
        ↓ llega a la parada
  Spider-Man colgado del edificio de la parada; tarjeta abajo:
  ┌──────────────────────────────┐
  │ Mis fotos                    │
  │ Times Square                 │
  │ [ Entrar ]   Seguir          │
  └──────────────────────────────┘
        ↓ Entrar
[La parte, como ahora: escena del cuarto + su contenido]
  al final: [ Volver a la ciudad ↑ ]
        ↓
[Ciudad otra vez, en esa parada; sigue hacia la siguiente]
  … Con y sin máscara … Mis trajes … Empire State:
  tarjeta «Hasta mañana · Empire State» → Cierre
  (al final del Cierre: «Otra vuelta por la ciudad» → Times Square)
```

## 3. Objetivos, no objetivos y anti-objetivos

**Objetivos**
- La ciudad 3D del prototipo, tal cual se maneja hoy, es la ciudad de la web, con sus edificios reales, coches, tiendas a pie de calle, piruetas y piloto automático.
- Cuatro paradas en la ruta, cada una abre su parte; el índice te lleva balanceándote a cualquiera de ellas.
- La tienda desaparece sin dejar rastro: parada, sección, línea del índice, textos, imágenes, estilos y la descripción de la página.
- Se maneja bien en el iPhone (la app de Claude): fluido, sin quedarse atrapado.

**No objetivos**
- Rutas nuevas, más ciudad o barrios fuera del mapa actual.
- Cambiar la portada o el contenido de las partes (fotos, doble vida, trajes, cierre).
- Sonido.

**Anti-objetivos (fracaso aunque funcione)**
- Que el visitante se quede atrapado en la ciudad: siempre hay una salida visible (la barra de arriba con «Atrás» e «Índice»).
- Que la ciudad siga dibujando cuando no se ve (gasta batería) o que vaya a tirones en el iPhone.
- Que quede cualquier rastro de la tienda.
- Que la ciudad se quede en negro si el 3D falla: tiene que haber una versión sin 3D que deje entrar en cada parte.

## 4. Restricciones

- Next.js 15 con exportación estática (`npm run export`), TypeScript, three.js 0.187 (ya instalado), GSAP y Lenis (ya están). No se añaden dependencias.
- Se publica como artefacto privado `622492a3-4afb-4eb2-8f60-ec6822d11192` con `publish_files` desde `out/` (máx. 32 MiB por archivo, 64 MiB en total). Rama `claude/happy-curie-bcm8pc`.
- El repo es público: `public/img/privadas/` sigue fuera de git.
- Figura «muy parecida» a Spider-Man pero sin araña en el pecho ni telaraña en el traje (el muñeco actual ya lo cumple).
- Mapa: © colaboradores de OpenStreetMap, licencia ODbL. Los datos derivados (`datos.json`) se publican en el repo bajo ODbL y la web muestra el crédito. Fachadas: ambientCG, CC0.
- Todo el texto en español.

## 5. Enfoques considerados

1. **Meter la ciudad 3D dentro de la web (elegido).** El código del prototipo pasa al proyecto: la física como lógica pura en `lib/`, el dibujo en `components/`, y la ciudad (sección React) lo carga al acercarse. Las paradas hablan con `Recorrido` por las mismas funciones que hoy. Una sola web, carga única, el índice funciona con todo.
2. **El prototipo como página aparte metida en un iframe.** Más rápido de montar, pero dos copias de three.js y del muñeco, avisos entre ventanas para abrir partes, y el índice y la barra no saben dónde está Spider-Man.
3. **Rehacerlo con React Three Fiber.** Dependencia nueva y reescribir algo que ya funciona, sin nada que se vea mejor.

El usuario delegó el cómo; se elige el 1 por ser una sola web y reutilizar todo lo probado.

## 6. Lo que decidió el usuario

- La ciudad 3D del prototipo sustituye a la ciudad de vídeo.
- Ruta con paradas (opción A): colgado + botón para entrar, la parte se abre y al cerrarla se sigue; Empire State = «Hasta mañana».
- Fuera la tienda.
- Antes (en esta conversación): mapa real de Midtown, ruta Times Square → Empire State, edificios y coches como en la última versión del prototipo.

## 7. Diseño

Lo marcado *(mío)* lo decidí yo; se puede corregir.

### 7.1 Paradas y ruta
- Ruta de siempre: Times Square (7ª y 46) → 7ª y 34 → 5ª y 34 (Empire State).
- Paradas *(mío, por distancia: unos 10 s de piloto automático entre ellas)*:

| Orden | id (el de hoy) | Título | Lugar | Dónde |
|---|---|---|---|---|
| 1 | escritorio | Mis fotos | Times Square | 7ª Avenida a la altura de la 42 |
| 2 | cama | Con y sin máscara | La Séptima Avenida | 7ª Avenida a la altura de la 37 |
| 3 | mochila | Mis trajes | Herald Square | Calle 34, entre Broadway y la 6ª |
| 4 | cierre | Hasta mañana | Empire State | la meta actual (`META`) |

- Los puntos de las paradas los calcula `scripts/osm2ciudad.py` con su función `cruce()` (7th Avenue × West 42nd Street, 7th Avenue × West 37th Street, West 34th Street × Broadway) y van en `datos.json` junto a la ruta *(mío)*.
- `ZONAS` deja de vivir en `lib/vuelo.ts` (que se borra) y pasa a la nueva lógica de la ciudad con `id`, `titulo`, `lugar` y su punto en la ruta.
- El cartel de arriba dice la próxima parada y la distancia («Mis fotos · 280 m»). La baliza roja se mueve a la próxima parada; las flechas del suelo siguen marcando la ruta entera.

### 7.2 Llegar a una parada
- Se llega cuando Spider-Man pasa a menos de unos 25 m de la parada *(mío)*. Se cuelga del edificio más cercano a ese lado de la calle, como hoy en la meta (`colgarEnMeta`), balanceándose suave, y la cámara se queda detrás.
- Sale la tarjeta: título, lugar, «Entrar» (botón principal) y «Seguir» *(mío: para pasar de largo sin entrar)*. Mientras está, los toques en la ciudad no la mueven.
- Con el piloto automático va solo a cada parada y espera ahí con la tarjeta; no entra solo.
- «Seguir» o volver de la parte: suelta la telaraña con un impulso hacia la siguiente parada. En la última, «Seguir» no existe; solo «Entrar».

### 7.3 Abrir y cerrar una parte
- «Entrar» abre la parte igual que hoy en `Recorrido` (se monta su `Escena` del cuarto y su contenido debajo, y la página baja hasta ella), con un cambio: **mientras la parte está abierta, la ciudad se pliega** (deja de ocupar sitio en la página y deja de dibujar) *(mío)*. Así nunca queda media ciudad en pantalla donde el dedo no puede bajar la página.
- Al final de cada parte, «Volver a la ciudad ↑»: se desmonta la parte, la ciudad vuelve a pantalla completa en esa parada y Spider-Man sigue hacia la siguiente.
- En el Cierre, el botón es «Otra vuelta por la ciudad»: vuelve a empezar en Times Square.
- Hoy la parte se cierra sola al subir por encima de ella; eso se quita *(mío)*: se vuelve con el botón o con «Atrás» del menú.

### 7.4 Entrar y salir de la ciudad
- La página es: portada y debajo la ciudad (`data-capitulo="edificio"`, «Mi barrio»), que mide exactamente una pantalla (`100svh`).
- Encima de la ciudad el dedo maneja a Spider-Man y no baja la página (`touch-action: none` en el lienzo). Para no quedar a medias: si el scroll se para con la ciudad a medio ver, se desliza sola hasta llenar la pantalla cuando se ve más de un tercio, y si no, vuelve a la portada *(mío)*.
- Salidas siempre visibles: la barra de arriba (`Chrome`): «Atrás» lleva a la portada e «Índice» te lleva balanceándote a cualquier parte. El cartel de la próxima parada va por debajo de esa barra para no taparla.
- En ordenador: ratón (mantener = telaraña, arrastrar = girar), teclado (espacio, A/D o flechas, W o flecha arriba = pirueta) y la rueda baja o sube la página con normalidad.

### 7.5 Índice y barra de capítulos
- `CAPITULOS` queda: Hola (portada), Mi barrio (la ciudad), Mis fotos, Con y sin máscara, Mis trajes, Hasta mañana. La barra cuenta 1/6 … 6/6.
- **El índice no salta a la parte:** elegir una parte en el índice (o «Saltar al final») lleva a la ciudad y Spider-Man se balancea solo hasta esa parada, pasando de largo las de en medio. Al llegar sale su tarjeta con el foco en «Entrar». Si eliges una parada que ya has dejado atrás, da la vuelta y va hacia ella *(mío)*.
- **«Atrás» dentro de una parte** vuelve a la ciudad en esa parada (no salta a la parte anterior). En la ciudad, «Atrás» lleva a la portada *(mío)*.

### 7.6 Sin 3D
- Si el navegador no tiene WebGL o la carga falla, la ciudad enseña una foto fija de la ciudad (una captura de la propia ciudad 3D desde Times Square, guardada como webp) con las cuatro paradas como botones que abren cada parte *(mío; es la única excepción a «se llega balanceándose», porque sin 3D no hay balanceo)*. La misma foto sirve de fondo mientras carga.
- Con «reducir movimiento» se sigue jugando (lo mueve el dedo), pero sin líneas de viento, sin piruetas automáticas, sin inclinar la cámara y sin el cambio de ángulo con la velocidad *(mío)*.

### 7.7 Carga y peso
- La ciudad 3D (three.js, el muñeco, la física y el dibujo) se carga con `import()` cuando la ciudad está a una pantalla de verse; la portada no espera por él.
- Los datos del mapa pasan de `datos-ciudad.ts` a `public/ciudad/datos.json` (unos 740 KB, se piden con `fetch`); las texturas a `public/ciudad/tex/` (11 fachadas, acera y asfalto, unos 1,6 MB).
- El bucle de dibujo se para cuando la ciudad no se ve, cuando hay una parte abierta y cuando la pestaña está oculta.
- Presupuesto en el iPhone *(mío)*: como en el prototipo (pixel ratio ≤ 1,5, sombras de 1024, ≤ 420 coches circulando y ≤ 300 aparcados). Si en el iPhone real va a tirones, lo primero que se baja es el número de coches y luego las sombras.

### 7.8 Lo que se quita
- **Tienda:** `components/Tienda.tsx`, `COLGADOR_PLANOS` y `TIENDA` de `content/datos.ts`, la zona `colgador` y su línea en `CAPITULOS`, los estilos `.tienda*` y `.producto*` de `globals.css`, `public/img/tienda-*.webp` y `public/img/colgador.webp`, sus créditos, y las menciones en `app/layout.tsx` (descripción y metadatos).
- **Ciudad de vídeo:** `components/vuelo3d.ts`, `lib/vuelo.ts` y `lib/vuelo.test.ts`, `public/video/`, `public/img/ciudad/`, `scripts/videos.sh` y sus estilos (`.ciudad-*` que ya no se usen). `Ciudad.tsx` se reescribe.
- Se quedan `lib/pelicula.ts` (poses), `components/muneco.ts`, `Escena`, `Fotos`, `DobleVida`, `Trajes`, `Cierre`, `HeroPaint`, `Intro`, `Chrome` y `Motor`.

### 7.9 Lo que se trae del prototipo y dónde
| Prototipo (`scratchpad/calle/`) | En la web |
|---|---|
| `fisica.ts` (física, ruta, piloto, colgarse) | `lib/ciudad.ts`, pura y con tests; recibe los datos del mapa como parámetro en vez de importarlos |
| `main.ts` (escena, edificios, pantallas de Times Square, poses, piruetas, cámara, entrada) | `components/balanceo/` en piezas: escena y edificios, cámara y muñeco, entrada |
| `coches.ts` | `components/balanceo/coches.ts` |
| `datos-ciudad.ts` | `public/ciudad/datos.json` |
| `web/tex/*.webp` | `public/ciudad/tex/` |
| `osm2ciudad.py` | `scripts/osm2ciudad.py` (para regenerar el mapa; necesita las 4 descargas de OSM que se explican en su cabecera) |

El prototipo vive en el scratchpad de la sesión (`/tmp/claude-0/s/895223640025/scratchpad/calle/`), que puede borrarse: lo primero es copiarlo al repo *(mío)*.

La ciudad 3D expone a la sección React lo mínimo: arrancar en un lienzo, pausar y seguir, ir balanceándose a una parada, empezar de nuevo y avisar de «he llegado a la parada k».

### 7.10 Créditos
- Al pie del Cierre y en `CREDITOS.md`: «Mapa © colaboradores de OpenStreetMap (ODbL) · Fachadas: ambientCG (CC0)», y se quitan los créditos de lo borrado (fotos de la tienda y vídeos de la ciudad).
- En la ciudad, una línea pequeña abajo con el crédito del mapa, como en el prototipo.

## 8. Cómo se comprueba

- **Tests de la física** (`node --test`):
  - Con el piloto automático, desde la salida llega a las cuatro paradas en orden y se cuelga en cada una.
  - Nunca toca el suelo.
  - Desde 12 salidas al azar llega a la siguiente parada.
  - Tras «seguir» desde una parada va a la siguiente y no vuelve a la anterior.
- **Test de los coches:** dos coches del mismo carril nunca se pisan, tampoco al dar la vuelta al final del tramo.
- **En el navegador** (iPhone 13 emulado, Playwright, como `prueba.mjs` del prototipo):
  - Carga sin errores y el dedo maneja a Spider-Man.
  - Se llega a «Mis fotos», «Entrar» abre la parte y «Volver a la ciudad» sigue hacia la siguiente.
  - Elegir «Mis trajes» en el índice hace que Spider-Man se balancee hasta Herald Square y allí sale su tarjeta; no se abre la parte sin llegar.
  - «Atrás» dentro de una parte vuelve a la ciudad.
  - La barra de arriba siempre se ve.
  - No queda nada de la tienda: buscar «tienda» en `out/` no debe dar nada visible.
  - Capturas de cada paso.
- `npm test`, `tsc` y `npm run export` sin errores; luego se republica el artefacto.

## 9. Lo que queda al constructor

- Cómo partir `main.ts` en piezas y nombres de archivos dentro de `components/balanceo/`.
- El ajuste fino de dónde exactamente se cuelga en cada parada (que no quede pegado a una pared rara) y del encuadre de la cámara al llegar.
- El diseño de la tarjeta de parada con los estilos que ya tiene la web (tipografía `f-display`, rojo y marino).
- Si `Recorrido` y `Ciudad` se funden en un solo componente o siguen separados.
