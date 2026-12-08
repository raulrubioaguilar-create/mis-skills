"use client";
import { useEffect, useRef, useState } from "react";
import { RETRATO as FOTO } from "@/content/datos";
import { buildSuit } from "@/lib/suit";
import { reducido } from "./Motor";

const CARA = FOTO.cara;

export default function HeroPaint() {
  const sec = useRef<HTMLElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const foto = useRef<HTMLImageElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [src, setSrc] = useState(FOTO.src);
  const [pintado, setPintado] = useState(false);

  useEffect(() => {
    const img = foto.current!;
    const cv = lienzo.current!;
    const box = caja.current!;
    const el = sec.current!;
    const quieto = reducido();
    const tactil = window.matchMedia("(pointer: coarse)").matches;
    let traje: HTMLCanvasElement | null = null;
    const mascara = document.createElement("canvas");
    const m = mascara.getContext("2d")!;
    // la foto también se pinta en el lienzo: donde hay máscara se borra, y el pelo que no cabe desaparece
    const resto = document.createElement("canvas");
    const rc = resto.getContext("2d")!;
    const ctx = cv.getContext("2d")!;
    let raf = 0;
    let ultimoTrazo = 0;
    let visible = true;
    let prev: { x: number; y: number; t: number } | null = null;
    let modoQuieto = 1; // 0 sin máscara, 1 media, 2 entera

    // el traje tarda unas décimas en calcularse: solo cuando cambia el tamaño y nunca durante la intro
    const construir = () => {
      if (!cv.width || traje || document.documentElement.dataset.intro !== "fin") return;
      traje = buildSuit(img, CARA, cv.width, cv.height);
      resto.width = cv.width;
      resto.height = cv.height;
      if (quieto) pintarQuieto();
      else dibujar();
    };

    const preparar = () => {
      if (!img.complete || !img.naturalWidth) return;
      const r = box.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, tactil ? 1 : 1.5);
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (traje && cv.width === w && cv.height === h) return;
      cv.width = w;
      cv.height = h;
      mascara.width = Math.round(w / 2);
      mascara.height = Math.round(h / 2);
      traje = null;
      img.style.visibility = "";
      construir();
    };

    const dibujar = () => {
      if (!traje) return;
      rc.globalCompositeOperation = "copy";
      rc.drawImage(img, 0, 0, cv.width, cv.height);
      rc.globalCompositeOperation = "destination-out";
      rc.drawImage(mascara, 0, 0, cv.width, cv.height);
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(traje, 0, 0);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mascara, 0, 0, cv.width, cv.height);
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(resto, 0, 0);
      img.style.visibility = "hidden";
    };
    // sin máscara vuelve la foto de verdad, a su resolución
    const limpiar = () => {
      m.clearRect(0, 0, mascara.width, mascara.height);
      ctx.clearRect(0, 0, cv.width, cv.height);
      img.style.visibility = "";
    };

    const pintarQuieto = () => {
      m.clearRect(0, 0, mascara.width, mascara.height);
      m.fillStyle = "#fff";
      if (modoQuieto === 2) m.fillRect(0, 0, mascara.width, mascara.height);
      if (modoQuieto === 1) m.fillRect(CARA.cx * mascara.width, 0, mascara.width, mascara.height);
      if (modoQuieto) dibujar();
      else limpiar();
    };

    // pincel de cerdas: varios sellos con variación, más gordo cuanto más rápido
    const sello = (x: number, y: number, r: number) => {
      m.fillStyle = "#fff";
      // núcleo opaco: donde pasa el pincel la máscara es tela, no una veladura
      m.beginPath();
      m.arc(x, y, r * 0.55, 0, Math.PI * 2);
      m.fill();
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * r * 0.55;
        m.globalAlpha = 0.55 + Math.random() * 0.45;
        m.beginPath();
        m.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.22 + Math.random() * 0.4), 0, Math.PI * 2);
        m.fill();
      }
      if (Math.random() < 0.12) {
        const a = Math.random() * Math.PI * 2;
        m.beginPath();
        m.arc(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r * 1.4, r * 0.08, 0, Math.PI * 2);
        m.fill();
      }
      m.globalAlpha = 1;
    };

    const pinta = (cx: number, cy: number) => {
      if (quieto || !traje) return;
      const r = box.getBoundingClientRect();
      const x = ((cx - r.left) / r.width) * mascara.width;
      const y = ((cy - r.top) / r.height) * mascara.height;
      const now = performance.now();
      const base = mascara.width * 0.085;
      if (prev && now - prev.t < 120) {
        const dist = Math.hypot(x - prev.x, y - prev.y);
        const vel = dist / Math.max(now - prev.t, 1);
        const rad = Math.min(base * (1 + vel * 0.25), base * 2);
        const pasos = Math.max(1, Math.ceil(dist / (rad * 0.35)));
        for (let i = 1; i <= pasos; i++) sello(prev.x + ((x - prev.x) * i) / pasos, prev.y + ((y - prev.y) * i) / pasos, rad);
      } else sello(x, y, base);
      prev = { x, y, t: now };
      ultimoTrazo = now;
      setPintado(true);
      if (!raf) raf = requestAnimationFrame(bucle);
    };

    const bucle = () => {
      raf = 0;
      const quietoDesde = performance.now() - ultimoTrazo;
      // se queda entera mientras pintas y ~1,4 s después; luego se va en medio segundo
      if (quietoDesde > 1400) {
        m.globalCompositeOperation = "destination-out";
        m.fillStyle = "rgba(0,0,0,0.1)";
        m.fillRect(0, 0, mascara.width, mascara.height);
        m.globalCompositeOperation = "source-over";
      }
      if (quietoDesde > 2200) return limpiar();
      if (visible) dibujar();
      raf = requestAnimationFrame(bucle);
    };

    const mover = (e: PointerEvent) => {
      if (e.pointerType === "mouse") pinta(e.clientX, e.clientY);
    };
    const tocar = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) pinta(t.clientX, t.clientY);
    };
    const soltar = () => (prev = null);
    const alternar = () => {
      if (!quieto) return;
      modoQuieto = (modoQuieto + 1) % 3;
      pintarQuieto();
    };

    // trazo de demostración: enseña el gesto una vez
    const demo = () => {
      if (quieto) return;
      const r = box.getBoundingClientRect();
      const t0 = performance.now();
      const paso = () => {
        const u = Math.min((performance.now() - t0) / 1100, 1);
        const x = r.left + r.width * (CARA.cx - 0.17 + 0.34 * u);
        const y = r.top + r.height * (CARA.cy + 0.05 * Math.sin(u * Math.PI * 2.2) - 0.01);
        pinta(x, y);
        if (u < 1) requestAnimationFrame(paso);
        else prev = null;
      };
      requestAnimationFrame(paso);
    };

    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
    io.observe(el);
    const ro = new ResizeObserver(preparar);
    ro.observe(box);
    img.addEventListener("load", preparar);
    preparar();
    el.addEventListener("pointermove", mover);
    el.addEventListener("pointerleave", soltar);
    el.addEventListener("touchmove", tocar, { passive: true });
    el.addEventListener("touchend", soltar, { passive: true });
    box.addEventListener("click", alternar);
    const arrancar = () => {
      construir();
      setTimeout(demo, 500);
    };
    if (document.documentElement.dataset.intro === "fin") arrancar();
    else window.addEventListener("intro:fin", arrancar, { once: true });
    return () => {
      cancelAnimationFrame(raf);
      img.style.visibility = "";
      io.disconnect();
      ro.disconnect();
      img.removeEventListener("load", preparar);
      el.removeEventListener("pointermove", mover);
      el.removeEventListener("pointerleave", soltar);
      el.removeEventListener("touchmove", tocar);
      el.removeEventListener("touchend", soltar);
      box.removeEventListener("click", alternar);
      window.removeEventListener("intro:fin", arrancar);
    };
  }, [src]);

  return (
    <section ref={sec} id="portada" data-capitulo="portada" className="portada" aria-labelledby="portada-titulo">
      <h1 id="portada-titulo" className="portada-nombre f-display">
        <span className="portada-peter" aria-hidden>Peter</span>
        <span className="sr-only">Peter Parker, Queens</span>
      </h1>
      <div ref={caja} className="portada-figura" style={{ aspectRatio: `${FOTO.w} / ${FOTO.h}` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={foto} src={src} alt="Retrato de Peter Parker sin máscara" width={FOTO.w} height={FOTO.h} fetchPriority="high" onError={() => setSrc(FOTO.marcador)} draggable={false} />
        <canvas ref={lienzo} aria-hidden />
      </div>
      <p className="portada-parker f-display" aria-hidden>Parker</p>
      <div className="portada-pie">
        <p className="portada-linea">Fotógrafo por libre. Vecino de Queens. Llego tarde a casi todo.</p>
        <p className={`portada-pista f-mano ${pintado ? "hecho" : ""}`}>
          <span className="solo-raton">Pasa el ratón por mi cara</span>
          <span className="solo-dedo">Desliza el dedo por mi cara</span>
        </p>
      </div>
      <p className="portada-baja" aria-hidden>Baja</p>
    </section>
  );
}
