// Todo el texto y la puesta en escena de la web, en un solo sitio.
import type { Move } from "@/lib/swing";

export type Foco = { x: number; y: number; zoom: number };
export type Plano = {
  src: string;
  w: number;
  h: number;
  alt: string;
  desde: Foco;
  hasta: Foco;
  /** Encuadres para pantallas en vertical (móvil). */
  desdeV?: Foco;
  hastaV?: Foco;
  titulo?: string;
  texto?: string;
  hotspot?: { x: number; y: number; label: string; destino: string };
  /** Cómo entra este plano desde el anterior. */
  entrada?: "zoom" | "barrido";
  /** Punto por el que la cámara "atraviesa" al salir. */
  salida?: { x: number; y: number };
};

/** El retrato de la portada (privado, fuera de git) y la silueta que lo sustituye si falta. */
export const RETRATO = {
  src: "img/privadas/hero.webp",
  marcador: "img/hero-marcador.svg",
  w: 1714,
  h: 2576,
  // centro de la cara, ojos y pecho en 0–1, ajustados a mano sobre esta foto
  cara: { cx: 0.432, cy: 0.292, ojoI: { x: 0.368, y: 0.262 }, ojoD: { x: 0.497, y: 0.27 }, pecho: { x: 0.42, y: 0.56 }, cabeza: { x: 0.425, y: 0.25, rx: 0.15, ry: 0.128 } },
};

export const CAPITULOS = [
  { id: "portada", titulo: "Hola" },
  { id: "edificio", titulo: "Mi barrio" },
  { id: "escritorio", titulo: "Mis fotos" },
  { id: "cama", titulo: "Con y sin máscara" },
  { id: "mochila", titulo: "Mis trajes" },
  { id: "colgador", titulo: "Mi tienda" },
  { id: "cierre", titulo: "Hasta mañana" },
] as const;

const VENTANA = { src: "img/cuarto-ventana.webp", w: 2000, h: 3000, alt: "Mi escritorio junto a la ventana, con el flexo encendido al anochecer" };
const CAMA = { src: "img/cuarto-cama.webp", w: 2560, h: 1706, alt: "Mi cama sin hacer, con el portátil encima y la mochila en el suelo" };

export const EDIFICIO: Plano[] = [
  {
    src: "img/fachada.webp", w: 2400, h: 3205,
    alt: "Fachada de ladrillo con escalera de incendios; una ventana con luz naranja",
    desde: { x: 0.5, y: 0.62, zoom: 1 }, hasta: { x: 0.42, y: 0.36, zoom: 1.7 },
    titulo: "Queens, 4.º piso",
    texto: "La ventana con luz es la mía. La escalera de incendios también, más o menos.",
    hotspot: { x: 0.405, y: 0.335, label: "Entrar por mi ventana", destino: "@1" },
    salida: { x: 0.405, y: 0.335 },
  },
  {
    ...VENTANA, entrada: "zoom",
    desde: { x: 0.52, y: 0.4, zoom: 1.35 }, hasta: { x: 0.5, y: 0.32, zoom: 1.05 },
    titulo: "Mi ventana",
    texto: "Desde aquí se ve medio barrio. La otra mitad, desde el tejado.",
    hotspot: { x: 0.47, y: 0.3, label: "Salir por la ventana", destino: "barrio" },
    salida: { x: 0.45, y: 0.3 },
  },
];

export const ESCRITORIO: Plano[] = [
  {
    ...VENTANA,
    desde: { x: 0.5, y: 0.32, zoom: 1.05 }, hasta: { x: 0.45, y: 0.66, zoom: 1.5 },
    titulo: "Mi escritorio",
    texto: "Deberes de química debajo, fotos de esta semana encima. Prioridades.",
    hotspot: { x: 0.42, y: 0.66, label: "Ver mis fotos", destino: "fotos" },
    salida: { x: 0.42, y: 0.66 },
  },
];

export const CAMA_PLANOS: Plano[] = [
  {
    ...CAMA,
    desde: { x: 0.6, y: 0.5, zoom: 1.05 }, hasta: { x: 0.36, y: 0.4, zoom: 1.45 },
    desdeV: { x: 0.55, y: 0.5, zoom: 1 }, hastaV: { x: 0.33, y: 0.38, zoom: 1.2 },
    titulo: "Mi cama, a veces",
    texto: "Aquí me quito una cara y me pongo la otra. Casi siempre a oscuras.",
    hotspot: { x: 0.25, y: 0.33, label: "Ver mis dos vidas", destino: "doble" },
    salida: { x: 0.26, y: 0.3 },
  },
];

