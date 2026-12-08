// La escena de la ciudad como una película: cinco planos reales (fotogramas) que avanzan con el scroll,
// fundidos entre sí sin negro, y el muñeco 3D balanceándose delante. Todo son funciones puras de p (0–1).
// El muñeco vive en el espacio de la cámara: x a la derecha, y arriba, z hacia el espectador (mira a -z).
import { easeInOutCubic, easeInOutSine, smooth } from "./timeline.ts";

export type V3 = [number, number, number];

/**
 * Posturas del muñeco, en radianes. 0 = hacia abajo, +π/2 = hacia delante, π = hacia arriba. Hombros y
 * caderas van respecto al tronco; codos (positivo = dobla hacia delante) y rodillas (negativo = hacia
 * atrás), respecto a su hueso. `lean` inclina el tronco hacia delante; `head`, la cabeza.
 */
export type Joint = "lean" | "head" | "shL" | "elL" | "shR" | "elR" | "hipL" | "knL" | "hipR" | "knR";
export type Pose = Record<Joint, number>;
const pose = (lean: number, head: number, shL: number, elL: number, shR: number, elR: number, hipL: number, knL: number, hipR: number, knR: number): Pose =>
  ({ lean, head, shL, elL, shR, elR, hipL, knL, hipR, knR });
export const POSES = {
  colgado: pose(0.05, 0.15, 0.6, 0.9, 3.05, 0.05, 0.7, -1.3, 0.25, -0.5), // de la mano derecha, piernas recogidas
  patada: pose(-0.1, 0.2, 0.3, 0.7, 2.95, 0.1, 1.3, -0.5, 0.9, -1.2), // fondo del péndulo: piernas lanzadas
  bola: pose(0.3, 0.5, 1.1, 1.6, 1.0, 1.7, 2.2, -2.5, 2.1, -2.4), // voltereta
  agachado: pose(0.75, -0.55, 0.35, 0.2, -0.2, 0.9, 2.0, -2.4, 1.7, -2.3), // en cuclillas, una mano en el suelo
  tiron: pose(0.25, 0.1, 2.6, 0.1, 0.5, 1.2, -0.3, -0.8, 0.25, -1.3), // un brazo hacia delante, piernas atrás
  picado: pose(0, -0.4, 3.0, 0, 3.0, 0, 0, -0.1, 0.05, -0.15), // de cabeza: brazos por delante, piernas juntas
} satisfies Record<string, Pose>;
export const mixPose = (a: Pose, b: Pose, t: number): Pose =>
  Object.fromEntries((Object.keys(a) as Joint[]).map((k) => [k, a[k] + (b[k] - a[k]) * t])) as Pose;

const sum = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const res = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const por = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const pto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const largo = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => por(a, 1 / (largo(a) || 1));
const mezcla = (a: V3, b: V3, t: number): V3 => sum(a, por(res(b, a), t));
export const dist = (a: V3, b: V3) => largo(res(a, b));

// ---------- los planos ----------

/** Luz del plano para el muñeco: cielo y suelo (hemisférica), la luz principal y desde dónde viene, y el relleno. */
export type Luz = { cielo: V3; suelo: V3; clave: V3; desde: V3; relleno: V3 };
/**
 * Un plano real: su carpeta, cuántos fotogramas tiene, dónde acaba en el scroll, hacia dónde queda el
 * cielo en el espacio de la cámara (el de las calles se filma mirando al suelo) y su corrección de color.
 * `empuje`: cuánto se acerca la cámara durante el plano (los planos fijos, para que no se paren).
 */
export type Plano = { id: string; n: number; hasta: number; arriba: V3; luz: Luz; exp: number; sat: number; empuje: number };

