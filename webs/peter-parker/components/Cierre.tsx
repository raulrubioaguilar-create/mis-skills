"use client";
import { useEffect, useRef } from "react";
import { AVISO, CREDITOS } from "@/content/datos";

/** Lluvia en la ventana, la firma que se escribe sola y la última frase. */
export default function Cierre() {
  const sec = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = sec.current!;
    const io = new IntersectionObserver(([en]) => en.isIntersecting && el.classList.add("visto"), { threshold: 0.45 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={sec} id="cierre" data-capitulo="cierre" className="cierre" aria-labelledby="cierre-titulo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="cierre-fondo" src="img/cierre-lluvia.webp" alt="" width={1800} height={2700} loading="lazy" decoding="async" />
      <div className="cierre-centro">
        <h2 id="cierre-titulo" className="cierre-frase f-display">
          Si ves algo cruzar tu ventana a las 2:14, saluda.
        </h2>
        <svg className="firma" viewBox="0 0 640 200" role="img" aria-label="Firma: Peter Parker">
          <text x="320" y="132" textAnchor="middle">Peter Parker</text>
        </svg>
        <p className="cierre-pd f-mano">P. D.: no le digas nada a la tía May.</p>
      </div>
      <footer className="pie">
        <p>{AVISO}</p>
        <p>{CREDITOS}</p>
      </footer>
    </section>
  );
}