export const MOCHILA_PLANOS: Plano[] = [
  {
    ...CAMA,
    desde: { x: 0.36, y: 0.45, zoom: 1.2 }, hasta: { x: 0.08, y: 0.72, zoom: 2.2 },
    titulo: "La mochila",
    texto: "Lo que llevo dentro no cabe en una taquilla del instituto.",
    hotspot: { x: 0.05, y: 0.73, label: "Abrir la mochila", destino: "trajes" },
    salida: { x: 0.05, y: 0.73 },
  },
];

export const COLGADOR_PLANOS: Plano[] = [
  {
    src: "img/colgador.webp", w: 2560, h: 1924, alt: "Una sudadera blanca colgada en una cuerda junto a unos vaqueros",
    desde: { x: 0.5, y: 0.5, zoom: 1.05 }, hasta: { x: 0.6, y: 0.45, zoom: 1.6 },
    titulo: "El colgador",
    texto: "Ned dice que deberíamos vender sudaderas. Ned tiene ideas.",
    hotspot: { x: 0.6, y: 0.42, label: "Ver la tienda", destino: "tienda" },
    salida: { x: 0.6, y: 0.45 },
  },
];

export type Lugar = Plano & { posado: { x: number; y: number }; salto: Move; lineas: string[] };

export const BARRIO: Lugar[] = [
  {
    src: "img/barrio-azoteas.webp", w: 2560, h: 1714, alt: "Depósitos de agua en las azoteas al caer la tarde",
    desde: { x: 0.35, y: 0.45, zoom: 1.15 }, hasta: { x: 0.45, y: 0.4, zoom: 1.05 },
    posado: { x: 0.6, y: 0.395 }, salto: "pendulo",
    lineas: ["Conozco", "cada azotea", "de Queens"],
  },
  {
    src: "img/barrio-tren7.webp", w: 2560, h: 1440, alt: "El tren 7 llegando a la estación con el cielo rojo detrás", entrada: "barrido",
    desde: { x: 0.4, y: 0.55, zoom: 1.2 }, hasta: { x: 0.55, y: 0.5, zoom: 1.05 },
    posado: { x: 0.72, y: 0.615 }, salto: "voltereta",
    lineas: ["El 7 pasa", "a las 2:14.", "Yo, antes."],
  },
  {
    src: "img/barrio-midtown.webp", w: 2560, h: 1922, alt: "Midtown en la hora azul, con el Empire State iluminado", entrada: "barrido",
    desde: { x: 0.45, y: 0.5, zoom: 1.15 }, hasta: { x: 0.6, y: 0.55, zoom: 1.05 },
    posado: { x: 0.86, y: 0.705 }, salto: "tiron",
    lineas: ["Abierto", "de madrugada"],
  },
  {
    src: "img/barrio-puente.webp", w: 2560, h: 1707, alt: "El puente de Queensboro de noche, con estelas de luz de los coches", entrada: "barrido",
    desde: { x: 0.4, y: 0.5, zoom: 1.2 }, hasta: { x: 0.55, y: 0.45, zoom: 1.05 },
    posado: { x: 0.63, y: 0.3 }, salto: "picado",
    lineas: ["Nueva York", "no duerme.", "Yo tampoco."],
  },
  {
    src: "img/fachada.webp", w: 2400, h: 3205, alt: "Mi edificio de noche, con la ventana encendida", entrada: "barrido",
    desde: { x: 0.5, y: 0.5, zoom: 1.2 }, hasta: { x: 0.48, y: 0.4, zoom: 1.55 },
    posado: { x: 0.56, y: 0.435 }, salto: "pendulo",
    lineas: ["Volver", "antes que", "la tía May"],
    salida: { x: 0.405, y: 0.335 },
  },
];

export type Foto = { src: string; w: number; h: number; alt: string; pie: string };