export const PLANOS: Plano[] = [
  { // Midtown a la hora azul: el dron baja entre las torres
    id: "midtown", n: 96, hasta: 0.27, arriba: [0, 1, 0], exp: 1.05, sat: 1, empuje: 0.04,
    luz: { cielo: [0.32, 0.4, 0.66], suelo: [0.22, 0.13, 0.07], clave: [1.6, 0.85, 0.75], desde: [-0.3, 0.35, -1], relleno: [0.35, 0.4, 0.6] },
  },
  { // las calles desde arriba, de noche: el cielo queda a la espalda de la cámara
    id: "calles", n: 84, hasta: 0.47, arriba: [0, 0, 1], exp: 1.12, sat: 1, empuje: 0.03,
    luz: { cielo: [0.14, 0.15, 0.22], suelo: [0.6, 0.38, 0.17], clave: [1.5, 0.9, 0.45], desde: [0.2, -0.3, -1], relleno: [0.35, 0.33, 0.4] },
  },
  { // el puente de Brooklyn de noche, hacia los rascacielos
    id: "puente", n: 96, hasta: 0.69, arriba: [0, 1, 0], exp: 0.92, sat: 0.86, empuje: 0.03,
    luz: { cielo: [0.42, 0.24, 0.5], suelo: [0.6, 0.3, 0.14], clave: [1.3, 1.2, 1.55], desde: [0.3, 0.3, -1], relleno: [0.4, 0.3, 0.45] },
  },
  { // su barrio al atardecer, a contraluz
    id: "barrio", n: 40, hasta: 0.85, arriba: [0, 1, 0], exp: 0.95, sat: 0.95, empuje: 0.1,
    luz: { cielo: [0.55, 0.36, 0.42], suelo: [0.05, 0.04, 0.05], clave: [2.2, 1.15, 0.7], desde: [0.15, 0.25, -1], relleno: [0.22, 0.18, 0.22] },
  },
  { // su cuarto, mirando a la ventana: entra por ella
    id: "ventana", n: 12, hasta: 1, arriba: [0, 1, 0], exp: 1, sat: 0.9, empuje: 0.12,
    luz: { cielo: [0.22, 0.22, 0.26], suelo: [0.09, 0.07, 0.05], clave: [1.8, 1.7, 1.85], desde: [0, 0.15, -1], relleno: [0.3, 0.2, 0.12] },
  },
];
/** Lo que dura cada fundido entre planos, en scroll. */
export const CRUCE = 0.016;
const desde = (i: number) => (i ? PLANOS[i - 1].hasta : 0);

export type Toma = { plano: number; f: number; zoom: number };
export type Montaje = { a: Toma; b: Toma | null; mezcla: number; borroso: number; luz: Luz; exp: number; sat: number };

/** El plano (y el fotograma) de un punto, alargado medio fundido por cada lado para que no se pare al cruzar. */
function toma(i: number, p: number, extra = 1): Toma {
  const { n, hasta, empuje } = PLANOS[i];
  const a = desde(i) - (i ? CRUCE / 2 : 0), b = hasta + (i < PLANOS.length - 1 ? CRUCE / 2 : 0);
  const u = Math.min(1, Math.max(0, (p - a) / (b - a)));
  return { plano: i, f: u * (n - 1), zoom: (1 + empuje * easeInOutSine(u)) * extra };
}
const mezclaLuz = (a: Luz, b: Luz, t: number): Luz => ({
  cielo: mezcla(a.cielo, b.cielo, t), suelo: mezcla(a.suelo, b.suelo, t), clave: mezcla(a.clave, b.clave, t),
  desde: unit(mezcla(a.desde, b.desde, t)), relleno: mezcla(a.relleno, b.relleno, t),
});

