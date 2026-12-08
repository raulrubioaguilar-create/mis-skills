"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { FOTOS } from "@/content/datos";
import { smooth } from "@/lib/timeline";
import { reducido } from "./Motor";

const PROF = 1100; // px de profundidad entre foto y foto
const SITIO = [
  { x: -0.2, y: -0.06, r: -4 },
  { x: 0.22, y: 0.05, r: 3 },
  { x: -0.16, y: 0.08, r: 2 },
  { x: 0.2, y: -0.07, r: -3 },
  { x: -0.04, y: 0.02, r: 1.5 },
];

/** Galería en 3D con CSS: la cámara avanza entre las fotos con el scroll. */
export default function Fotos() {
  const sec = useRef<HTMLElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    if (reducido()) {
      pista.current!.style.height = "auto";
      return;
    }
    const el = sec.current!;
    el.classList.add("en-3d");
    const n = FOTOS.length;
    const pintar = (p: number) => {
      const cam = p * (n - 0.35) * PROF;
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      items.current.forEach((it, i) => {
        if (!it) return;
        const z = -i * PROF + cam - 250;
        const s = SITIO[i % SITIO.length];
        // aparece de lejos, se queda nítida delante y se desvanece al pasar por la cámara
        const o = smooth((z + 3 * PROF) / PROF) * (1 - smooth((z - 120) / 380));
        it.style.opacity = String(o);
        it.style.visibility = o < 0.01 ? "hidden" : "visible";
        it.style.transform = `translate3d(${s.x * vw}px, ${s.y * vh}px, ${z}px) rotate(${s.r}deg)`;
      });
    };
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: pista.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (st) => pintar(st.progress),
        onRefresh: (st) => pintar(st.progress),
      });
    }, el);
    pintar(0);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={pista} className="pista" style={{ height: `calc(${FOTOS.length * 90}vh + 100svh)` }}>
    <section ref={sec} id="fotos" data-capitulo="escritorio" className="fotos" aria-labelledby="fotos-titulo">
      <h2 id="fotos-titulo" className="fotos-titulo f-display">Mis fotos</h2>
      <div className="fotos-escena">
        {FOTOS.map((f, i) => (
          <figure key={f.src} ref={(r) => { items.current[i] = r; }} className="foto" style={{ ["--ar" as string]: `${f.w} / ${f.h}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.src} alt={f.alt} width={f.w} height={f.h} loading="lazy" decoding="async" />
            <figcaption className="f-mano">{f.pie}</figcaption>
          </figure>
        ))}
      </div>
    </section>
    </div>
  );
}
