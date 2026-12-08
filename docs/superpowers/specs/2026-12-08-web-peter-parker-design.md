# La web de Peter Parker — diseño

Fecha: 2026-12-08 · Estado: **aprobado con cambios** (ver §0)

## 0. Cambios tras la revisión del usuario

- **Fotos reales, también las del actor y de la película.** El usuario decide usarlas: es un proyecto personal que no piensa publicar. Como el repo es público, esas imágenes van en `public/img/privadas/` (ignorada por git) y no se suben.
- **Traje fiel a las películas** en el pincel de la portada, en la figura que se balancea y en las máscaras de "Mis trajes".
- **Escenarios con fotos reales libres (licencia Unsplash)** en vez de imágenes generadas: no se gastan créditos de higgsfield.
- **El cuarto se monta como secuencia de planos** (como las salas de Ardmere): cada parada es su propia foto, y entre ellas hay movimiento de cámara con barrido y desenfoque.
- **Entrega:** página privada de Claude (solo la ve el usuario) en vez de Vercel. Publicar queda para más adelante, si lo pide.

## 1. Intención

La web que tendría el propio Peter Parker: su vida digital (su barrio, sus fotos, su doble vida, sus trajes, su tienda). No es una web *sobre* Spider-Man. Es una pieza de portafolio para conseguir clientes de diseño web, así que lo que se juzga es la sensación: transiciones, ritmo, detalle, que nada parezca plantilla. Listón: web premiada de Awwwards, que alguien la quiera grabar. **Menos secciones perfectas mejor que muchas correctas.**

La idea propia: **la web se ve como una película de una sola toma.** El scroll es la línea de tiempo. Se puede recorrer de principio a fin sin tocar nada, o saltar con los puntos interactivos.

### Referencias (vistas en sus TikTok)

- **@peperiveraa** — la misma idea: retrato con la máscara pintada a pincel, tipografía cinética "ABIERTA DE MADRUGADA…" con bandas rojas, galería flotante, rejilla de máscaras, firma final.
- **@webloved (Ardmere)** — la mecánica de cámara que adoptamos:
  1. Palabra gigante metida entre dos capas de la foto.
  2. Punto interactivo → `transform-origin` en ese punto exacto → zoom ×6 en 1,2 s → fundido de 400 ms al interior ("como si cruzaras la puerta").
  3. Dentro, el scroll mueve la cámara de sala en sala: **70 % del tramo viaja, 30 % se queda quieta**.
  4. El título solo aparece en la pausa: nadie lee mientras la cámara se mueve.
  5. Línea de progreso fina abajo y botón de volver siempre visible: nunca atrapar al visitante.

## 2. Objetivos, no objetivos, anti-objetivos

**Objetivos**
- Película de una toma: portada → su edificio → su cuarto → su barrio en Nueva York → capítulos en su cuarto → cierre.
- Portada con pincel a 60 fps.
- Spider-Man balanceándose por Nueva York con un movimiento distinto en cada salto.
- Lighthouse ≥ 90 en rendimiento y accesibilidad, CLS < 0,1, fluido en un móvil normal.
- Cada efecto tiene versión táctil propia y versión con `prefers-reduced-motion`.

**No objetivos**
- Pagos, formularios, cuentas, CMS.
- Más idiomas (solo español).
- Música o sonido (la banda sonora de las películas tiene copyright; se puede añadir después con música libre).
- 3D en tiempo real (Three.js).

**Anti-objetivos (fracaso aunque funcione)**
- Que parezca plantilla o "hecha por IA": degradados morados, tarjetas genéricas, iconos de stock, textos de relleno.
- Fotos del actor, fotogramas, logos o el emblema oficial.
- Que el visitante se quede atrapado: el scroll nativo siempre funciona y siempre hay salida.
- Una carga que bloquee más de 2 s, o saltos de diseño.

## 3. Restricciones

- **Técnica (del brief):** Next.js (App Router) + TypeScript + Tailwind, GSAP + ScrollTrigger, Lenis. Canvas 2D para el pincel, la figura y las telarañas. CSS 3D para la galería y los trajes. Fuentes de Google Fonts o libres.
- **Imágenes de escenario:** generadas con higgsfield-ai. Antes de generar: lista de planos + créditos que gastará, y esperar el OK.
- **Retrato de portada:** foto del usuario o de un modelo con permiso, que aporta el usuario. Hasta que llegue, marcador con las mismas proporciones.
  - Requisitos: de frente, de hombros para arriba, los dos ojos visibles, luz suave, fondo liso, ≥ 2400 px de alto.
