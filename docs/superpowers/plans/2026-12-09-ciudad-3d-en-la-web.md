# La ciudad 3D en la web (sin tienda): plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** La ciudad 3D del prototipo, con cuatro paradas a las que se llega balanceándose, sustituye a la ciudad de vídeo de `webs/peter-parker`, y la tienda desaparece.

**Architecture:** La física y el tráfico pasan a `lib/` como lógica pura con tests (`node --test`). El dibujo con three.js va en `components/balanceo/` y expone una API pequeña (`arrancar`) que `Ciudad.tsx` carga con `import()`. `Recorrido` y `Chrome` hablan con la ciudad por eventos de `window`.

**Tech Stack:** Next.js 15 (export estático), React 19, TypeScript, three.js 0.187, GSAP/Lenis (ya en `Motor.tsx`), Playwright preinstalado para la prueba en navegador.

**Spec:** `docs/superpowers/specs/2026-12-09-ciudad-3d-en-la-web-design.md`

## Global Constraints

- Todo en `webs/peter-parker/` salvo que se diga otra cosa. Rama `claude/happy-curie-bcm8pc`; commits en español con las líneas `Co-Authored-By` y `Claude-Session` de la sesión.
- No se añaden dependencias.
- Textos visibles en español; **la palabra «juego» no aparece en ningún texto visible** (ni `aria-label`).
- Rutas de archivos públicos **relativas, sin `/` delante**: `ciudad/datos.json`, `ciudad/tex/Facade018A.webp`, `ciudad/poster.webp` (la página privada de Claude sirve bajo una ruta propia).
- `lib/*.ts` es puro: sin three.js ni DOM, importaciones relativas con extensión `.ts` (los tests corren con `node --test lib/*.test.ts`).
- El muñeco es el de `components/muneco.ts` tal cual (sin araña en el pecho ni telaraña en el traje).
- Crédito del mapa, literal: «Mapa © colaboradores de OpenStreetMap (ODbL) · Fachadas: ambientCG (CC0)».
- Presupuesto en táctil (`matchMedia("(pointer: coarse)")`): pixel ratio ≤ 1,5; sombras 1024; ≤ 420 coches circulando y ≤ 300 aparcados (en ordenador: 1,75; 2048; 600 y 500).
- El bucle de dibujo no corre si la ciudad no se ve, si está plegada (parte abierta) o si la pestaña está oculta.
- Paradas, en este orden y con estos textos: 0 `escritorio` «Mis fotos» «Times Square»; 1 `cama` «Con y sin máscara» «La Séptima Avenida»; 2 `mochila` «Mis trajes» «Herald Square»; 3 `cierre` «Hasta mañana» «Empire State».
- El prototipo está en `/tmp/claude-0/s/895223640025/scratchpad/calle/` (y los OSM en `…/scratchpad/osm/t1..t4.osm`): se lee de ahí, no se modifica.

## Review Focus

1. **Scroll que se para con la ciudad a medio ver** (iPhone, desde la portada): debe terminar de colocarse sola (o volver a la portada si se ve menos de un tercio), nunca quedarse a medias. Test en la tarea 5.
2. **Índice usado con una parte abierta**: la parte se cierra, la ciudad vuelve y Spider-Man sale balanceándose hacia la parada elegida; no se abre la parte sin llegar. Test en la tarea 5.
3. **Sin WebGL o sin `datos.json`**: se ve el póster con las cuatro paradas como botones, sin errores en consola. Test en la tarea 5.
4. **Teclas con una parte abierta**: Espacio y flechas no mueven a Spider-Man ni se tragan el scroll fuera de la ciudad. Test en la tarea 5.
5. **Girar el móvil o cambiar el tamaño de la ventana** con la ciudad en pantalla: el lienzo y la cámara se ajustan al nuevo tamaño. Test en la tarea 5.

---

### Task 1: El mapa, las texturas y el póster dentro del repo

