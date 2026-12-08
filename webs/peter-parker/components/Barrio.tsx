"use client";
import { useCallback, useEffect, useRef } from "react";
import { BARRIO } from "@/content/datos";
import { cable, drawFigure } from "@/lib/figure";
import { POSES, swingState, type SwingState } from "@/lib/swing";
import { smooth } from "@/lib/timeline";
import type { Frame, Pt } from "@/lib/camera";
import Escena, { type FrameCtx } from "./Escena";
import { reducido, scrollToId } from "./Motor";

const TRAMO = 150;
const aPantalla = (f: Frame, w: number, h: number, p: Pt): Pt => ({ x: f.x + p.x * w * f.scale, y: f.y + p.y * h * f.scale });
const rango = (q: number, a: number, b: number) => smooth((q - a) / (b - a));

/** Espejo en x para saltos hacia la izquierda: la figura siempre mira hacia donde va. */
function estado(i: number, t: number, a: Pt, b: Pt, W: number): SwingState {
  const mov = BARRIO[i].salto;
  if (b.x >= a.x) return swingState(mov, t, a, b);
  const s = swingState(mov, t, { x: W - a.x, y: a.y }, { x: W - b.x, y: b.y });
  return { ...s, pos: { x: W - s.pos.x, y: s.pos.y }, rot: -s.rot, rope: s.rope && { x: W - s.rope.x, y: s.rope.y }, espejo: true } as SwingState & { espejo: boolean };
}

