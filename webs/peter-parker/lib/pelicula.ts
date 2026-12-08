// Lo común del muñeco: sus posturas, su estado en pantalla y la cámara. Vive en el espacio de la cámara:
// x a la derecha, y arriba, z hacia el espectador (la cámara mira a -z).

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

export const sum = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const res = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const por = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const pto = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const largo = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => por(a, 1 / (largo(a) || 1));
export const mezcla = (a: V3, b: V3, t: number): V3 => sum(a, por(res(b, a), t));
export const dist = (a: V3, b: V3) => largo(res(a, b));
export const espejo = (p: Pose): Pose => ({ ...p, shL: p.shR, elL: p.elR, shR: p.shL, elR: p.elL, hipL: p.hipR, knL: p.knR, hipR: p.hipL, knR: p.knL });

/** Luz del plano para el muñeco: cielo y suelo (hemisférica), la luz principal y desde dónde viene, y el relleno. */
export type Luz = { cielo: V3; suelo: V3; clave: V3; desde: V3; relleno: V3 };
/** `pos` es la cadera; agachado queda CADERA por encima del suelo. `lado` < 0: la telaraña va en la mano izquierda. */
export type Estado = { pos: V3; arriba: V3; frente: V3; giro: number; pose: Pose; ancla: V3 | null; hilo: number; lado: 1 | -1 };
export const CADERA = 0.4;

/** Campo vertical de la cámara 3D (grados): el de los planos, más o menos. */
export const FOV = 40;
const TAN = Math.tan((FOV * Math.PI) / 360);
/** Dónde cae un punto en pantalla para una relación de aspecto: x e y de -1 a 1 (fuera, más allá). */
export const enPantalla = (v: V3, aspecto = 16 / 9): [number, number] => [v[0] / (-v[2] * TAN * aspecto), v[1] / (-v[2] * TAN)];
