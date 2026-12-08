# Web de Peter Parker — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Una web-película de una toma, la web del propio Peter Parker: portada pintada, su edificio, su cuarto, su barrio en Nueva York con Spider-Man balanceándose, fotos, con/sin máscara, trajes, tienda y firma.

**Architecture:** Una sola página de Next.js exportada como estática. Cada escena es una `<section>` con su propio ScrollTrigger (pin + scrub). Las fotos se mueven con una cámara virtual (transforms calculados por funciones puras). El pincel, la figura y las telarañas se dibujan en canvas 2D. Lenis da el scroll suave en escritorio.

**Tech Stack:** Next.js 15 (App Router, `output: 'export'`), TypeScript, Tailwind 4, GSAP 3 + ScrollTrigger, Lenis, `node --test` (TS nativo de Node 22) para la lógica pura.

**Spec:** `docs/superpowers/specs/2026-12-08-web-peter-parker-design.md`

## Global Constraints

- Proyecto en `webs/peter-parker/`. Las imágenes del actor y de la película van en `public/img/privadas/`, que está en `.gitignore`.
- Todas las rutas de imagen y recurso son **relativas** (`img/...`, sin `/` inicial), para que la exportación funcione dentro de la página privada de Claude.
- Formatos de imagen: JPEG o WebP (nada de AVIF). Escenas a 2560 px de ancho, galería a 1400 px.
- Fuentes: hoja de Google Fonts por `<link>` (permitida por la política de la página privada). Nada de `next/font`.
- Textos en español, en primera persona, con tono nocturno y adolescente con humor. Colores: rojo `--rojo`, azul marino `--marino`, blanco papel `--papel`.
- Pie con este texto exacto: "Ejercicio de diseño sin fines comerciales. Peter Parker y Spider-Man pertenecen a sus titulares; esta web no está afiliada ni respaldada por ellos."
- Solo se animan `transform`, `opacity` y `filter`. Canvas con densidad de píxeles ≤ 2, pausados cuando no se ven.
- Con `prefers-reduced-motion`: fundidos en vez de viajes, sin balanceo (la figura aparece ya en la parada) y portada con media máscara fija.
- Lenis solo con puntero fino (`matchMedia('(pointer: fine)')`); en táctil, scroll nativo.
- `sessionStorage` siempre dentro de try/catch.

## Review Focus

1. **Subir con el scroll:** todas las escenas ligadas al scroll tienen que ir marcha atrás sin saltos (balanceo, zooms, texto). Lo cubre el test de continuidad de `swingState`.
2. **Redimensionar o girar el móvil a mitad de escena:** los encuadres se recalculan (`ScrollTrigger.refresh` y el redibujado del canvas por ResizeObserver) y la cara pintada sigue sobre la cara.
3. **Táctil:** pintar con el dedo no bloquea el scroll y el divisor de con/sin se arrastra con el dedo.
4. **Faltan las imágenes privadas** (repo recién clonado): la página no se rompe y se ve un marcador con proporciones correctas.
5. **Teclado:** Tab llega a los puntos interactivos, al índice y al divisor; las flechas mueven el divisor; Esc cierra el índice.

---

### Task 1: Base del proyecto, recursos y exportación relativa

**Files:**
- Create: `webs/peter-parker/` (create-next-app con TS + Tailwind + App Router, sin `src/`), `next.config.ts`, `.gitignore` (+ `public/img/privadas/`), `scripts/relativize.mjs`, `public/img/**`, `CREDITOS.md`
- Create: `app/layout.tsx`, `app/globals.css`

**Interfaces:**
- Produces: tokens CSS `--rojo #d7261e`, `--marino #0d1b3d`, `--papel #f4efe6`, `--tinta #111`; clases de fuente `.f-display` (Anton) y `.f-texto` (Inter Tight); `.f-firma` (Mrs Saint Delafield); script `npm run export` → `out/` con rutas relativas.

