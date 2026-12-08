export type Segment = { i: number; phase: "travel" | "hold"; t: number };

/**
 * Reparte el progreso de scroll (0–1) en `n` tramos. Cada tramo viaja el
 * `travel` (70 %) y se queda quieto el resto: el texto solo aparece en la pausa.
 */
export function segment(p: number, n: number, travel = 0.7): Segment {
  const f = Math.min(Math.max(p, 0), 1) * n;
  const i = Math.min(Math.floor(f), n - 1);
  const local = f - i;
  return local < travel
    ? { i, phase: "travel", t: local / travel }
    : { i, phase: "hold", t: (local - travel) / (1 - travel) };
}

export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
export const smooth = (t: number) => {
  const c = Math.min(Math.max(t, 0), 1);
  return c * c * (3 - 2 * c);
};
