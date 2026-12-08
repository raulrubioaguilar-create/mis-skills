export type Size = { w: number; h: number };
export type Pt = { x: number; y: number };
export type Frame = { x: number; y: number; scale: number };

/**
 * Transform (translate + scale, origen arriba-izquierda) de una capa del tamaño
 * de la imagen para que `focus` (0–1) quede centrado a ese `zoom` sobre una base
 * "cover", sin enseñar nunca el borde de la foto.
 */
export function frame(img: Size, view: Size, focus: Pt, zoom: number): Frame {
  const scale = Math.max(view.w / img.w, view.h / img.h) * Math.max(zoom, 1);
  const dw = img.w * scale;
  const dh = img.h * scale;
  const clamp = (v: number, lo: number) => Math.min(0, Math.max(lo, v));
  return {
    x: clamp(view.w / 2 - focus.x * dw, view.w - dw),
    y: clamp(view.h / 2 - focus.y * dh, view.h - dh),
    scale,
  };
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