export const FOTOS: Foto[] = [
  { src: "img/foto-pizza.webp", w: 1400, h: 2100, alt: "Una pizzería con el letrero encendido de noche", pie: "Cena de campeones. Dos porciones, 3 dólares, cero arrepentimiento." },
  { src: "img/foto-vagon.webp", w: 1400, h: 933, alt: "Vagón de metro vacío con asientos naranjas", pie: "El último metro es mío. Bueno, y de un señor dormido." },
  { src: "img/foto-deposito.webp", w: 1000, h: 1404, alt: "Un depósito de agua en la niebla, foto de carrete", pie: "Carrete caducado. Sale verde. Me encanta." },
  { src: "img/foto-anden.webp", w: 1400, h: 933, alt: "Un vagón de metro con las puertas abiertas en blanco y negro", pie: "Puertas abiertas, 4 segundos. Suficiente." },
  { src: "img/foto-acera.webp", w: 1400, h: 827, alt: "Gente andando de noche entre rascacielos de cristal", pie: "Manhattan se refleja a sí misma. Un poco creída." },
];

/** El mismo retrato dos veces: de día tal cual, de noche con el traje pintado encima. */
export const DOBLE = {
  sin: { alt: "Peter Parker sin máscara", hora: "Martes, 16:10", que: "Examen de química. Me sé la mitad." },
  con: { alt: "El mismo retrato con la máscara y el traje rojo y azul puestos", hora: "Martes, 23:40", que: "Tres robos, un gato en un árbol y un chiste malo." },
};

export type Variante = "casero" | "neopreno" | "nocturno" | "visor" | "invierno" | "ahora";
export const TRAJES: { v: Variante; nombre: string; ano: string; linea: string }[] = [
  { v: "casero", nombre: "El casero", ano: "2016", linea: "Una sudadera, unas gafas de natación y muchas ganas. Funcionó. Más o menos." },
  { v: "neopreno", nombre: "El de neopreno", ano: "2017", linea: "Tela de una tienda de buceo de Rockaway. Picaba muchísimo." },
  { v: "nocturno", nombre: "El nocturno", ano: "2018", linea: "Todo marino, sin una costura roja. Nadie me vio. Ni yo, en las fotos." },
  { v: "visor", nombre: "El del visor", ano: "2019", linea: "Le puse el cristal de una cámara vieja. Leo los carteles del metro desde la azotea." },
  { v: "invierno", nombre: "El de invierno", ano: "2020", linea: "Forro polar por dentro y bufanda roja. Enero en Queens no perdona." },
  { v: "ahora", nombre: "El de ahora", ano: "2021", linea: "Cosido a mano de madrugada, rombo a rombo. Es el que me queda." },
];

export const TIENDA = [
  { id: "sudadera", nombre: "Sudadera «Vecino amable»", precio: "48 €", foto: "img/tienda-sudadera.webp", alt: "Sudadera blanca con capucha", tallas: ["S", "M", "L", "XL"], texto: "La que llevo debajo cuando hace frío arriba. Algodón grueso, bolsillo canguro para la cámara.", grafico: { x: 0.5, y: 0.36, w: 0.22 } },
  { id: "gorra", nombre: "Gorra «2:14»", precio: "24 €", foto: "img/tienda-gorra.webp", alt: "Gorra blanca de rejilla", tallas: ["Única"], texto: "Para cuando no puedes llevar máscara pero tampoco quieres que te reconozcan.", grafico: { x: 0.43, y: 0.42, w: 0.2 } },
  { id: "bolsa", nombre: "Bolsa «Fotos Parker»", precio: "18 €", foto: "img/tienda-bolsa.webp", alt: "Bolsa de tela de algodón crudo", tallas: ["Única"], texto: "Caben una cámara, dos carretes y un traje doblado. Lo he comprobado.", grafico: { x: 0.5, y: 0.6, w: 0.32 } },
];

export const CREDITOS =
  "Fotos de escenarios: Jason Leung, Annie Spratt, Krišjānis Kazaks, Mediamodifier, Brando Makes Branding, Clay LeConey, Harry Gillen, Bobby Stef, Colin Avery, Jason Zeis, Jose Figueroa, Chris Linnett, Arthur Hutterer y Brooke Balentine en Unsplash.";
export const AVISO =
  "Ejercicio de diseño sin fines comerciales. Peter Parker y Spider-Man pertenecen a sus titulares; esta web no está afiliada ni respaldada por ellos. El traje, la figura y las máscaras son un diseño original.";
