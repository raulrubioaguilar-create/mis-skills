// La ruta de la escena de la ciudad: dónde está el muñeco, cómo va colocado, de dónde cuelga y dónde
// está la cámara para cada punto del scroll (0–1). Todo son funciones puras: el scroll puede ir y volver.
import { AVENIDAS_M, AVENIDAS_Q, CALLE_M, CALLE_Q, PUENTE, RIO, SUELO_ESCALERA, TEJADOS, TORRE_ALTA, VENTANA, type V3 } from "./ciudad.ts";
import { easeInOutCubic, easeInOutSine, smooth } from "./timeline.ts";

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
  agachado: pose(0.75, -0.55, 0.35, 0.2, -0.2, 0.9, 2.0, -2.4, 1.7, -2.3), // en cuclillas, una mano en la cornisa
  tiron: pose(0.25, 0.1, 2.6, 0.1, 0.5, 1.2, -0.3, -0.8, 0.25, -1.3), // un brazo hacia delante, piernas atrás
  picado: pose(0, -0.4, 3.0, 0, 3.0, 0, 0, -0.1, 0.05, -0.15), // de cabeza: brazos por delante, piernas juntas
} satisfies Record<string, Pose>;
export const mixPose = (a: Pose, b: Pose, t: number): Pose =>
  Object.fromEntries((Object.keys(a) as Joint[]).map((k) => [k, a[k] + (b[k] - a[k]) * t])) as Pose;

type Quieto = { tipo: "quieto"; a: V3; mira: V3 };
/** `picado`: se tira de cabeza hasta ese ángulo (rad). */
type Salto = { tipo: "salto"; a: V3; b: V3; alto: number; giro: number; picado?: number; aterriza?: boolean };
type Pendulo = { tipo: "pendulo"; a: V3; b: V3; k: V3; lado: 1 | -1 };
export type Tramo = (Quieto | Salto | Pendulo) & { peso: number };
/** `pos` es la cadera; de pie o agachado queda CADERA por encima del suelo. */
export type Estado = { pos: V3; arriba: V3; frente: V3; giro: number; pose: Pose; ancla: V3 | null; hilo: number; lado: 1 | -1 };

const sum = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const res = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const por = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const largo = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => por(a, 1 / (largo(a) || 1));
const mezcla = (a: V3, b: V3, t: number): V3 => sum(a, por(res(b, a), t));
const plano = (a: V3): V3 => unit([a[0], 0, a[2]]);
export const dist = (a: V3, b: V3) => largo(res(a, b));

/** El ancla de un balanceo en la calle: en la pared de un lado, delante y por encima, nunca en un cruce. */
function ancla(a: V3, b: V3, lado: 1 | -1): V3 {
  let x = a[0] + (b[0] - a[0]) * 0.55;
  const enQueens = x > RIO.x1;
  const avs = enQueens ? AVENIDAS_Q : AVENIDAS_M;
  const medio = enQueens ? 8 : 15;
  for (const av of avs) if (Math.abs(x - av) < medio + 4) x = x < av ? av - medio - 4 : av + medio + 4;
  const h = Math.max(a[1], b[1]) + 0.45 * Math.abs(b[0] - a[0]);
  return [x, h, lado * (enQueens ? CALLE_Q : CALLE_M)];
}
const pend = (a: V3, b: V3, lado: 1 | -1, peso: number, k?: V3): Tramo => ({ tipo: "pendulo", a, b, k: k ?? ancla(a, b, lado), lado, peso });
const salto = (a: V3, b: V3, alto: number, giro: number, peso: number, extra: Partial<Salto> = {}): Tramo => ({ tipo: "salto", a, b, alto, giro, peso, ...extra });