export default function Barrio() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const textos = useRef<(HTMLDivElement | null)[]>([]);
  const ultimo = useRef<FrameCtx | null>(null);

  const pintar = useCallback((c: FrameCtx) => {
    ultimo.current = c;
    const cv = lienzo.current;
    if (!cv) return;
    const { seg, view, frames, planos } = c;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(view.w * dpr) || cv.height !== Math.round(view.h * dpr)) {
      cv.width = Math.round(view.w * dpr);
      cv.height = Math.round(view.h * dpr);
    }
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, view.w, view.h);
    const H = Math.min(Math.max(view.h * (view.w < 700 ? 0.15 : 0.2), 90), 210);
    const quieto = reducido();
    const posado = (j: number, f: Frame | null) => {
      const pl = planos[j];
      const fr = f ?? frames[j];
      if (!fr) return null;
      const p = aPantalla(fr, pl.w, pl.h, BARRIO[j].posado);
      return { x: p.x, y: p.y - H * 0.42 }; // la cadera queda por encima de la cornisa
    };

    let s: (SwingState & { espejo?: boolean }) | null = null;
    let alpha = 1;
    let escala = 1;
    const i = seg.i;
    if (i < BARRIO.length) {
      const b = posado(i, null);
      if (b && seg.phase === "hold") s = { pos: b, rot: 0, pose: POSES.agachado, rope: null };
      else if (b) {
        let a: Pt;
        if (i === 0) a = { x: -H, y: view.h * 0.95 };
        else {
          const prev = frames[i - 1];
          a = prev ? (posado(i - 1, prev) as Pt) : { x: -H, y: b.y };
        }
        if (quieto) {
          s = { pos: b, rot: 0, pose: POSES.agachado, rope: null };
          alpha = smooth(seg.t / 0.5);
        } else s = estado(i, seg.t, a, b, view.w);
      }
    } else {
      // salida: se mete de cabeza por la ventana
      const j = BARRIO.length - 1;
      const fr = frames[j];
      const b = posado(j, fr);
      const v = fr && BARRIO[j].salida ? aPantalla(fr, planos[j].w, planos[j].h, BARRIO[j].salida!) : null;
      if (b && v) {
        const u = smooth(seg.t / 0.45);
        s = { pos: { x: b.x + (v.x - b.x) * u, y: b.y + (v.y - b.y) * u - Math.sin(Math.PI * u) * H * 0.6 }, rot: -2.6 * u, pose: POSES.picado, rope: null };
        alpha = 1 - smooth((seg.t - 0.3) / 0.15);
        escala = 1 - 0.55 * u;
      }
    }

    if (s && alpha > 0.01) {
      const espejo = s.espejo;
      const dibuja = (st: SwingState, al: number) => {
        ctx.save();
        if (espejo) {
          ctx.translate(view.w, 0);
          ctx.scale(-1, 1);
          st = { ...st, pos: { x: view.w - st.pos.x, y: st.pos.y }, rot: -st.rot, rope: st.rope && { x: view.w - st.rope.x, y: st.rope.y } };
        }
        const k = drawFigure(ctx, st, H * escala, al);
        if (st.rope) cable(ctx, k.R.m, st.rope, al);
        ctx.restore();
      };
      // estela de movimiento en los viajes
      if (!quieto && seg.phase === "travel" && i < BARRIO.length && i > 0) {
        for (const [dt, al] of [[0.03, 0.12], [0.015, 0.22]] as const) {
          const a2 = posado(i - 1, frames[i - 1]);
          const b2 = posado(i, null);
          if (a2 && b2) dibuja(estado(i, Math.max(0, seg.t - dt), a2, b2, view.w), al * alpha);
        }
      }
      dibuja(s, alpha);
    }

    // texto cinético: solo durante la pausa
    BARRIO.forEach((_, j) => {
      const box = textos.current[j];
      if (!box) return;
      const q = j === i && seg.phase === "hold" ? seg.t : -1;
      const activo = q >= 0 && q < 1;
      box.style.visibility = activo ? "visible" : "hidden";
      if (!activo) return;
      const salida = rango(q, 0.84, 1);
      box.querySelectorAll<HTMLElement>(".cine-linea").forEach((ln, n) => {
        const d = n * 0.06;
        const banda = ln.firstElementChild as HTMLElement;
        const palabra = ln.lastElementChild as HTMLElement;
        const entra = rango(q, d, 0.16 + d);
        const sale = rango(q, 0.14 + d, 0.3 + d);
        banda.style.transformOrigin = sale > 0 ? "100% 50%" : "0% 50%";
        banda.style.transform = `scaleX(${sale > 0 ? 1 - sale : entra})`;
        const txt = quieto ? 1 : rango(q, 0.12 + d, 0.28 + d);
        palabra.style.transform = `translate3d(0, ${(1 - txt) * 105 - salida * 105}%, 0)`;
        palabra.style.opacity = quieto ? String(1 - salida) : "1";
      });
    });
  }, []);

  useEffect(() => {
    // flechas ← → saltan de parada mientras la escena está en pantalla
    const tecla = (e: KeyboardEvent) => {
      const c = ultimo.current;
      const sec = document.getElementById("barrio");
      if (!c || !sec?.classList.contains("activa") || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
      const k = Math.min(Math.max(c.seg.i + (e.key === "ArrowRight" ? 1 : -1), 0), BARRIO.length - 1);
      e.preventDefault();
      scrollToId("barrio", (k + 0.82) * (TRAMO / 100));
    };
    window.addEventListener("keydown", tecla);
    const redibuja = () => ultimo.current && pintar(ultimo.current);
    window.addEventListener("resize", redibuja);
    return () => {
      window.removeEventListener("keydown", tecla);
      window.removeEventListener("resize", redibuja);
    };
  }, [pintar]);

  return (
    <Escena id="barrio" capitulo="edificio" planos={BARRIO} colorSalida="#0b0d12" tramo={TRAMO} onFrame={pintar} etiqueta="Mi barrio: cruzando Queens de azotea en azotea">
      <canvas ref={lienzo} className="escena-lienzo" aria-hidden />
      {BARRIO.map((l, j) => (
        <div key={j} ref={(r) => { textos.current[j] = r; }} className="cine-texto" aria-hidden={j > 0}>
          {j === 0 ? <h2 className="sr-only">Mi barrio</h2> : null}
          {l.lineas.map((ln, n) => (
            <span key={n} className="cine-linea">
              <span className={`cine-banda ${n % 2 ? "marina" : ""}`} />
              <span className="cine-palabra f-display">{ln}</span>
            </span>
          ))}
        </div>
      ))}
      <p className="cine-pista">Usa ← → para saltar de azotea</p>
    </Escena>
  );
}
