"use client";
import { useEffect, useRef, useState } from "react";
import { CAPITULOS, PARADAS } from "@/content/datos";
import { scrollToId } from "./Motor";

/** Línea de progreso, capítulo actual, botón de volver siempre a mano e índice. */
export default function Chrome() {
  const barra = useRef<HTMLDivElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const [cap, setCap] = useState(0);

  useEffect(() => {
    let raf = 0;
    const medir = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (barra.current) barra.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
      let actual = "portada";
      document.querySelectorAll<HTMLElement>("[data-capitulo]").forEach((s) => {
        if (s.getBoundingClientRect().top <= window.innerHeight * 0.5) actual = s.dataset.capitulo!;
      });
      setCap(Math.max(0, CAPITULOS.findIndex((c) => c.id === actual)));
    };
    const pedir = () => {
      if (!raf) raf = requestAnimationFrame(medir);
    };
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    medir();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
    };
  }, []);

  // a las partes se llega balanceándose: se pide a la ciudad que vaya a su parada. A la portada o a la ciudad, se
  // cierra la parte abierta (la ciudad vuelve a ocupar sitio) y se baja o se sube hasta allí
  const ir = (id: string) => {
    dialogo.current?.close();
    const k = PARADAS.findIndex((p) => p.id === id);
    if (k >= 0) return void dispatchEvent(new CustomEvent("pp:ir", { detail: k }));
    dispatchEvent(new Event("pp:volver"));
    requestAnimationFrame(() => requestAnimationFrame(() => scrollToId(id)));
  };
  // dentro de una parte, «Atrás» vuelve a la ciudad en esa parada; en la ciudad, a la portada
  const enParte = PARADAS.some((p) => p.id === CAPITULOS[cap].id);

  return (
    <>
      <a href="#cierre" className="saltar" onClick={(e) => { e.preventDefault(); ir("cierre"); }}>
        Saltar al final
      </a>
      <div className="progreso" aria-hidden>
        <div ref={barra} />
      </div>
      <header className="chrome">
        <button className="chrome-volver" onClick={() => ir(enParte ? "edificio" : "portada")} disabled={cap === 0}>
          <span aria-hidden>←</span> Atrás
        </button>
        <p className="chrome-cap" aria-live="polite">
          <span className="chrome-num">{cap + 1}/{CAPITULOS.length}</span> {CAPITULOS[cap].titulo}
        </p>
        <button className="chrome-indice" onClick={() => dialogo.current?.showModal()}>
          Índice
        </button>
      </header>
      <dialog ref={dialogo} className="indice" aria-label="Índice" onClick={(e) => e.target === dialogo.current && dialogo.current.close()}>
        <div className="indice-caja">
          <button className="indice-cerrar" onClick={() => dialogo.current?.close()} aria-label="Cerrar el índice">×</button>
          <ol>
            {CAPITULOS.map((c, i) => (
              <li key={c.id}>
                <button onClick={() => ir(c.id)} aria-current={i === cap ? "true" : undefined}>
                  <span className="f-display">{c.titulo}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </dialog>
    </>
  );
}
