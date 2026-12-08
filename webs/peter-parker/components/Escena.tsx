"use client";
import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { frame, lerp, type Frame } from "@/lib/camera";
import { easeInOutSine, segment, smooth, type Segment } from "@/lib/timeline";
import type { Foco, Plano } from "@/content/datos";
import { reducido, scrollToId } from "./Motor";

export type FrameCtx = { seg: Segment; view: { w: number; h: number }; frames: (Frame | null)[]; planos: Plano[] };

type Props = {
  id: string;
  capitulo?: string;
  planos: Plano[];
  /** Color al que funde la salida (el fondo de la sección siguiente). Sin él, no hay tramo de salida. */
  colorSalida?: string;
  /** Color del que sale al entrar (el final de la sección anterior). */
  colorEntrada?: string;
  /** Alto de pantalla por tramo, en vh. */
  tramo?: number;
  onFrame?: (c: FrameCtx) => void;
  children?: ReactNode;
  etiqueta: string;
};

const mixFoco = (a: Foco, b: Foco, t: number): Foco => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), zoom: lerp(a.zoom, b.zoom, t) });
const easeInCubic = (t: number) => t * t * t;

export default function Escena({ id, capitulo, planos, colorSalida, colorEntrada, tramo = 140, onFrame, children, etiqueta }: Props) {
  const sec = useRef<HTMLElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const capas = useRef<(HTMLDivElement | null)[]>([]);
  const titulos = useRef<(HTMLDivElement | null)[]>([]);
  const spots = useRef<(HTMLButtonElement | null)[]>([]);
  const velo = useRef<HTMLDivElement>(null);
  const veloEntrada = useRef<HTMLDivElement>(null);
  const n = planos.length + (colorSalida ? 1 : 0);

  useEffect(() => {
    const el = sec.current!;
    const quieto = reducido();
    let objetivo = 0;
    let actual = 0;
    let raf = 0;

    const render = (p: number) => {
      const view = { w: el.clientWidth, h: el.clientHeight };
      const vert = view.w / view.h < 0.8;
      const seg = segment(p, n);
      const fotos: (Frame | null)[] = planos.map(() => null);
      const estilo: { o: number; f: Foco; dx: number; blur: number }[] = planos.map((pl) => ({ o: 0, f: pl.desde, dx: 0, blur: 0 }));
      const hasta = (pl: Plano) => (vert && pl.hastaV) || pl.hasta;
      const desde = (pl: Plano) => (vert && pl.desdeV) || pl.desde;
      let veloO = 0;

      if (seg.i < planos.length) {
        const pl = planos[seg.i];
        const f = seg.phase === "travel" ? mixFoco(desde(pl), hasta(pl), easeInOutSine(seg.t)) : hasta(pl);
        estilo[seg.i] = { o: 1, f, dx: 0, blur: 0 };
        if (seg.phase === "travel" && seg.i > 0 && seg.t < 0.4) {
          const q = seg.t / 0.4;
          const prev = planos[seg.i - 1];
          const ph = hasta(prev);
          const s = estilo[seg.i];
          if (quieto) {
            estilo[seg.i - 1] = { o: 1 - q, f: ph, dx: 0, blur: 0 };
            s.o = q;
          } else if (pl.entrada === "zoom") {
            // Ardmere: atravesar el punto de salida del plano anterior y fundir al siguiente
            const out = prev.salida ?? ph;
            const fade = smooth((q - 0.55) / 0.45);
            estilo[seg.i - 1] = { o: 1 - fade, f: { x: lerp(ph.x, out.x, smooth(q * 1.4)), y: lerp(ph.y, out.y, smooth(q * 1.4)), zoom: ph.zoom * (1 + 5 * easeInCubic(Math.min(q * 1.1, 1))) }, dx: 0, blur: 0 };
            s.o = fade;
            s.f = { ...s.f, zoom: s.f.zoom * (1 + 0.3 * (1 - smooth(q))) };
          } else {
            const e = smooth(q);
            estilo[seg.i - 1] = { o: 1 - e, f: ph, dx: -0.28 * e, blur: 12 * e };
            s.o = e;
            s.dx = 0.28 * (1 - e);
            s.blur = 12 * (1 - e);
          }
        }
      } else {
        // tramo de salida: la cámara se mete por el punto de salida y funde al color siguiente
        const last = planos.length - 1;
        const pl = planos[last];
        const h = hasta(pl);
        const out = pl.salida ?? h;
        const t = seg.t;
        estilo[last] = {
          o: 1,
          f: quieto ? h : { x: lerp(h.x, out.x, smooth(t * 1.3)), y: lerp(h.y, out.y, smooth(t * 1.3)), zoom: h.zoom * (1 + 5 * easeInCubic(t)) },
          dx: 0,
          blur: 0,
        };
        veloO = smooth((t - 0.45) / 0.55);
      }

      planos.forEach((pl, j) => {
        const c = capas.current[j];
        if (!c) return;
        const s = estilo[j];
        if (s.o <= 0.001) {
          c.style.opacity = "0";
          c.style.visibility = "hidden";
          return;
        }
        const fr = frame({ w: pl.w, h: pl.h }, view, s.f, s.f.zoom);
        fotos[j] = fr;
        c.style.visibility = "visible";
        c.style.opacity = String(s.o);
        c.style.transform = `translate3d(${fr.x + s.dx * view.w}px, ${fr.y}px, 0) scale(${fr.scale})`;
        c.style.filter = s.blur > 0.2 ? `blur(${s.blur}px)` : "none";
        const sp = spots.current[j];
        if (sp) sp.style.setProperty("--k", String(1 / fr.scale));
      });

      planos.forEach((_, j) => {
        const vis = seg.i === j && seg.phase === "hold" ? smooth(seg.t / 0.22) * (1 - smooth((seg.t - 0.88) / 0.12)) : 0;
        const t = titulos.current[j];
        if (t) {
          t.style.opacity = String(vis);
          t.style.transform = `translate3d(0, ${(1 - vis) * 24}px, 0)`;
          t.style.visibility = vis > 0.01 ? "visible" : "hidden";
        }
        const sp = spots.current[j];
        if (sp) {
          sp.style.opacity = String(vis);
          sp.style.pointerEvents = vis > 0.5 ? "auto" : "none";
          sp.tabIndex = vis > 0.5 ? 0 : -1;
        }
      });
      if (velo.current) velo.current.style.opacity = String(veloO);
      if (veloEntrada.current) veloEntrada.current.style.opacity = String(seg.i === 0 && seg.phase === "travel" ? 1 - smooth(seg.t / 0.35) : 0);
      onFrame?.({ seg, view, frames: fotos, planos });
    };

    const loop = () => {
      actual += (objetivo - actual) * 0.22;
      if (Math.abs(objetivo - actual) < 0.0004) actual = objetivo;
      render(actual);
      raf = actual === objetivo ? 0 : requestAnimationFrame(loop);
    };
    const pedir = (p: number) => {
      objetivo = p;
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const ctx = gsap.context(() => {
      // sticky en vez de pin: el navegador fija la escena y no hay saltos de layout
      ScrollTrigger.create({
        trigger: pista.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (st) => pedir(st.progress),
        onToggle: (st) => el.classList.toggle("activa", st.isActive),
        onRefresh: (st) => {
          actual = objetivo = st.progress;
          render(actual);
        },
      });
    }, el);
    render(0);
    return () => {
      cancelAnimationFrame(raf);
      ctx.revert();
    };
    // la escena se monta una vez; sus datos son estáticos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ir = (destino: string) => {
    if (destino.startsWith("@")) {
      // dentro de esta misma escena: al principio de la pausa del plano k
      const k = Number(destino.slice(1));
      scrollToId(id, (k + 0.82) * (tramo / 100));
    } else scrollToId(destino);
  };

  return (
    <div ref={pista} className="pista" style={{ height: `calc(${n * tramo}vh + 100svh)` }}>
    <section ref={sec} id={id} data-capitulo={capitulo} className="escena" aria-label={etiqueta}>
      {planos.map((pl, j) => (
        <div key={j} ref={(r) => { capas.current[j] = r; }} className="escena-capa" style={{ width: pl.w, height: pl.h }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pl.src} alt={pl.alt} width={pl.w} height={pl.h} loading={j === 0 ? "eager" : "lazy"} decoding="async" draggable={false} />
          {pl.hotspot && (
            <button
              ref={(r) => { spots.current[j] = r; }}
              className="hotspot"
              style={{ left: pl.hotspot.x * pl.w, top: pl.hotspot.y * pl.h }}
              onClick={() => ir(pl.hotspot!.destino)}
              aria-label={pl.hotspot.label}
              tabIndex={-1}
            >
              <span className="hotspot-anillo" aria-hidden />
              <span className="hotspot-texto">{pl.hotspot.label}</span>
            </button>
          )}
        </div>
      ))}
      <div className="escena-sombra" aria-hidden />
      {children}
      {planos.map((pl, j) =>
        pl.titulo ? (
          <div key={j} ref={(r) => { titulos.current[j] = r; }} className="escena-titulo">
            <h2 className="f-display">{pl.titulo}</h2>
            {pl.texto && <p>{pl.texto}</p>}
          </div>
        ) : null,
      )}
      <div className="franja franja-arriba" aria-hidden />
      <div className="franja franja-abajo" aria-hidden />
      {colorEntrada && <div ref={veloEntrada} className="escena-velo" style={{ background: colorEntrada, opacity: 1 }} aria-hidden />}
      {colorSalida && <div ref={velo} className="escena-velo" style={{ background: colorSalida }} aria-hidden />}
    </section>
    </div>
  );
}
