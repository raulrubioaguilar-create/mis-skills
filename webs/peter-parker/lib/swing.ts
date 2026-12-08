import { lerp, lerpPt, type Pt } from "./camera.ts";
import { easeInOutCubic, easeInOutSine, smooth } from "./timeline.ts";

/**
 * Ángulos en radianes. Convención: 0 = hacia abajo, +π/2 = hacia delante (+x),
 * π = hacia arriba. Hombros y caderas son relativos al eje del cuerpo; codos y
 * rodillas, relativos a su hueso padre. `lean` inclina el torso.
 */
export type Joint = "lean" | "head" | "shL" | "elL" | "shR" | "elR" | "hipL" | "knL" | "hipR" | "knR";
export type Pose = Record<Joint, number>;
export type Move = "pendulo" | "voltereta" | "tiron" | "picado";
export type SwingState = { pos: Pt; rot: number; pose: Pose; rope: Pt | null };

const P = (lean: number, head: number, shL: number, elL: number, shR: number, elR: number,
  hipL: number, knL: number, hipR: number, knR: number): Pose =>
  ({ lean, head, shL, elL, shR, elR, hipL, knL, hipR, knR });

export const POSES = {
  // colgado de la telaraña con la mano derecha, piernas recogidas
  colgado: P(0, 0.1, 0.9, -0.7, 3.0, 0.05, 0.55, -1.0, 0.25, -0.5),
  // fondo del péndulo: piernas lanzadas hacia delante
  patada: P(0.1, 0.15, 0.4, -1.1, 2.9, 0.1, 1.2, -0.4, 0.8, -1.3),
  // voltereta: hecho una bola
  bola: P(0.3, 0.4, 1.6, -2.0, 1.4, -2.1, 2.0, -2.5, 1.8, -2.4),
  // aterrizaje agachado, una mano en la cornisa
  agachado: P(0.55, -0.35, 0.6, 0.2, -0.5, -0.5, 2.2, -2.7, 1.6, -2.5),
  // tirón: brazo estirado hacia el objetivo, piernas atrás
  tiron: P(0.2, 0.2, -0.6, -0.4, 2.4, 0.05, -0.2, -0.6, 0.15, -1.1),
  // picado: brazos pegados, piernas juntas y estiradas
  picado: P(0, -0.2, 0.15, 0, -0.15, 0, 0.05, 0, -0.05, 0),
} satisfies Record<string, Pose>;

export const mixPose = (a: Pose, b: Pose, t: number): Pose =>
  Object.fromEntries((Object.keys(a) as Joint[]).map((k) => [k, lerp(a[k], b[k], t)])) as Pose;

const angleTo = (from: Pt, to: Pt) => Math.atan2(to.x - from.x, to.y - from.y);
const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);

/** Arco de péndulo de `a` a `b` colgando de un ancla por encima del punto medio. */
function pendulum(a: Pt, b: Pt, t: number, sag = 0.55): SwingState {
  const d = Math.max(Math.abs(b.x - a.x), 1);
  const anchor = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - d * sag };
  const fa = angleTo(anchor, a);
  const fb = angleTo(anchor, b);
  const e = easeInOutSine(t);
  const phi = lerp(fa, fb, e);
  const r = lerp(dist(anchor, a), dist(anchor, b), e);
  const pos = { x: anchor.x + r * Math.sin(phi), y: anchor.y + r * Math.cos(phi) };
  const bottom = 1 - Math.min(Math.abs(phi) / Math.max(Math.abs(fa), Math.abs(fb), 0.01), 1);
  return { pos, rot: phi * 0.85, pose: mixPose(POSES.colgado, POSES.patada, bottom), rope: anchor };
}

/** Aterriza suavemente: últimos tramos a la pose agachada y sin rotación. */
function land(s: SwingState, t: number, from = 0.82): SwingState {
  const k = smooth((t - from) / (1 - from));
  return {
    pos: s.pos,
    rot: lerp(s.rot, 0, k),
    pose: mixPose(s.pose, POSES.agachado, k),
    rope: k > 0.6 ? null : s.rope,
  };
}

/** Estado del balanceo en el instante `t` (0–1) de un salto de `a` a `b`. Función pura: el scroll la puede recorrer hacia atrás. */
export function swingState(move: Move, t: number, a: Pt, b: Pt): SwingState {
  const c = Math.min(Math.max(t, 0), 1);
  const d = Math.abs(b.x - a.x);

  if (move === "pendulo") return land(pendulum(a, b, c), c);

  if (move === "voltereta") {
    const r = { x: a.x + (b.x - a.x) * 0.55, y: Math.min(a.y, b.y) - d * 0.12 };
    if (c < 0.5) return pendulum(a, r, c / 0.5, 0.6);
    const u = (c - 0.5) / 0.5;
    const start = pendulum(a, r, 1, 0.6);
    const pos = lerpPt(r, b, u);
    pos.y -= d * 0.22 * 4 * u * (1 - u);
    const spin = easeInOutCubic(u);
    const tuck = Math.sin(Math.PI * Math.min(u / 0.85, 1));
    const s: SwingState = {
      pos,
      rot: lerp(start.rot, 0, u) - Math.PI * 2 * spin,
      pose: mixPose(mixPose(start.pose, POSES.agachado, smooth((u - 0.7) / 0.3)), POSES.bola, tuck),
      rope: u < 0.08 ? start.rope : null,
    };
    return s;
  }

  if (move === "tiron") {
    const e = easeInOutCubic(c);
    const pos = lerpPt(a, b, e);
    pos.y -= d * 0.08 * Math.sin(Math.PI * e);
    const dir = angleTo(b, a); // el cuerpo "cae" hacia atrás respecto al tirón
    return land({ pos, rot: dir * 0.9, pose: POSES.tiron, rope: { x: b.x + 6, y: b.y - 30 } }, c, 0.8);
  }

  // picado: caída libre y recogida con un péndulo corto hasta `b`
  const split = 0.45;
  const fallH = d * 0.45;
  const cPt = { x: a.x + (b.x - a.x) * 0.25, y: a.y + fallH };
  if (c < split) {
    const u = c / split;
    return {
      pos: { x: lerp(a.x, cPt.x, u), y: a.y + fallH * u * u },
      rot: lerp(0, 2.7, smooth(u * 1.4)),
      pose: mixPose(POSES.agachado, POSES.picado, smooth(u * 2)),
      rope: null,
    };
  }
  const v = (c - split) / (1 - split);
  const s = land(pendulum(cPt, b, v, 0.9), v, 0.78);
  return { ...s, rot: lerp(2.7, s.rot, smooth(v / 0.3)), pose: mixPose(POSES.picado, s.pose, smooth(v / 0.25)) };
}