**Files:**
- Create: `scripts/osm2ciudad.py` (copia de `calle/osm2ciudad.py`, con los cambios de abajo)
- Create: `public/ciudad/datos.json`, `public/ciudad/tex/*.webp` (13: `Facade001`, `006`, `014`, `018A`–`025A` sin `017`, `acera`, `asfalto`, desde `calle/web/tex/`), `public/ciudad/poster.webp`
- Create: `scripts/poster-ciudad.mjs` (captura del prototipo)

**Interfaces:**
- Produces: `public/ciudad/datos.json` con forma `{ edificios: [h, hmin, tex, number[]][], calles: [ancho, number[], unico][], ruta: [x, z][3], paradas: [x, z][4] }`.
  - `ruta` es ya la polilínea que se sigue: `[Times Square 40 m al norte de la 46 (z − 40), 7ª × 34, Empire State]`, con Empire State = `(5ª×34).x − 70, (5ª×34).z` (lo que hoy calcula `fisica.ts` como `META`).
  - `paradas` = `[7th Avenue × West 42nd Street, 7th Avenue × West 37th Street, West 34th Street × Broadway, Empire State]`, cada una **proyectada sobre `ruta`**; la última es igual a `ruta[2]`.

- [ ] **Step 1:** Copia el conversor y cámbialo: uso `python3 -I scripts/osm2ciudad.py <carpeta con t1..t4.osm> <salida.json>`, escribe solo el JSON (sin `.ts`), saca `ruta` y `paradas` como arriba, y explica en su cabecera cómo bajar los cuatro trozos (`https://api.openstreetmap.org/api/0.6/map?bbox=…`, los cuatro cuadrantes de `BBOX`) y que los datos son ODbL.
- [ ] **Step 2:** Genera y comprueba la forma.
  Run: `python3 -I scripts/osm2ciudad.py /tmp/claude-0/s/895223640025/scratchpad/osm public/ciudad/datos.json && node -e 'const d=require("./public/ciudad/datos.json");console.log(d.edificios.length,d.calles.length,d.ruta.length,d.paradas.length,JSON.stringify(d.paradas))'`
  Expected: `5841 99 3 4 …` (edificios y calles como en el prototipo); las paradas 0 y 1 con x ≈ −117 y z entre −620 y 380, la 2 con z ≈ 380, la 3 igual a `ruta[2]`.
- [ ] **Step 3:** Copia las 13 texturas a `public/ciudad/tex/`.
- [ ] **Step 4:** Póster. `scripts/poster-ciudad.mjs` abre el prototipo (`calle/web/`) con Playwright a 1600×1000, esconde el texto de encima (`#estado, #dist, #ayuda, .credito`), fija la cámara con `__calle.foto([-118, 26, -330, -116, 18, -200])`, espera 2 s y guarda un PNG; luego `python3 -I -c` con PIL lo pasa a `public/ciudad/poster.webp` (calidad 80).
  Expected: el webp existe, pesa menos de 250 KB y al abrirlo se ve la 7ª Avenida con las pantallas de Times Square.
- [ ] **Step 5:** Commit: `git add scripts/osm2ciudad.py scripts/poster-ciudad.mjs public/ciudad && git commit -m "Ciudad 3D: el mapa de Midtown, sus texturas y el póster entran en la web"`

### Task 2: La física del balanceo con paradas (`lib/ciudad.ts`)

**Files:**
- Create: `lib/ciudad.ts` (desde `calle/fisica.ts`)
- Test: `lib/ciudad.test.ts`