export const CADERA = 0.4;
const remate = TORRE_ALTA[1];
// en la esquina del remate, mirando a la calle
export const INICIO: V3 = [remate.x + remate.w / 2 - 0.3, remate.y + remate.h + CADERA, remate.z + remate.d / 2 - 0.3];
const tejado = (i: number): V3 => [TEJADOS[i][0], TEJADOS[i][1] + CADERA, -29];
const torre = (i: number): V3 => [PUENTE.torres[i], PUENTE.alto - 2, 0];
export const ESCALERA: V3 = [VENTANA[0], SUELO_ESCALERA + CADERA, VENTANA[2] + 0.9];

const P: V3[] = [
  [-30, 150, 0], [80, 112, 0], [185, 96, 0], [270, 92, 0], [370, 78, 0], [470, 70, 0], [585, 72, 0], // Manhattan
  [675, 72, 0], [785, 72, 0], [875, 72, 0], // el puente
  [990, 58, 0], [1080, 50, 0], [1170, 44, 0], // Long Island City
];

export const TRAMOS: Tramo[] = [
  { tipo: "quieto", a: INICIO, mira: [1, 0, 0.35], peso: 0.16 },
  salto(INICIO, P[0], 30, 0, 0.05, { picado: 2.3 }),
  pend(P[0], P[1], -1, 0.045),
  pend(P[1], P[2], 1, 0.045),
  salto(P[2], P[3], 14, 1, 0.04),
  pend(P[3], P[4], -1, 0.045),
  pend(P[4], P[5], 1, 0.045),
  pend(P[5], P[6], -1, 0.045),
  pend(P[6], P[7], 1, 0.05, torre(0)), // por debajo del arco de la primera torre
  salto(P[7], P[8], 16, 0, 0.04),
  pend(P[8], P[9], -1, 0.05, torre(1)),
  salto(P[9], P[10], 12, 1, 0.045),
  pend(P[10], P[11], -1, 0.04),
  pend(P[11], P[12], 1, 0.04),
  salto(P[12], tejado(0), 10, 0, 0.04, { aterriza: true }),
  salto(tejado(0), tejado(1), 12, 1, 0.04, { aterriza: true }),
  salto(tejado(1), tejado(2), 10, 0, 0.04, { aterriza: true }),
  salto(tejado(2), tejado(3), 8, 0, 0.035, { aterriza: true }),
  salto(tejado(3), [VENTANA[0] - 2, 20, -3], 4, 0, 0.025), // sale sobre la calle
  salto([VENTANA[0] - 2, 20, -3], ESCALERA, 3, 0, 0.025, { aterriza: true }), // y cae en la escalera de incendios
  { tipo: "quieto", a: ESCALERA, mira: [0, 0, -1], peso: 0.03 },
  salto(ESCALERA, [VENTANA[0], VENTANA[1] - 0.5, VENTANA[2] - 4], 0.8, 0, 0.04, { picado: 1.5 }), // y se cuela por la ventana
];

const TOTAL = TRAMOS.reduce((s, t) => s + t.peso, 0);
const INICIOS = TRAMOS.reduce<number[]>((acc, t, i) => (acc.push(i ? acc[i - 1] + TRAMOS[i - 1].peso / TOTAL : 0), acc), []);
/** Dónde empieza cada tramo en el scroll (0–1). */
export const inicioTramo = (i: number) => INICIOS[i];

const espejo = (p: Pose): Pose => ({ ...p, shL: p.shR, elL: p.elR, shR: p.shL, elR: p.elL, hipL: p.hipR, knL: p.knR, hipR: p.hipL, knR: p.knL });
const ARRIBA: V3 = [0, 1, 0];