- [ ] Paso 1: crear el proyecto, añadir `gsap` y `lenis`, y configurar `output: 'export'`, `images.unoptimized`, `trailingSlash: false`.
- [ ] Paso 2: optimizar las imágenes con Pillow a WebP (escenas a 2560 px y q 72, galería a 1400 px). Nombres según el diseño §6 y `CREDITOS.md` con autor y enlace de cada foto de Unsplash.
- [ ] Paso 3: escribir `relativize.mjs`, que en `out/**/*.{html,js,css}` cambia `"/_next/` → `"./_next/` y `/_next/` dentro de `url(` por la ruta relativa correcta.
- [ ] Paso 4: verificar con `npm run export && npx serve out -l 4000`. Servido bajo una subruta, la página carga sin 404 en la consola (comprobado con Playwright).
- [ ] Paso 5: commit.

### Task 2: Lógica pura (cámara, tramos 70/30 y balanceo) con tests

**Files:**
- Create: `lib/camera.ts`, `lib/timeline.ts`, `lib/swing.ts`, `lib/*.test.ts`

**Interfaces:**
- Produces:
  - `frame(img:{w,h}, view:{w,h}, focus:{x,y}, zoom:number): {x:number,y:number,scale:number}`. Es el transform de una capa del tamaño de la imagen para que el punto `focus` (0–1) quede centrado a ese zoom sobre una base "cover", con el borde ajustado para que nunca se vea fuera de la imagen.
  - `segment(p:number, n:number, travel=0.7): {i:number, phase:'travel'|'hold', t:number}`. Reparte el progreso 0–1 en `n` tramos; cada tramo dedica el 70 % a viajar y el 30 % a la pausa.
  - `swingState(move:'pendulo'|'voltereta'|'tiron'|'picado', t:number, a:{x,y}, b:{x,y}): {pos:{x,y}, rot:number, pose:Pose, rope:{x,y}|null}`, con `Pose = Record<Joint, number>` en radianes.
- [ ] Test `frame`: con `zoom=1` y `focus` en el centro sale `scale` = cover; con el foco en la esquina (0,0) la imagen queda ajustada al borde (x = 0, y = 0).
- [ ] Test `segment`: `segment(0.0,4)` → `{i:0,phase:'travel',t:0}`; `segment(0.2,4)` → `{i:0,phase:'hold'}`; `segment(1,4).i===3`.
- [ ] Test `swingState`: para cada movimiento, en `t=0` la posición es `a` y en `t=1` es `b` (±0,5 px); entre `t` y `t+0,001` la posición se mueve < 5 px (continuidad); `rope` no es null en mitad del péndulo.
- [ ] Implementar las tres funciones. Péndulo: punto de anclaje a mitad de camino entre `a` y `b`, más arriba, y ángulo con easing de seno. Voltereta: péndulo hasta `t=0,6`, después parábola con `rot` + 2π. Tirón: recta con easing `easeInOutCubic` y cuerda hasta `b`. Picado: caída hasta `t=0,5` y luego péndulo corto hasta `b`.
- [ ] Ejecutar `node --test lib/`: todo en verde. Commit.

### Task 3: Envoltorio (scroll suave, intro, barra de progreso, índice y pie)

**Files:**
- Create: `components/SmoothScroll.tsx`, `components/Intro.tsx`, `components/Chrome.tsx`, `content/capitulos.ts`

**Interfaces:**
- Produces: `CAPITULOS: {id:string, n:string, titulo:string}[]` (`portada`, `edificio`, `barrio`, `fotos`, `doble`, `trajes`, `tienda`, `cierre`). Cada sección tiene `id` y `data-capitulo`. `scrollToId(id)` está en `components/SmoothScroll.tsx` (usa Lenis si existe y, si no, `scrollIntoView`).
- [ ] Intro: fondo rojo, araña SVG dibujada a trazo y salida con `clip-path: circle()`. Total ≤ 1,6 s, una vez por sesión y no bloquea.
- [ ] Chrome:
  - Línea de progreso de 2 px abajo.
  - Arriba a la izquierda "P·P" y "04 / 08 — Mis fotos", que se actualiza con IntersectionObserver.
  - Botón "Índice": diálogo con la lista de capítulos; Esc lo cierra y el foco se queda atrapado dentro mientras está abierto.
  - Enlace oculto "Saltar la película" que lleva al índice.