**Interfaces:**
- Consumes: `public/ciudad/datos.json` (tarea 1); `sum, res, por, pto, largo, unit, type V3` de `./pelicula.ts` (en vez de los suyos).
- Produces:
  - `type DatosCiudad = { edificios: [number, number, number, number[]][]; calles: [number, number[], number][]; ruta: [number, number][]; paradas: [number, number][] }`
  - `type Edificio` (igual que en el prototipo)
  - `type Ciudad = { edificios: Edificio[]; en(x, z, margen?): Edificio[]; alturaEn(x, z, y?): number; calles: DatosCiudad["calles"]; ruta: V3[]; paradas: V3[]; sParadas: number[] }`
  - `function ciudad(d: DatosCiudad): Ciudad`
  - `function sEn(c: Ciudad, x: number, z: number): { s: number; fuera: number }`: metros recorridos por la ruta hasta su punto más cercano, y la distancia a él.
  - `function puntoRuta(c: Ciudad, s: number): V3` (y = 0; `s` se recorta a la ruta)
  - `type Jugador`: el del prototipo, cambiando `tramo`, `llegado` y `meta` por `objetivo: number`, `parado: boolean` y `colgado?: [V3, V3]` (ancla, punto donde cuelga).
  - `type Entrada = { tela: boolean; giro: number; auto: boolean }`
  - `G`, `frente(rumbo)`, `derecha(rumbo)`, `buscarAncla(c, j, lado)` como en el prototipo
  - `const LLEGA = 25`
  - `function inicio(c: Ciudad): Jugador`: en `ruta[0]` a 42 m de alto, mirando hacia `ruta[1]`, con `objetivo: 0`
  - `function paso(c: Ciudad, j: Jugador, e: Entrada, dt: number): Jugador`
  - `function seguir(c: Ciudad, j: Jugador, k: number): Jugador`: suelta la parada (si está colgado) y pone rumbo a la parada `k` (recortada a 0..3)

- [ ] **Step 1: Write the failing tests** in `lib/ciudad.test.ts`. Cargan `ciudad(JSON.parse(readFileSync(new URL("../public/ciudad/datos.json", import.meta.url), "utf8")))` y simulan a `dt = 1/60` con el piloto (`{ tela: false, giro: 0, auto: true }`). Helper `hasta(c, j, segundos, e)`: avanza hasta que `j.parado` o se acaba el tiempo, y devuelve también `ymin`.
  - `"el piloto llega a las cuatro paradas en orden y se cuelga"`: desde `inicio(c)`, para `k = 0..3`, en ≤ 120 s: `assert.equal(j.parado, true); assert.equal(j.objetivo, k)`; si `k < 3`, `j = seguir(c, j, k + 1)`. Al final, `assert.ok(ymin > 8)`.
  - `"colgado en una parada no se mueve con el dedo"`: parado en la 0, 3 s con `{ tela: true, giro: 1, auto: false }` → sigue `parado` y `dist(j.pos, j.colgado![1]) < 2.5`.
  - `"tras seguir no vuelve a la parada anterior"`: parado en la 1, `seguir(c, j, 2)`; mientras va: `sEn(...).s` nunca baja más de 30 m de su máximo; llega parado a la 2 en ≤ 120 s.
  - `"a una parada de atrás da la vuelta y pasa de largo las de en medio"`: parado en la 2, `seguir(c, j, 0)`; la primera vez que `parado`, `j.objetivo === 0`, en ≤ 150 s.
  - `"a una parada lejana pasa de largo las de en medio"`: `seguir(c, inicio(c), 3)`; la primera vez que `parado`, `j.objetivo === 3`, en ≤ 150 s.
  - `"elegir la parada en la que ya está no la suelta"`: parado en la 1, `seguir(c, j, 1)` → `parado` y `colgado` iguales.
  - `"desde 12 salidas al azar llega a la parada que toca"`: LCG `s = 12345`, `r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)`; pos `[-350 + r()*600, 30 + r()*30, -650 + r()*900]`, rumbo `r()*2π`, vel 20 en ese rumbo, `objetivo = Math.floor(r()*4)`; las 12 llegan paradas en su objetivo en ≤ 240 s.