- **Límites legales:**
  - Nada de fotos de actores, imágenes oficiales ni logos. La araña del intro y la figura se dibujan desde cero.
  - El pie dice: "Ejercicio de diseño sin fines comerciales. Peter Parker y Spider-Man pertenecen a sus titulares; esta web no está afiliada ni respaldada por ellos."
  - La tienda es decorativa y lo dice.
  - No se inventan datos reales (premios, clientes, cifras).
- **Repositorio público:** el proyecto vive en `webs/peter-parker/` dentro de `mis-skills`. Todo lo que se sube es público, retrato incluido, igual que la web publicada.

## 4. Enfoques considerados

| | Enfoque | Gana | Pierde |
|---|---|---|---|
| **A (elegido)** | **2.5D de cine:** imágenes fijas de alta resolución + cámara virtual con transforms de GSAP + canvas para pincel, figura y telarañas | Aspecto fotográfico, ligero, control total del ritmo y del 70/30 | La cámara no gira alrededor de las cosas; los cortes y fundidos esconden los saltos entre imágenes |
| B | 3D en tiempo real (Three.js / R3F) | Cámara libre de verdad | Queda estilizado, no fotográfico; pesa más en móvil; hay que modelar cuarto y ciudad |
| C | Vídeo o secuencias de fotogramas controladas por scroll | Lo más "peli" | Decenas de MB, muchos créditos, poco control; generar a Spider-Man con IA choca con el copyright |

Elegido A porque encaja con lo que escogió el usuario (imágenes de higgsfield + figura dibujada en código) y con el "elige lo más ligero que dé el efecto" del brief.

## 5. La película, escena a escena

Siempre en pantalla: la línea de progreso fina abajo; arriba a la izquierda la marca "P·P" y el capítulo actual ("04 / 08 — Mis fotos"); arriba a la derecha "Índice", que abre la lista de capítulos y salta a cada uno. También hay un enlace "Saltar la película" para teclado y lectores de pantalla, que lleva a un índice plano.

### 0 · Intro (≤ 2 s)
- Pantalla roja a sangre. Una araña dibujada por nosotros se traza en una línea y se abre con una máscara circular desde el símbolo.
- A los 1,6 s se va aunque falten imágenes: la portada ya tiene su marcador difuminado.
- Solo la primera vez por sesión (`sessionStorage`).

### 1 · Portada pintada (la pieza estrella)
- Fondo blanco papel. "PETER" gigante **detrás** del retrato recortado (el truco de Ardmere: la palabra entre fondo y figura).
- **Pincel:** el cursor pinta la otra identidad encima del retrato.
  - Trazos irregulares tipo cerda: varios sellos con variación aleatoria, con el grosor según la velocidad.
  - Se borra sola en unos 2 s.
- **La otra identidad se dibuja en canvas:** tela roja con textura, líneas de telaraña negras que salen del centro de la cara y lentes blancas sobre los ojos.
  - Se recorta a la silueta del retrato (su canal alfa), así que nunca mancha el fondo.
  - La posición de la cara y de los ojos va en un archivo de configuración y se ajusta a mano con la foto final.
- **Rendimiento:** máscara del pincel en un canvas oculto a media resolución, densidad de píxeles limitada a 2, un solo `requestAnimationFrame`, y se para cuando la portada no se ve.
- **Móvil:** el dedo pinta mientras haces scroll (escucha pasiva, no bloquea el scroll). Al cargar, un trazo automático enseña el gesto.
- **Movimiento reducido:** retrato con media máscara fija; tocar o hacer clic alterna con y sin.
- Texto: una línea en primera persona ("Fotógrafo por libre. Vecino de Queens. Llego tarde a casi todo.") + la pista "Pasa el ratón" / "Desliza".

### 2 · Su edificio
- Al bajar, el retrato se aleja y corta a la fachada de su edificio de ladrillo en Queens al anochecer: escalera de incendios, una ventana encendida que palpita (punto interactivo) y la calle mojada.
- Seguir bajando o hacer clic en la ventana: zoom ×6 hacia ella en 1,2 s + fundido de 400 ms → el cuarto.