- [ ] Verificar en el navegador: la intro desaparece, la barra avanza y el índice salta. Commit.

### Task 4: Portada pintada

**Files:**
- Create: `components/HeroPaint.tsx`, `lib/suit.ts`, `content/cara.ts`

**Interfaces:**
- Consumes: `img/privadas/hero.png` (el recorte, 1714×2576); si falta, se usa `img/hero-marcador.svg`.
- Produces:
  - `CARA = {cx, cy, rx, ry, ojoI:{x,y,ang}, ojoD:{x,y,ang}}` en coordenadas 0–1 de la imagen.
  - `buildSuit(img, cara): HTMLCanvasElement`, que dibuja:
    - la luminancia de la foto en multiplicar sobre el rojo, para que la tela siga el relieve;
    - líneas radiales negras desde el centro de la cara y arcos concéntricos;
    - lentes blancas con marco negro grueso (forma de las películas);
    - todo recortado al canal alfa.
- [ ] El pincel:
  - Máscara oculta a 0,5× de resolución.
  - Sellos de cerdas: 6–10 círculos con radio aleatorio a lo largo del segmento, grosor según la velocidad.
  - Desvanecimiento con `destination-out` a alfa 0,025 por fotograma (≈ 2 s).
  - Composición `destination-in` en un solo rAF, que se para fuera de pantalla.
- [ ] Ratón: pinta con `pointermove`. Táctil: `touchmove` pasivo (sin bloquear el scroll) + un trazo automático de demostración al cargar.
- [ ] Movimiento reducido: media máscara fija; clic o toque alterna.
- [ ] Composición: "PETER" gigante detrás del recorte y "PARKER" en contorno delante. Línea "Fotógrafo por libre. Vecino de Queens. Llego tarde a casi todo." y la pista "Pasa el ratón" / "Desliza".
- [ ] Ajustar `CARA` a ojo sobre la foto, mirando una captura, hasta que las lentes queden sobre los ojos.
- [ ] Comprobar 60 fps con una traza de rendimiento de Chromium (sin fotogramas largos de más de 16 ms al pintar). Commit.

### Task 5: Escena de cámara reutilizable, edificio y cuarto

**Files:**
- Create: `components/Escena.tsx` (escena fijada con una lista de planos), `components/Hotspot.tsx`, `content/cuarto.ts`

**Interfaces:**
- Consumes: `frame`, `segment` (Task 2), `scrollToId` (Task 3).
- Produces: `<Escena id planos={Plano[]} salida?: {foco, color}>` con `Plano = {src, w, h, desde:{foco,zoom}, hasta:{foco,zoom}, titulo?, texto?, hotspot?:{x,y,label,destino}}`:
  - En el tramo de viaje interpola de `desde` a `hasta`; en la pausa muestra el título.
  - Entre planos hay barrido lateral (−8 % + `blur(6px)` y fundido).
  - `salida` hace el zoom ×6 hacia el foco durante 1,2 s de scroll y funde al color de la siguiente sección.
- [ ] Edificio: fachada de ladrillo, ventana encendida con un pulso y hotspot que salta al cuarto. La salida hace zoom a la ventana.
- [ ] Cuarto, primera pasada (ventana): foto de la mesa junto a la ventana, plano de la ventana. El hotspot va al barrio. La salida hace zoom a la ventana.
- [ ] Verificar: subir y bajar a mano a 1440 y a 390 sin saltos y con los títulos solo en la pausa. Commit.

### Task 6: Mi barrio — Spider-Man por Nueva York

**Files:**
- Create: `components/Barrio.tsx`, `lib/figure.ts`, `content/barrio.ts`

**Interfaces:**
- Consumes: `swingState`, `segment`.
- Produces: `drawFigure(ctx, state, escala, colores)`, que dibuja:
  - un esqueleto 2D (cabeza, torso, brazo y antebrazo ×2, muslo y pierna ×2) con piezas redondeadas;
  - la paleta de las películas: rojo `#c8102e` con líneas finas oscuras, laterales y muslos azul `#1d3f8f`, botas y guantes rojos;
  - lentes blancas con marco negro y araña negra en el pecho;
  - la telaraña como curva desde la mano hasta `rope`.