- [ ] **Step 2:** Run `cd webs/peter-parker && node --test lib/ciudad.test.ts`. Expected: FAIL (no existe `./ciudad.ts`).
- [ ] **Step 3:** Implementa `lib/ciudad.ts` portando `fisica.ts`. Lo nuevo:
  - **Piloto por la ruta en metros** (sustituye a `tramo`). Calcula `{ s, fuera } = sEn(...)`, `sObj = sParadas[objetivo]` y `dir = Math.sign(sObj - s)`. El punto al que apunta es:
    - si `fuera > 18`, `puntoRuta(c, s)` (vuelve a la ruta);
    - si no, `puntoRuta(c, s + dir * Math.min(45, Math.abs(sObj - s)))`.
    - El atasco reaparece en `puntoRuta(c, s + dir * 20)` a 36 m, mirando en `dir`.
  - **Llegar:** si no está parado y la distancia horizontal a `paradas[objetivo]` es `< LLEGA`, pasa a `parado = true` y `ancla = null`. Solo cuenta la parada `objetivo`; las de en medio no.
  - **Colgado** (generaliza `colgarEnMeta`):
    - Engancha a la derecha de la marcha y, si no hay, a la izquierda (en el Empire State la derecha es el lado sur, que es el suyo).
    - Mientras está `parado`, `paso` ignora la entrada.
  - **`seguir`:**
    - Si `k === objetivo` y está parado, no cambia nada.
    - Si no, `objetivo = k`, `parado = false` y se borran `colgado` y `reloj`.
    - Si estaba colgado, sale con velocidad 14 en la dirección de la ruta hacia `k` (+10 hacia arriba) y ese rumbo.
- [ ] **Step 4:** Run `node --test lib/ciudad.test.ts`. Expected: PASS los 7.
- [ ] **Step 5:** Commit `lib/ciudad.ts lib/ciudad.test.ts`: «Ciudad 3D: la física del balanceo con cuatro paradas».

### Task 3: El tráfico (`lib/trafico.ts`)

**Files:**
- Create: `lib/trafico.ts` (la parte sin three.js de `calle/coches.ts`: `via`, `punto`, el reparto y el avance)
- Test: `lib/trafico.test.ts`

**Interfaces:**
- Consumes: `type V3` de `./pelicula.ts`; `Ciudad["calles"]`, `Ciudad["ruta"]` (tarea 2, solo como datos).
- Produces:
  - `type Coche = { tipo: number; s: number; a: number; b: number; carril: number; sentido: 1 | -1; vel: number; aparcado: boolean; via: Via; cache: { k: number } }`
  - `tipo`: 0 taxi, 1 taxi furgoneta, 2 SUV, 3 berlina, 4 autobús.
  - `const LARGOS = [4.85, 4.4, 5.6, 4.85, 12.2]`
  - `function repartir(calles, ruta: V3[], tactil: boolean, azar?: () => number): Coche[]`: mismas reglas que el prototipo (tramo a ≤ 380 m de la ruta, primero las calles de la ruta, los de las calles que cruzan y los aparcados barajados hasta el tope).
  - `function avanzar(c: Coche, dt: number): void`: da la vuelta dentro de `[a, b]`; los aparcados no se mueven.
  - `function donde(c: Coche): { x: number; z: number; dx: number; dz: number }`: posición y dirección de marcha, ya con `sentido`.

- [ ] **Step 1: Write the failing tests** (datos de `public/ciudad/datos.json`, `azar` = la misma LCG de la tarea 2):
  - `"ningún coche pisa al de delante en su carril, tampoco al dar la vuelta"`. Agrupa los que circulan por `via`, `carril` y `sentido`. Durante 120 s a pasos de 0,1 s comprueba en cada paso:
    - que entre dos seguidos haya `≥ 13`;
    - y que el hueco de la vuelta, `(b - último) + (primero - a)`, también sea `≥ 13`.
  - `"respeta el tope en el móvil"`: circulando ≤ 420, aparcados ≤ 300.
  - `"hay tráfico en la 7ª delante de la salida"`: al menos 8 coches circulando con `|x - ruta[0][0]| < 15` y `z` entre −560 y −300 (el fallo que tuvo el prototipo).