### 3 · El cuarto (el centro de todo)
- **Imagen:** un plano general del cuarto y un primer plano por objeto.
- **Recorrido:** la cámara viaja por el plano general (paneo + zoom ≤ 1,8, 70 % viaje / 30 % pausa). En cada pausa hay fundido al primer plano del objeto, para que se vea nítido, y aparece su título.
- **Entrar en un capítulo:** seguir bajando hace el zoom de Ardmere hacia el objeto y funde al capítulo. Al terminar el capítulo se funde de vuelta al cuarto y la cámara sigue hacia el siguiente objeto.
- **Atajos:** los objetos son botones; un clic salta al inicio de su capítulo. Dentro de cada capítulo, "Volver al cuarto" está siempre visible (y Esc).

| Parada | Objeto | Capítulo |
|---|---|---|
| 1 | Ventana | **Mi barrio** (Nueva York) |
| 2 | Escritorio con cámara y fotos | **Mis fotos** |
| 3 | Espejo | **Con / sin máscara** |
| 4 | Armario entreabierto | **Mis trajes** |
| 5 | Mochila en la silla | **Mi tienda** |
| — | Flexo (luz apagada) | **Cierre** |

### 4 · Mi barrio — Nueva York con Spider-Man
- La cámara sale por la ventana. Tramo de 4 lugares; el scroll es el viaje lateral:
  1. Su calle de Queens
  2. Las vías elevadas del tren 7
  3. El puente de Queensboro
  4. Azoteas de Midtown con depósitos de agua
- **Spider-Man (figura dibujada en código):**
  - Esqueleto 2D de 10 piezas con poses por ángulos.
  - Traje rojo/azul con líneas de telaraña finas.
  - Telaraña como curva desde la mano hasta un punto de anclaje en un edificio: se tensa en el péndulo y se destensa al soltar.
- **Un movimiento distinto en cada salto:**
  1. Péndulo clásico
  2. Doble balanceo + voltereta al soltar
  3. Tirón recto de telaraña hacia una cornisa
  4. Caída en picado y recogida en el último momento
- **Todo atado al scroll:** la pose es una función del progreso, no una simulación. Si subes, va hacia atrás, sin saltos.
- **Cámara:** dentro de cada lugar, paneo + zoom suave. Entre lugares, barrido lateral rápido con desenfoque de movimiento mientras él cruza la pantalla, que esconde el corte entre imágenes.
- **Tipografía cinética:** gigante, por bloques en cada pausa, con bandas rojas y azules que barren la pantalla. Ejemplos de tono: "CONOZCO / CADA AZOTEA / DE QUEENS", "EL 7 PASA / A LAS 2:14", "ABIERTO / DE MADRUGADA".
- **Teclado y gestos:** las flechas ← / → y el arrastre lateral saltan a la parada vecina.
- **Vuelta:** al final vuelve a su fachada (se reutiliza la imagen de la escena 2), se mete de cabeza por la ventana y la cámara le sigue al cuarto → parada 2.

### 5 · Mis fotos — galería flotante 3D
- Unas 8 fotos desordenadas a distintas profundidades en CSS 3D (`perspective` + `translateZ`). El scroll hace avanzar la cámara entre ellas (parallax real); el ratón la inclina un poco.
- Cada foto tiene un pie en primera persona que aparece cuando está cerca.
- Las fotos son "suyas": fotografía callejera de un chaval de Queens (azotea al atardecer, el 7 de noche, el gato de la tienda de la esquina, la cocina de su tía, lluvia en la ventana, el laboratorio del instituto…).
- **Móvil:** misma idea con menos fotos y menos profundidad.

### 6 · Con / sin máscara
- Pantalla partida con divisor arrastrable (ratón, dedo y flechas del teclado; accesible como un control deslizante).
- **Izquierda, "sin":** la misma azotea de día (mochila, cámara, deberes).
- **Derecha, "con":** la misma azotea de noche con lluvia y la figura agachada en la cornisa.
- Dos líneas enfrentadas, por ejemplo "Martes 16:10 — examen de química" frente a "Martes 23:40 — tres robos y un gato en un árbol".

### 7 · Mis trajes
- Rejilla de 6 máscaras **dibujadas en SVG por nosotros** (no imágenes oficiales). Cada una lleva nombre inventado, año y una línea de historia.
  - Por ejemplo: "La casera (sudadera y gafas de natación)", "Rojo y azul, primera versión", "La de sigilo", "La de invierno", "La prestada", "La de ahora".
- **Ratón:** al pasar por encima, gira en 3D siguiendo el cursor y le pasa un brillo.
- **Móvil:** tocar le da la vuelta y enseña la historia.