/** Qué se ve de fondo en `p`: un plano, o dos fundiéndose mientras la cámara empuja hacia delante. */
export function montaje(p: number): Montaje {
  const q = Math.min(Math.max(p, 0), 1);
  let i = 0;
  while (i < PLANOS.length - 1 && q >= PLANOS[i].hasta) i++;
  // ¿cerca de una juntura? (la de antes o la de después)
  for (const j of [i - 1, i]) {
    if (j < 0 || j >= PLANOS.length - 1) continue;
    const t = (q - (PLANOS[j].hasta - CRUCE / 2)) / CRUCE;
    if (t <= 0 || t >= 1) continue;
    const m = smooth(t);
    const A = PLANOS[j], B = PLANOS[j + 1];
    return {
      a: toma(j, q, 1 + 0.22 * m), // el que se va, empuja hacia delante
      b: toma(j + 1, q, 1 + 0.16 * (1 - m)), // y el que llega, acaba de empujar
      mezcla: m,
      borroso: Math.sin(Math.PI * t),
      luz: mezclaLuz(A.luz, B.luz, m),
      exp: A.exp + (B.exp - A.exp) * m,
      sat: A.sat + (B.sat - A.sat) * m,
    };
  }
  const P = PLANOS[i];
  return { a: toma(i, q), b: null, mezcla: 0, borroso: 0, luz: P.luz, exp: P.exp, sat: P.sat };
}

// ---------- el muñeco ----------

type Quieto = { tipo: "quieto"; a: V3; mira: V3 };
/** `picado`: se tira de cabeza hasta ese ángulo (rad). `giro`: vueltas de campana. */
type Salto = { tipo: "salto"; a: V3; b: V3; alto: number; giro?: number; picado?: number; aterriza?: boolean };
type Pendulo = { tipo: "pendulo"; a: V3; b: V3; k: V3; lado: 1 | -1 };
/** Cada movimiento empieza en `de` (scroll) y acaba donde empieza el siguiente; `arriba`, si no, el de su plano. */
export type Movimiento = (Quieto | Salto | Pendulo) & { de: number; arriba?: V3 };
/** `pos` es la cadera; agachado queda CADERA por encima del suelo. */
export type Estado = { pos: V3; arriba: V3; frente: V3; giro: number; pose: Pose; ancla: V3 | null; hilo: number; lado: 1 | -1 };

export const CADERA = 0.4;
const Y: V3 = [0, 1, 0];
const Z: V3 = [0, 0, 1];
// al cruzar de un plano a otro pasa rozando el objetivo, de izquierda a derecha: tapa la juntura
const ANTES_LENTE: V3 = [-2.4, 0.4, -3.4];
const TRAS_LENTE: V3 = [2.4, 0.6, -0.6];
const roza = (de: number): Movimiento => ({ tipo: "pendulo", de, a: ANTES_LENTE, b: TRAS_LENTE, k: [0, 6, -2.5], lado: 1, arriba: Y });
const MEDIO_ROCE = 0.016; // medio roce, en scroll: la juntura cae en su punto más bajo
/** Donde aterriza en su cuarto, en cuclillas mirando a la cámara. */
export const SUELO_CUARTO = -1.1;
export const EN_CASA: V3 = [0, SUELO_CUARTO + CADERA, -3.2];