- [ ] **Step 2:** Run `node --test lib/trafico.test.ts`. Expected: FAIL (no existe el módulo).
- [ ] **Step 3:** Implementa `lib/trafico.ts`. Conserva `s < b - 14` al repartir: así el hueco de la vuelta nunca baja del largo de un autobús.
- [ ] **Step 4:** Run `node --test lib/trafico.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit: «Ciudad 3D: el tráfico, con su test de carriles».

### Task 4: La ciudad en un lienzo (`components/balanceo/`)

**Files:**
- Create: `components/balanceo/escena.ts`: renderer, cielo de atardecer, bruma, luces y `textura(url)`.
- Create: `components/balanceo/edificios.ts`: fachadas, tiendas a pie de calle, cornisas, azoteas, depósitos, máquinas, calles y pantallas de Times Square.
- Create: `components/balanceo/coches.ts`: perfiles extruidos e `InstancedMesh` encima de `lib/trafico.ts`.
- Create: `components/balanceo/ruta.ts`: cinta de flechas y baliza.
- Create: `components/balanceo/spiderman.ts`: muñeco, poses, piruetas y líneas de viento.
- Create: `components/balanceo/camara.ts`: seguimiento, sin meterse en edificios, y encuadre al estar colgado.
- Create: `components/balanceo/index.ts`: carga, bucle, entrada y API.

Todo se porta desde `calle/main.ts` y `calle/coches.ts`, cambiando:
- `RUTA`/`META` por `c.ruta`/`c.paradas`;
- `llegado` por `parado`;
- las URLs `tex/…` por `ciudad/tex/…`.

**Interfaces:**
- Consumes: `ciudad, inicio, paso, seguir, sEn, frente, derecha, type Ciudad, type Jugador` (tarea 2); `repartir, avanzar, donde, LARGOS` (tarea 3); `cargarMuneco` (`components/muneco.ts`); `POSES, espejo, mixPose, type Pose` (`lib/pelicula.ts`).
- Produces (`components/balanceo/index.ts`):
  - `type Aviso = { objetivo: number; distancia: number; parado: boolean; auto: boolean }`: `distancia` en metros, redondeada a 10, en línea recta hasta `paradas[objetivo]`.
  - `type CiudadViva = { pausar(): void; reanudar(): void; irA(k: number): void; reiniciar(): void; activa(si: boolean): void; tamano(): void; destruir(): void }`
  - `function arrancar(lienzo: HTMLCanvasElement, o: { tactil: boolean; reducido: boolean; alAviso: (a: Aviso) => void }): Promise<CiudadViva>`
    - Rechaza la promesa si no hay WebGL o falla `fetch("ciudad/datos.json")`.
    - `alAviso` solo se llama cuando cambia algún campo.
    - `irA(k)` es `j = seguir(c, j, k)`.
    - `reiniciar()` es `j = inicio(c)`.
    - `activa(false)` hace que el teclado no cuente y suelta la telaraña.
    - `tamano()` reajusta el lienzo y la cámara a su caja (además, un `ResizeObserver` lo llama solo).
  - Con `?prueba` en la URL: `window.__ciudad = { estado(): Aviso & { pos: number[]; tela: boolean }, cerca(k: number): void }`. `cerca` coloca a Spider-Man en la ruta, 120 m antes de la parada `k` y mirando hacia ella.

- [ ] **Step 1:** Porta `escena.ts`, `edificios.ts`, `coches.ts` y `ruta.ts`. Cada uno es una función `poner…(escena, …)` que añade lo suyo a la escena. La baliza se mueve con `moverBaliza(p: V3)` y se esconde con `p = null`.
- [ ] **Step 2:** Porta `spiderman.ts` (`objetivo` de poses, `TRUCOS`, `ponerMuneco` y `soplar`) y `camara.ts`. Con `reducido`:
  - sin líneas de viento;
  - sin piruetas automáticas (las que se piden deslizando el dedo sí salen);
  - sin inclinar la cámara al girar;
  - el ángulo de visión no cambia con la velocidad.
- [ ] **Step 3:** Escribe `index.ts`:
  - **Entrada:** dedo, ratón y teclado como en el prototipo. El teclado se escucha en `window`, pero solo cuenta con `activa(true)`; mientras está `parado` no se lee nada.
  - **Piloto:** tras 1,5 s sin tocar.
  - **Bucle:** `requestAnimationFrame` que se cancela en `pausar()` y en `visibilitychange` (oculta). `dt` se recorta a 0,05 s.
  - **Baliza:** en `paradas[objetivo]`; se esconde mientras está parado.
- [ ] **Step 4:** Run `cd webs/peter-parker && npx tsc --noEmit`. Expected: sin errores en `components/balanceo/*`.
- [ ] **Step 5:** Commit: «Ciudad 3D: la ciudad, los coches y Spider-Man se dibujan desde components/balanceo».

### Task 5: La sección de la ciudad, las paradas y las partes

**Files:**
- Rewrite: `components/Ciudad.tsx`
- Modify: `components/Recorrido.tsx`, `components/Chrome.tsx`, `content/datos.ts` (añade `PARADAS` y quita `colgador` de `CAPITULOS`), `app/globals.css` (estilos nuevos `.ciudad3d*`)
- Create (test): `scripts/prueba-ciudad.mjs`. Usa Playwright con `createRequire` y `NODE_PATH=/opt/node22/lib/node_modules`, como `calle/prueba.mjs`. Sirve `out/` interceptando `http://pp.local/**`, emula un iPhone 13 y abre `index.html?prueba`.

**Interfaces:**
- Consumes: `arrancar`, `type CiudadViva`, `type Aviso` (tarea 4); `scrollToId`, `deslizar`, `reducido` (`Motor.tsx`).
- Produces:
  - `PARADAS: { id: "escritorio" | "cama" | "mochila" | "cierre"; titulo: string; lugar: string }[]` en `content/datos.ts`, con los textos de Global Constraints.
  - `CAPITULOS` = portada «Hola», edificio «Mi barrio», escritorio «Mis fotos», cama «Con y sin máscara», mochila «Mis trajes», cierre «Hasta mañana».
  - Eventos de `window`:
    - `pp:ir` (detail: índice de parada): cierra la parte abierta, lleva el scroll a la ciudad y llama a `irA(k)`.
    - `pp:volver`: cierra la parte abierta; Spider-Man sigue colgado en esa parada, con su tarjeta.
    - `pp:reiniciar`: cierra la parte, lleva a la ciudad y llama a `reiniciar()`.
  - `Ciudad` props: `{ plegada: boolean; onEntrar: (k: number) => void }`.

- [ ] **Step 1: Write the failing browser test** `scripts/prueba-ciudad.mjs`. Sale con código 1 si falla cualquier `assert`, guarda capturas `prueba-ciudad-N.png` en el scratchpad y comprueba en este orden:
  1. Carga sin `pageerror` ni errores de consola.
  2. **Scroll a medio ver:** baja hasta que la ciudad ocupa el 50 % de la pantalla y suelta. En ≤ 2 s, `#edificio` tiene `top` entre −2 y 2 px.
  3. **El dedo maneja:** mantener y arrastrar a la derecha (CDP `Input.dispatchTouchEvent`) deja `__ciudad.estado().tela === true`.
  4. **Llegar y entrar:**
     - `__ciudad.cerca(0)` y espera a `estado().parado`.
     - Se ve la tarjeta con «Mis fotos», «Times Square», «Entrar» y «Seguir».
     - Pulsa «Entrar»: existe `#escritorio` y `#edificio` no se ve (`offsetParent === null`).
  5. **Teclas con la parte abierta:** Espacio no pone `tela` a `true`.
  6. **Volver a la ciudad:** el botón deja `#edificio` visible y `estado().objetivo === 1` con `parado === false`.
  7. **Índice con una parte abierta:**
     - Entra en «Mis fotos» otra vez y luego, desde el índice, elige «Mis trajes».
     - `#escritorio` desaparece, `#mochila` no existe todavía y `estado().objetivo === 2`.
     - `__ciudad.cerca(2)` y espera a `parado`: la tarjeta dice «Mis trajes».
  8. **«Atrás» dentro de una parte:** entra, pulsa «Atrás»; la ciudad vuelve, sigue `parado` en la 2 y la tarjeta se ve.
  9. **Girar el móvil:** `setViewportSize(844, 390)`. En ≤ 1 s, el lienzo mide 844×390 en CSS.
  10. **Sin rastro de la tienda ni de «juego»:** el texto visible de la página y los `aria-label` no contienen «tienda» ni «juego», y en el índice hay 6 entradas.
  11. **Sin WebGL:** un segundo navegador con `--disable-3d-apis`, y un tercer arranque con `ciudad/datos.json` abortado.
      - En los dos: en ≤ 10 s se ve el póster y cuatro botones con los títulos de `PARADAS`, sin `pageerror`.
      - Pulsar «Mis trajes» abre `#mochila`.
- [ ] **Step 2:** Run `cd webs/peter-parker && npm run export && NODE_PATH=/opt/node22/lib/node_modules timeout 900 node scripts/prueba-ciudad.mjs`. Expected: FAIL en el paso 2 o en el 3 (la ciudad vieja no tiene `__ciudad`).
- [ ] **Step 3:** Reescribe `Ciudad.tsx`.
  - **La sección:**
    - `<section id="edificio" data-capitulo="edificio" className="ciudad3d">` de `100svh`, con un `hidden` cuando `plegada`.
    - Dentro: `<h2 className="sr-only">Mi barrio</h2>` y un texto `sr-only` que explica cómo moverse.
    - El lienzo con `touch-action: none`.
  - **Carga:**
    - Póster de fondo mientras carga.
    - `import("./balanceo")` cuando la sección está a una pantalla (`IntersectionObserver` con `rootMargin: "100% 0px"`).
    - Si falla, estado `sin-3d`: póster y cuatro botones que llaman a `onEntrar(k)`.
  - **Pausa:**
    - `pausar()` y `reanudar()` según visibilidad (`threshold: 0`) y `plegada`.
    - `activa()` cuando se ve ≥ 60 % y no está plegada.
  - **Encajar la ciudad:** 150 ms sin scroll con la ciudad a medio ver →
    - si se ve más de un tercio, `deslizar` hasta su `top`;
    - si se ve menos, `deslizar` hasta que quede justo debajo de la pantalla.
  - **Cartel de arriba**, debajo de la barra de `Chrome`: `«{titulo} · {distancia} m»` y «Piloto automático» cuando `auto`.
  - **Ayuda la primera vez:** «Mantén el dedo: telaraña · Suelta: vuela / Desliza a los lados: gira · Hacia arriba: pirueta».
  - **Tarjeta al estar `parado`:** `role="group"` con `aria-label` «Has llegado: {titulo}», `lugar`, y los botones «Entrar» (`onEntrar(k)`) y «Seguir» (`irA(k + 1)`; no en la 3). Al aparecer después de un `pp:ir`, el foco va a «Entrar».
  - **Crédito** abajo, literal.
  - **Escucha** `pp:ir`, `pp:reiniciar` y `pp:volver`, como en Interfaces.
- [ ] **Step 4:** `Recorrido.tsx`:
  - Quita `Tienda`, `COLGADOR_PLANOS`, el cierre automático por scroll y `ZONAS` de `lib/vuelo` (usa `PARADAS`).
  - Pasa `plegada={abierto !== null}`. Al abrir una parte, `scrollToId(id)`.
  - «Volver a la ciudad» cierra la parte, hace `scrollToId("edificio")` y lanza `pp:ir` con `k + 1`.
  - En `cierre`, el botón es «Otra vuelta por la ciudad» y lanza `pp:reiniciar`.
  - Escucha `pp:ir` y `pp:volver` para cerrar la parte abierta.
- [ ] **Step 5:** `Chrome.tsx`:
  - **`ir(id)`:**
    - `portada` cierra la parte (`pp:volver`) y hace `scrollToId("portada")`;
    - `edificio` lanza `pp:volver` y hace `scrollToId("edificio")`;
    - un id de `PARADAS` lanza `pp:ir` con su índice.
  - **«Atrás»:** dentro de una parte lanza `pp:volver`; en la ciudad va a la portada.
  - **«Saltar al final»:** es `ir("cierre")`.
- [ ] **Step 6:** Run `npx tsc --noEmit && npm test && npm run export && NODE_PATH=/opt/node22/lib/node_modules timeout 900 node scripts/prueba-ciudad.mjs`. Expected: los 11 pasos OK. Si la tarea 6 aún no se ha hecho, el paso 10 puede fallar por restos de la tienda: anótalo y sigue.
- [ ] **Step 7:** Commit: «Ciudad 3D: la ciudad es la sección; a cada parte se llega balanceándose».

### Task 6: Fuera la tienda y la ciudad de vídeo

**Files:**
- Delete: `components/Tienda.tsx`, `components/vuelo3d.ts`, `lib/vuelo.ts`, `lib/vuelo.test.ts`, `scripts/videos.sh`, `public/video/`, `public/img/ciudad/`, `public/img/tienda-sudadera.webp`, `public/img/tienda-gorra.webp`, `public/img/tienda-bolsa.webp`, `public/img/colgador.webp`
- Modify: `content/datos.ts` (quita `TIENDA` y `COLGADOR_PLANOS`; `CREDITOS` sin Mediamodifier ni Brando Makes Branding, y termina con el crédito del mapa), `app/layout.tsx` (descripción y metadatos sin tienda ni vídeo: «…bajas a Nueva York y la cruzas de telaraña en telaraña hasta sus fotos, su doble vida y sus trajes…»), `app/globals.css` (fuera `.tienda*`, `.producto*` y los estilos de la ciudad vieja que nadie use), `CREDITOS.md` (fuera tienda y vídeos; añade el mapa ODbL con `public/ciudad/datos.json` y las fachadas de ambientCG CC0 con sus nombres)

- [ ] **Step 1:** Run `grep -rniE "tienda|colgador|vuelo3d|lib/vuelo|video/|img/ciudad" app components content lib scripts CREDITOS.md`. Expected: aparecen los restos que hay que quitar.
- [ ] **Step 2:** Borra y edita lo de arriba. Para la CSS, comprueba cada clase con `grep -rn "<clase>" components app/*.tsx` antes de quitarla.
- [ ] **Step 3:** Run otra vez el grep del paso 1. Expected: solo quedan `«Tela de una tienda de buceo de Rockaway»` (un traje, no la tienda) y `tiendas a pie de calle` en `components/balanceo/`.
- [ ] **Step 4:** Run `npx tsc --noEmit && npm test && npm run export && du -sh out && NODE_PATH=/opt/node22/lib/node_modules timeout 900 node scripts/prueba-ciudad.mjs`. Expected: sin errores, `out/` por debajo de 20 MB y los 11 pasos OK.
- [ ] **Step 5:** Commit: «Peter Parker: fuera la tienda y la ciudad de vídeo».

### Task 7: Comprobar en el iPhone simulado, publicar y subir

**Files:** ninguno nuevo (capturas en el scratchpad).

- [ ] **Step 1:** Run `npm run export && NODE_PATH=/opt/node22/lib/node_modules timeout 900 node scripts/prueba-ciudad.mjs` y mira las capturas. Expected:
  - la tarjeta no tapa a Spider-Man;
  - el cartel de arriba no pisa la barra;
  - el póster sin 3D se ve bien;
  - las partes abren con su escena del cuarto.
- [ ] **Step 2:** Republica el artefacto `622492a3-4afb-4eb2-8f60-ec6822d11192`:
  - `list_files` y luego `publish_files` con `mode: "replace"` y todos los archivos de `out/` (los de `public/img/privadas/` también, como hasta ahora);
  - `base_version` sale de `get_artifact`.
- [ ] **Step 3:** `git push -u origin claude/happy-curie-bcm8pc` (con reintentos).
