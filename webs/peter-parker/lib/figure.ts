import type { Pt } from "./camera";
import type { SwingState } from "./swing";

// Traje de diseño propio: marino con guantes, botas y franja de pecho rojos, y un visor corrido.
const ROJO = "#d63028";
const ROJO_OSC = "#9c2119";
const MARINO = "#1f2a4d";
const MARINO_OSC = "#151c36";
const BORDE = "rgba(6,7,14,.92)";

const dir = (t: number): Pt => ({ x: Math.sin(t), y: Math.cos(t) });
const add = (p: Pt, v: Pt, k: number): Pt => ({ x: p.x + v.x * k, y: p.y + v.y * k });

type Hueso = { a: Pt; b: Pt; w: number; col: string; punta?: string };

/** Calcula los puntos del esqueleto para un estado. `H` es la altura de la figura en px. */
export function esqueleto(s: SwingState, H: number) {
  const { pose: p, rot } = s;
  const hip = s.pos;
  const down = -p.lean + rot; // eje del cuerpo hacia abajo
  const neck = add(hip, dir(down + Math.PI), H * 0.3);
  const head = add(neck, dir(down + Math.PI - p.head), H * 0.085);
  const sh = add(neck, dir(down), H * 0.03);
  const brazo = (s0: number, e0: number) => {
    const e = add(sh, dir(down + s0), H * 0.15);
    return { e, m: add(e, dir(down + s0 + e0), H * 0.14) };
  };
  const pierna = (h0: number, k0: number) => {
    const k = add(hip, dir(down + h0), H * 0.22);
    return { k, f: add(k, dir(down + h0 + k0), H * 0.22) };
  };
  return { hip, neck, head, sh, down, L: brazo(p.shL, p.elL), R: brazo(p.shR, p.elR), PL: pierna(p.hipL, p.knL), PR: pierna(p.hipR, p.knR) };
}

function hueso(ctx: CanvasRenderingContext2D, h: Hueso, borde: number) {
  ctx.lineCap = "round";
  ctx.strokeStyle = BORDE;
  ctx.lineWidth = h.w + borde;
  ctx.beginPath();
  ctx.moveTo(h.a.x, h.a.y);
  ctx.lineTo(h.b.x, h.b.y);
  ctx.stroke();
  ctx.strokeStyle = h.col;
  ctx.lineWidth = h.w;
  ctx.stroke();
  if (h.punta) {
    // guante o bota: el último 40 % del hueso en rojo
    ctx.strokeStyle = h.punta;
    ctx.lineWidth = h.w * 0.96;
    ctx.beginPath();
    ctx.moveTo(h.a.x + (h.b.x - h.a.x) * 0.6, h.a.y + (h.b.y - h.a.y) * 0.6);
    ctx.lineTo(h.b.x, h.b.y);
    ctx.stroke();
  }
}

/** Dibuja el cable desde la mano hasta el ancla, con una leve comba. */
export function cable(ctx: CanvasRenderingContext2D, mano: Pt, ancla: Pt, alpha = 1) {
  const mid = { x: (mano.x + ancla.x) / 2 + 6, y: (mano.y + ancla.y) / 2 + 10 };
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = 1.6;
  ctx.shadowColor = "rgba(255,255,255,.6)";
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(mano.x, mano.y);
  ctx.quadraticCurveTo(mid.x, mid.y, ancla.x, ancla.y);
  ctx.stroke();
  ctx.restore();
}

/** La figura enmascarada, de perfil mirando hacia +x. */
export function drawFigure(ctx: CanvasRenderingContext2D, s: SwingState, H: number, alpha = 1) {
  const k = esqueleto(s, H);
  const b = Math.max(2, H * 0.018);
  ctx.save();
  ctx.globalAlpha = alpha;
  // al fondo: brazo y pierna izquierdos, más oscuros
  hueso(ctx, { a: k.hip, b: k.PL.k, w: H * 0.075, col: MARINO_OSC }, b);
  hueso(ctx, { a: k.PL.k, b: k.PL.f, w: H * 0.062, col: MARINO_OSC, punta: ROJO_OSC }, b);
  hueso(ctx, { a: k.sh, b: k.L.e, w: H * 0.056, col: MARINO_OSC }, b);
  hueso(ctx, { a: k.L.e, b: k.L.m, w: H * 0.05, col: MARINO_OSC, punta: ROJO_OSC }, b);

  // torso marino con franja roja en el pecho
  hueso(ctx, { a: k.hip, b: k.neck, w: H * 0.14, col: MARINO }, b);
  const fwd = dir(k.down + Math.PI / 2);
  const f1 = add(k.neck, dir(k.down), H * 0.06);
  const f2 = add(k.neck, dir(k.down), H * 0.1);
  hueso(ctx, { a: add(f1, fwd, H * 0.03), b: add(f2, fwd, H * 0.03), w: H * 0.09, col: ROJO }, 0);

  // cabeza marino con visor corrido
  ctx.fillStyle = BORDE;
  ctx.beginPath();
  ctx.ellipse(k.head.x, k.head.y, H * 0.068 + b / 2, H * 0.078 + b / 2, -k.down, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = MARINO;
  ctx.beginPath();
  ctx.ellipse(k.head.x, k.head.y, H * 0.068, H * 0.078, -k.down, 0, Math.PI * 2);
  ctx.fill();
  const ojo = add(add(k.head, fwd, H * 0.03), dir(k.down + Math.PI), H * 0.012);
  ctx.save();
  ctx.translate(ojo.x, ojo.y);
  ctx.rotate(-k.down);
  ctx.fillStyle = "#07080c";
  ctx.beginPath();
  ctx.ellipse(0, 0, H * 0.042, H * 0.017, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f3f0e8";
  ctx.beginPath();
  ctx.ellipse(H * 0.008, 0, H * 0.032, H * 0.009, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // delante: pierna y brazo derechos
  hueso(ctx, { a: k.hip, b: k.PR.k, w: H * 0.078, col: MARINO }, b);
  hueso(ctx, { a: k.PR.k, b: k.PR.f, w: H * 0.064, col: MARINO, punta: ROJO }, b);
  hueso(ctx, { a: k.sh, b: k.R.e, w: H * 0.058, col: MARINO }, b);
  hueso(ctx, { a: k.R.e, b: k.R.m, w: H * 0.052, col: MARINO, punta: ROJO }, b);
  ctx.restore();
  return k;
}