const [J1, J2, J3, J4] = PLANOS.slice(0, 4).map((p) => p.hasta);
export const MOVIMIENTOS: Movimiento[] = [
  // Midtown: la ciudad sola; él cae desde encima de la cámara y se engancha muy arriba
  { tipo: "quieto", de: 0, a: [-2, 3.5, 2], mira: [1, 0, -1] },
  { tipo: "salto", de: 0.06, a: [-2, 3.5, 2], b: [2.2, -0.3, -10], alto: 1 },
  { tipo: "pendulo", de: 0.105, a: [2.2, -0.3, -10], b: [1.6, 0.8, -18], k: [2.5, 22, -17], lado: -1 },
  { tipo: "salto", de: 0.15, a: [1.6, 0.8, -18], b: [3.4, 0.4, -24], alto: 2.2, giro: 1 },
  { tipo: "pendulo", de: 0.185, a: [3.4, 0.4, -24], b: ANTES_LENTE, k: [1.5, 30, -12], lado: 1 },
  roza(J1 - MEDIO_ROCE),
  // las calles desde arriba: se tira de cabeza hacia el asfalto, se engancha a una cornisa y sube
  { tipo: "salto", de: J1 + MEDIO_ROCE, a: TRAS_LENTE, b: [0.6, -0.8, -16], alto: 0.5, picado: 1.4 },
  { tipo: "pendulo", de: 0.33, a: [0.6, -0.8, -16], b: [4.4, 1.2, -15], k: [0.5, 2, -8], lado: -1 },
  { tipo: "salto", de: 0.385, a: [4.4, 1.2, -15], b: ANTES_LENTE, alto: 1.5, giro: 1 },
  roza(J2 - MEDIO_ROCE),
  // el puente: de cable en cable hacia los rascacielos
  { tipo: "salto", de: J2 + MEDIO_ROCE, a: TRAS_LENTE, b: [1.2, 0.2, -10], alto: 1.2 },
  { tipo: "pendulo", de: 0.52, a: [1.2, 0.2, -10], b: [2.8, 0.2, -13], k: [2.2, 22, -12], lado: 1 },
  { tipo: "salto", de: 0.56, a: [2.8, 0.2, -13], b: [1.8, 0.5, -17], alto: 1.8, giro: 1 },
  { tipo: "pendulo", de: 0.595, a: [1.8, 0.5, -17], b: ANTES_LENTE, k: [0, 28, -11], lado: -1 },
  roza(J3 - MEDIO_ROCE),
  // su barrio: calle abajo, a contraluz, y salta hacia arriba, hacia casa
  { tipo: "salto", de: J3 + MEDIO_ROCE, a: TRAS_LENTE, b: [1.6, 0.4, -12], alto: 1 },
  { tipo: "pendulo", de: 0.74, a: [1.6, 0.4, -12], b: [3.2, 0.6, -19], k: [-1, 20, -20], lado: -1 },
  { tipo: "salto", de: 0.775, a: [3.2, 0.6, -19], b: [0.4, 13.5, -34], alto: 2, giro: 1 },
  // su cuarto: aparece en el cielo de la ventana, la cruza y aterriza dentro
  { tipo: "quieto", de: J4, a: [0.4, 13.5, -34], mira: [0, 0, 1] },
  { tipo: "salto", de: 0.87, a: [0.4, 13.5, -34], b: EN_CASA, alto: 1, aterriza: true },
  { tipo: "quieto", de: 0.955, a: EN_CASA, mira: [0, 0, 1] },
];

const fin = (i: number) => (i < MOVIMIENTOS.length - 1 ? MOVIMIENTOS[i + 1].de : 1);
const espejo = (p: Pose): Pose => ({ ...p, shL: p.shR, elL: p.elR, shR: p.shL, elR: p.elL, hipL: p.hipR, knL: p.knR, hipR: p.hipL, knR: p.knL });
/** El cielo en el espacio de la cámara para un punto del scroll. */
const cieloEn = (p: number) => {
  let i = 0;
  while (i < PLANOS.length - 1 && p >= PLANOS[i].hasta) i++;
  return PLANOS[i].arriba;
};
/** Lo que queda de `v` al quitarle la componente vertical `U`. */
const plano = (v: V3, U: V3) => sum(v, por(U, -pto(v, U)));

