"use client";
import { useEffect, useRef, useState } from "react";
import { DOBLE, RETRATO } from "@/content/datos";
import { buildSuit } from "@/lib/suit";
import { reducido } from "./Motor";

/** El mismo retrato de día y de noche; un separador que se arrastra decide cuánto de cada uno. */
export default function DobleVida() {
  const caja = useRef<HTMLDivElement>(null);
  const foto = useRef<HTMLImageElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [src, setSrc] = useState(RETRATO.src);
  const [pos, setPos] = useState(50);
  const arrastrando = useRef(false);

  // el traje se pinta una vez sobre el retrato, a la resolución de la caja
  useEffect(() => {
    const img = foto.current!;
    const cv = lienzo.current!;
    // el traje tarda unas décimas: se calcula al acercarse la sección y solo si cambia el tamaño
    let cerca = false;
    const pintar = () => {
      if (!cerca || !img.complete || !img.naturalWidth) return;
      const r = cv.getBoundingClientRect();
      const w = Math.round(r.width * Math.min(window.devicePixelRatio || 1, 1.5));
      const h = Math.round((w * RETRATO.h) / RETRATO.w);
      if (cv.width === w && cv.height === h) return;
      cv.width = w;
      cv.height = h;
      cv.getContext("2d")!.drawImage(buildSuit(img, RETRATO.cara, w, h), 0, 0);
    };
    img.addEventListener("load", pintar);
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      cerca = true;
      pintar();
    }, { rootMargin: "100% 0px" });
    io.observe(cv);
    const ro = new ResizeObserver(pintar);
    ro.observe(cv);
    return () => {
      img.removeEventListener("load", pintar);
      io.disconnect();
      ro.disconnect();
    };
  }, [src]);

  // una pista al entrar: el separador se mueve solo una vez
  useEffect(() => {
    if (reducido()) return;
    const el = caja.current!;
    const io = new IntersectionObserver(([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const paso = () => {
        if (arrastrando.current) return;
        const u = Math.min((performance.now() - t0) / 1600, 1);
        setPos(50 - Math.sin(u * Math.PI * 2) * 14 * (1 - u));
        if (u < 1) requestAnimationFrame(paso);
      };
      requestAnimationFrame(paso);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const mover = (clientX: number) => {
    const r = caja.current!.getBoundingClientRect();
    setPos(Math.min(Math.max(((clientX - r.left) / r.width) * 100, 0), 100));
  };
  const tecla = (e: React.KeyboardEvent) => {
    const d = { ArrowLeft: -5, ArrowRight: 5, Home: -100, End: 100 }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    setPos((p) => Math.min(Math.max(p + d, 0), 100));
  };

  return (
    <section id="doble" data-capitulo="cama" className="doble" aria-labelledby="doble-titulo">
      <h2 id="doble-titulo" className="doble-titulo f-display">Con y sin máscara</h2>
      <div
        ref={caja}
        className="doble-caja"
        onPointerDown={(e) => {
          arrastrando.current = true;
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          mover(e.clientX);
        }}
        onPointerMove={(e) => arrastrando.current && mover(e.clientX)}
        onPointerUp={() => (arrastrando.current = false)}
        onPointerCancel={() => (arrastrando.current = false)}
      >
        <div className="doble-lado doble-dia">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img ref={foto} src={src} alt={DOBLE.sin.alt} width={RETRATO.w} height={RETRATO.h} loading="lazy" onError={() => setSrc(RETRATO.marcador)} draggable={false} />
        </div>
        <div className="doble-lado doble-noche" style={{ clipPath: `inset(0 0 0 ${pos}%)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="doble-ciudad" src="img/barrio-puente.webp" alt="" width={2560} height={1707} loading="lazy" decoding="async" draggable={false} />
          <canvas ref={lienzo} role="img" aria-label={DOBLE.con.alt} />
        </div>
        <p className="doble-nota doble-nota-dia" style={{ opacity: pos > 18 ? 1 : 0 }}>
          <span className="f-mano">{DOBLE.sin.hora}</span>
          {DOBLE.sin.que}
        </p>
        <p className="doble-nota doble-nota-noche" style={{ opacity: pos < 82 ? 1 : 0 }}>
          <span className="f-mano">{DOBLE.con.hora}</span>
          {DOBLE.con.que}
        </p>
        <div
          className="doble-separador"
          style={{ left: `${pos}%` }}
          role="slider"
          tabIndex={0}
          aria-label="Cuánto se ve de cada vida"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos)}
          aria-valuetext={`${Math.round(100 - pos)} % con máscara`}
          onKeyDown={tecla}
        >
          <span aria-hidden>‹ ›</span>
        </div>
      </div>
      <p className="doble-pista">Arrastra la línea</p>
    </section>
  );
}