### 8 · Mi tienda
- 3 productos: sudadera, gorra y bolsa de tela.
- Foto de producto generada con la prenda lisa y nuestro gráfico original superpuesto en código.
- Ficha con nombre, precio inventado, tallas seleccionables y descripción en su voz.
- "Añadir a la mochila" muestra el aviso "Es de exposición: aquí no se vende nada". No hay carrito ni pago.

### 9 · Cierre
- El cuarto de noche, con solo el flexo encendido.
- Su firma se escribe a mano: un trazo SVG de una sola línea animado con `stroke-dashoffset`.
- Frase final (por ejemplo, "Si ves algo rojo pasar por tu ventana, saluda.") y el pie con el aviso legal y los créditos (retrato: modelo; escenarios: imágenes generadas con IA).

## 6. Imágenes

| Archivo (`public/img/…`) | Qué es | Tamaño |
|---|---|---|
| `hero-sin-mascara.png` | **Retrato del usuario/modelo, sin fondo** | ≥ 1600×2400, transparente |
| `fachada-anochecer.jpg` | Edificio de ladrillo de Queens, ventana encendida, calle mojada | 3840×2160 |
| `cuarto-general.jpg` | Cuarto de un chaval de Queens, de noche | 3840×2160 |
| `cuarto-ventana / -escritorio / -espejo / -armario / -mochila.jpg` | Primeros planos de cada objeto | 2560×1440 ×5 |
| `cuarto-noche.jpg` | Cuarto con solo el flexo | 3840×2160 |
| `barrio-calle / -tren7 / -puente / -azoteas.jpg` | Los 4 lugares de Nueva York al anochecer | 3840×2160 ×4 |
| `foto-01…08.jpg` | Sus fotos (formatos variados) | ~1600 px lado largo ×8 |
| `doble-dia.jpg`, `doble-noche.jpg` | Misma azotea de día y de noche | 2560×1440 ×2 |
| `tienda-sudadera / -gorra / -bolsa.jpg` | Prendas lisas en estudio | 1600×2000 ×3 |

Son 26 imágenes generadas + 1 retrato. Se sirven en AVIF/WebP con `next/image`. Cada escena define su encuadre en móvil (punto de foco y coordenadas de cámara en vertical). Si quitar el fondo del retrato no se puede hacer en local, se pide el PNG ya recortado.

## 7. Calidad

- **Rendimiento:**
  - La imagen de la escena siguiente se precarga; las demás se cargan bajo demanda.
  - Los canvas se pausan cuando no se ven.
  - Solo se animan `transform` y `opacity`.
  - La primera carga se mantiene ligera (intro + portada).
  - Objetivo: CLS < 0,1 y Lighthouse ≥ 90.
- **Accesibilidad:**
  - Todo el texto es texto real.
  - Los puntos interactivos son botones con nombre.
  - El divisor es un control deslizante con ARIA.
  - Foco visible, buen contraste, "Saltar la película".
  - Con `prefers-reduced-motion`: fundidos en vez de viajes, cortes en vez de balanceos.
- **Comprobación:**
  - Navegador real a 1440 px y 390 px.
  - Una pequeña prueba de la lógica pura: pose del balanceo según el progreso y paso de scroll a parada.
  - `verification-before-completion` antes de darla por terminada.

## 8. Decidido y dejado al constructor

**Decidido aquí (llamadas mías que el usuario puede corregir):**
- Película lineal con atajos, no un mapa de clics. El recorrido del cuarto es la columna vertebral.
- Los 4 lugares de Nueva York y los 4 movimientos.
- La fachada como entrada al cuarto y como vuelta del barrio.
- Máscaras dibujadas en SVG en vez de imágenes.
- Sin sonido.
- Tono nocturno y adolescente con humor, textos en español en primera persona.
- Rojo intenso + azul marino + blanco papel.

**Para el constructor:**
- Tipografías concretas y códigos de color exactos, siguiendo design-taste-frontend.
- Curvas y duraciones, con emil-ui-skills / motion-design.
- Los textos definitivos.
- Las poses exactas de la figura.
- La estructura interna de carpetas.

## 9. Riesgos

- **Coherencia de las imágenes generadas** entre el plano general y los primeros planos. Mitigación: los fundidos en la pausa y el movimiento lo disimulan; si una imagen chirría, se regenera solo esa.
- **Scroll largo con efectos ligados al scroll en Safari de iOS.** Mitigación: Lenis solo en escritorio y scroll nativo en táctil.
- **Encaje de la máscara pintada con el retrato:** depende de la foto final; se ajusta en el archivo de configuración.