function propio(t: Tramo, u: number): Estado {
  if (t.tipo === "quieto") return { pos: t.a, arriba: ARRIBA, frente: unit(t.mira), giro: 0, pose: POSES.agachado, ancla: null, hilo: 0, lado: 1 };

  if (t.tipo === "salto") {
    const s = 0.5 * u + 0.5 * easeInOutSine(u);
    const pos = mezcla(t.a, t.b, s);
    pos[1] += t.alto * 4 * s * (1 - s);
    const frente = plano(res(t.b, t.a));
    let giro = 0;
    let pose = POSES.tiron;
    if (t.picado) {
      giro = t.picado * smooth(u * 1.6);
      pose = mixPose(POSES.agachado, POSES.picado, smooth(u * 2.5));
    } else if (t.giro) {
      const v = Math.min(1, Math.max(0, (u - 0.1) / 0.75));
      giro = Math.PI * 2 * t.giro * easeInOutCubic(v);
      pose = mixPose(POSES.tiron, POSES.bola, Math.sin(Math.PI * v));
    } else pose = mixPose(POSES.tiron, POSES.patada, Math.sin(Math.PI * u));
    if (t.aterriza) pose = mixPose(pose, POSES.agachado, smooth((u - 0.6) / 0.4));
    return { pos, arriba: ARRIBA, frente, giro, pose, ancla: null, hilo: 0, lado: 1 };
  }

  // péndulo: la cuerda (de largo variable) manda en la altura; avanza por la calle y se acerca algo a la pared
  const s = 0.55 * u + 0.45 * easeInOutSine(u);
  const L = largo(res(t.a, t.k)) * (1 - s) + largo(res(t.b, t.k)) * s;
  const x = t.a[0] + (t.b[0] - t.a[0]) * s;
  const zr = t.a[2] + (t.b[2] - t.a[2]) * s;
  const z = zr + (t.k[2] - zr) * 0.35 * Math.sin(Math.PI * s);
  const dx = x - t.k[0], dz = z - t.k[2];
  const pos: V3 = [x, t.k[1] - Math.sqrt(Math.max(0, L * L - dx * dx - dz * dz)), z];
  const fondo = 1 - Math.abs(2 * s - 1);
  const pose = mixPose(POSES.colgado, POSES.patada, fondo);
  return {
    pos,
    arriba: unit(res(t.k, pos)),
    frente: plano(res(t.b, t.a)),
    giro: 0,
    pose: t.lado < 0 ? espejo(pose) : pose,
    ancla: u < 0.9 ? t.k : null,
    hilo: smooth(u / 0.08) * (1 - smooth((u - 0.86) / 0.04)),
    lado: t.lado,
  };
}

const envolver = (g: number) => g - Math.PI * 2 * Math.round(g / (Math.PI * 2));

/** El muñeco en el punto `p` del scroll; al empezar cada tramo hereda la postura del anterior. */
export function estado(p: number): Estado {
  const q = Math.min(Math.max(p, 0), 1);
  let i = TRAMOS.length - 1;
  while (i > 0 && INICIOS[i] > q) i--;
  const u = Math.min(1, (q - INICIOS[i]) / (TRAMOS[i].peso / TOTAL));
  const e = propio(TRAMOS[i], u);
  if (i === 0 || u >= 0.25) return e;
  const prev = propio(TRAMOS[i - 1], 1);
  const w = smooth(u / 0.25);
  return {
    ...e,
    arriba: unit(mezcla(prev.arriba, e.arriba, w)),
    frente: unit(mezcla(prev.frente, e.frente, w)),
    giro: envolver(prev.giro) * (1 - w) + e.giro * w,
    pose: mixPose(prev.pose, e.pose, w),
  };
}

// ---------- la cámara ----------

export type Toma = { pos: V3; mira: V3; fov: number };

/** Curva de Catmull-Rom por varios puntos, t de 0 a 1. */
function curva(ps: V3[], t: number): V3 {
  const n = ps.length - 1;
  const f = Math.min(Math.max(t, 0), 1) * n;
  const i = Math.min(Math.floor(f), n - 1);
  const u = f - i;
  const p0 = ps[Math.max(0, i - 1)], p1 = ps[i], p2 = ps[i + 1], p3 = ps[Math.min(n, i + 2)];
  const c = (k: 0 | 1 | 2) =>
    0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u);
  return [c(0), c(1), c(2)];
}