- [ ] Cinco lugares, en este orden:
  1. Azoteas con depósitos de agua (dorado)
  2. Tren 7 (atardecer rojo)
  3. Midtown (hora azul)
  4. Puente de Queensboro (noche)
  5. La fachada (noche), en la que se mete por la ventana
- [ ] Los saltos usan, en orden, péndulo, voltereta, tirón y picado. Paneo dentro de cada foto y barrido con desenfoque entre fotos.
- [ ] Texto cinético por bloques en cada pausa: la línea entra desde `overflow:hidden`, con bandas roja y marina que barren con `scaleX`. Copias:
  - "CONOZCO / CADA AZOTEA / DE QUEENS"
  - "EL 7 PASA / A LAS 2:14"
  - "ABIERTO / DE MADRUGADA"
  - "VOLVER / ANTES QUE / MAY"
- [ ] ←/→ saltan a la parada vecina mientras la escena está activa.
- [ ] Verificar marcha atrás y adelante y el encuadre en móvil. Commit.

### Task 7: Capítulos del cuarto (fotos, con/sin, trajes y tienda)

**Files:**
- Create: `components/Fotos.tsx`, `components/DobleVida.tsx`, `components/Trajes.tsx`, `components/Mascara.tsx`, `components/Tienda.tsx`, `content/fotos.ts`, `content/trajes.ts`, `content/tienda.ts`

**Interfaces:**
- Consumes: `<Escena>` (Task 5) para la parada del cuarto antes de cada capítulo: escritorio → fotos, cama → con/sin, mochila → trajes, colgador → tienda.
- [ ] **Fotos:** unas 9 fotos en CSS 3D (`perspective: 1200px`, `translateZ` de −2400 a 0); el scroll avanza la cámara y el ratón la inclina ±4°. Pie en primera persona visible cuando z > −600. En móvil, 6 fotos y menos profundidad.
- [ ] **Con / sin:**
  - Pantalla partida con `clip-path: inset()`; divisor con `role="slider"`, `aria-valuenow` y flechas ±5 %, que se arrastra con puntero.
  - Izquierda: el actor en el estreno. Derecha: el fotograma de la película.
  - Dos líneas enfrentadas.
- [ ] **Trajes:**
  - `<Mascara variante>` en SVG, con forma de cabeza, red de líneas y lentes de marco ancho, y colores por variante:
    1. Casero (sudadera roja y gafas)
    2. Stark (rojo y azul)
    3. Iron Spider (rojo y dorado)
    4. Sigilo (negro)
    5. Mejorado (rojo, azul y negro)
    6. Final (rojo y azul brillantes)
  - Inclinación 3D al pasar el ratón, más un brillo. En táctil, voltear con un toque.
  - Nombre, año y una línea de historia en su voz.
- [ ] **Tienda:**
  - 3 productos (sudadera, gorra, bolsa) con foto de la prenda lisa y gráfico propio en SVG superpuesto con `mix-blend-mode: multiply`.
  - Tallas seleccionables. El botón "Añadir a la mochila" muestra "Es de exposición: aquí no se vende nada".
- [ ] Verificar cada capítulo a 1440 y a 390. Commit.

### Task 8: Cierre y repaso final

**Files:**
- Create: `components/Cierre.tsx`, `content/firma.ts` (trazo SVG de una línea)
- Modify: `app/page.tsx` (orden final)

- [ ] El cuarto de noche y la firma "Peter Parker" escribiéndose con `stroke-dashoffset` al entrar.
- [ ] Frase final "Si ves algo rojo pasar por tu ventana, saluda." y el pie con el aviso legal y los créditos.
- [ ] Pulido con make-interfaces-feel-better: tipografía, zonas de clic ≥ 44 px, estados de foco y alineación.
- [ ] Verificación con agent-browser (o Playwright) a 1440 y a 390:
  - capturas de cada capítulo;
  - consola sin errores;
  - Lighthouse de rendimiento y accesibilidad ≥ 90 sobre `out/`;
  - CLS < 0,1.
- [ ] Ejecutar `verification-before-completion`, exportar y publicar `out/` como página privada de Claude. Commit y push.