function propio(m: Movimiento, u: number): Estado {
  const U = m.arriba ?? cieloEn(m.de);
  if (m.tipo === "quieto") {
    // agachado si está en un sitio a la vista; fuera de cuadro da igual
    return { pos: m.a, arriba: U, frente: unit(plano(m.mira, U)), giro: 0, pose: POSES.agachado, ancla: null, hilo: 0, lado: 1 };
  }

  if (m.tipo === "salto") {
    const s = 0.5 * u + 0.5 * easeInOutSine(u);
    const pos = sum(mezcla(m.a, m.b, s), por(U, m.alto * 4 * s * (1 - s)));
    const frente = unit(plano(res(m.b, m.a), U));
    let giro = 0;
    let pose = POSES.tiron;
    if (m.picado) {
      giro = m.picado * smooth(u * 1.6);
      pose = mixPose(POSES.tiron, POSES.picado, smooth(u * 2.5));
    } else if (m.giro) {
      const v = Math.min(1, Math.max(0, (u - 0.1) / 0.75));
      giro = Math.PI * 2 * m.giro * easeInOutCubic(v);
      pose = mixPose(POSES.tiron, POSES.bola, Math.sin(Math.PI * v));
    } else pose = mixPose(POSES.tiron, POSES.patada, Math.sin(Math.PI * u));
    if (m.aterriza) pose = mixPose(pose, POSES.agachado, smooth((u - 0.7) / 0.3));
    return { pos, arriba: U, frente, giro, pose, ancla: null, hilo: 0, lado: 1 };
  }

  // péndulo: la cuerda (de largo variable) manda en la altura; en planta avanza de a a b y se acerca algo al ancla
  const s = 0.55 * u + 0.45 * easeInOutSine(u);
  const L = dist(m.a, m.k) * (1 - s) + dist(m.b, m.k) * s;
  const pa = plano(m.a, U), pb = plano(m.b, U), pk = plano(m.k, U);
  const enPlanta = mezcla(pa, pb, s);
  const h = sum(enPlanta, por(res(pk, enPlanta), 0.3 * Math.sin(Math.PI * s)));
  const d = largo(res(h, pk));
  const pos = sum(h, por(U, pto(m.k, U) - Math.sqrt(Math.max(0, L * L - d * d))));
  const fondo = 1 - Math.abs(2 * s - 1);
  const p = mixPose(POSES.colgado, POSES.patada, fondo);
  return {
    pos,
    arriba: unit(res(m.k, pos)),
    frente: unit(plano(res(m.b, m.a), U)),
    giro: 0,
    pose: m.lado < 0 ? espejo(p) : p,
    ancla: u < 0.9 ? m.k : null,
    hilo: smooth(u / 0.08) * (1 - smooth((u - 0.86) / 0.04)),
    lado: m.lado,
  };
}

const envolver = (g: number) => g - Math.PI * 2 * Math.round(g / (Math.PI * 2));

/** El muñeco en el punto `p` del scroll; al empezar cada movimiento hereda la postura del anterior. */
export function figura(p: number): Estado {
  const q = Math.min(Math.max(p, 0), 1);
  let i = MOVIMIENTOS.length - 1;
  while (i > 0 && MOVIMIENTOS[i].de > q) i--;
  const u = Math.min(1, (q - MOVIMIENTOS[i].de) / (fin(i) - MOVIMIENTOS[i].de));
  const e = propio(MOVIMIENTOS[i], u);
  if (i === 0 || u >= 0.25) return e;
  const prev = propio(MOVIMIENTOS[i - 1], 1);
  const w = smooth(u / 0.25);
  return {
    ...e,
    arriba: unit(mezcla(prev.arriba, e.arriba, w)),
    frente: unit(mezcla(prev.frente, e.frente, w)),
    giro: envolver(prev.giro) * (1 - w) + e.giro * w,
    pose: mixPose(prev.pose, e.pose, w),
  };
}

/** Campo vertical de la cámara 3D (grados): el de los planos, más o menos. */
export const FOV = 40;
const TAN = Math.tan((FOV * Math.PI) / 360);
/** Dónde cae un punto en pantalla para una relación de aspecto: x e y de -1 a 1 (fuera, más allá). */
export const enPantalla = (v: V3, aspecto = 16 / 9): [number, number] => [v[0] / (-v[2] * TAN * aspecto), v[1] / (-v[2] * TAN)];