// desde la bahía, a ras de agua, con el perfil de Midtown contra el atardecer; sube y acaba junto a él
const AEREA: V3[] = [[700, 110, 1300], [380, 230, 560], [40, 340, 110], [INICIO[0] + 3.2, INICIO[1] + 0.7, INICIO[2] + 2.6]];
// a velocidad pareja: t de la curva para cada fracción de su longitud
const LARGOS = Array.from({ length: 257 }, (_, i) => curva(AEREA, i / 256)).reduce<number[]>(
  (acc, p, i, ps) => (acc.push(i ? acc[i - 1] + dist(p, ps[i - 1]) : 0), acc), []);
function porLargo(f: number) {
  const L = f * LARGOS[256];
  let i = 1;
  while (i < 256 && LARGOS[i] < L) i++;
  return (i - 1 + (L - LARGOS[i - 1]) / (LARGOS[i] - LARGOS[i - 1] || 1)) / 256;
}
const MIRA_AEREA: V3[] = [[-120, 170, -160], [-120, 220, -110], [-130, 300, -50], INICIO];
const FIN_PERSECUCION = inicioTramo(TRAMOS.length - 3); // aterriza en la escalera
const PUENTE_IN = inicioTramo(8), PUENTE_OUT = inicioTramo(11) + 0.02;

/** Cámara que persigue: detrás y algo por encima, con el retraso de lo ya recorrido para que no tiemble. */
function persigue(p: number): Toma {
  const f = estado(p);
  let atras: V3 = [0, 0, 0];
  for (let k = 1; k <= 5; k++) atras = sum(atras, por(estado(p - 0.0015 * k).pos, 0.2));
  const mov = res(f.pos, atras);
  // hacia donde se mueve, o hacia donde mira si apenas se mueve (sin cambio brusco entre las dos)
  const dir = unit(mezcla(f.frente, plano(mov), 0.6 * smooth((largo([mov[0], 0, mov[2]]) - 0.4) / 1.6)));
  const enPuente = smooth((p - PUENTE_IN) / 0.02) * (1 - smooth((p - PUENTE_OUT) / 0.025));
  const lejos = 6 + 5 * enPuente;
  const base = sum(mezcla(f.pos, atras, 0.35), por(dir, -lejos));
  // en el puente se abre: más alta y a un lado, pero por dentro de las patas de las torres
  const pos = sum(base, [0, 1.8 + 5 * enPuente, 5 * enPuente]);
  return { pos, mira: sum(f.pos, por(dir, 4)), fov: 58 + 6 * enPuente };
}

export function camara(p: number): Toma {
  const q = Math.min(Math.max(p, 0), 1);
  const finAerea = inicioTramo(1);
  if (q < finAerea) {
    // la ciudad entera desde la bahía hasta él, agachado en la esquina de la torre
    const f = easeInOutSine(q / finAerea);
    const t = porLargo(f);
    return { pos: curva(AEREA, t), mira: curva(MIRA_AEREA, t), fov: 46 + 12 * f };
  }
  let toma = persigue(q);
  const entra = smooth((q - finAerea) / 0.03);
  if (entra < 1) {
    const ult = { pos: AEREA[3], mira: INICIO };
    toma = { pos: mezcla(ult.pos, toma.pos, entra), mira: mezcla(ult.mira, toma.mira, entra), fov: toma.fov };
  }
  if (q > FIN_PERSECUCION - 0.01) {
    // la escalera de incendios: la cámara se queda fuera, algo alta, le ve colarse y entra la última
    const t = (q - FIN_PERSECUCION + 0.01) / (1 - FIN_PERSECUCION + 0.01);
    const v = (x: number, y: number, z: number): V3 => [VENTANA[0] + x, VENTANA[1] + y, VENTANA[2] + z];
    const ventana: V3[] = [toma.pos, v(2.8, 1.8, 7.5), v(1.2, 1.2, 5), v(0.5, 0.5, 3), v(0, 0.15, -0.6)];
    const w = smooth(t * 3);
    return { pos: curva(ventana, t), mira: mezcla(toma.mira, [VENTANA[0], VENTANA[1] - 0.3, VENTANA[2] - 3], w), fov: 58 };
  }
  return toma;
}
