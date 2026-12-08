"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { smooth } from "@/lib/timeline";
import { reducido } from "./Motor";
import type { Ciudad3D } from "./ciudad3d";
import type { Toma } from "@/lib/ruta";

// el texto que aparece por el camino, en tramos del recorrido (0–1)
const TEXTOS = [
  { de: 0.025, a: 0.14, lineas: ["Nueva York", "no duerme.", "Yo tampoco."] },
  { de: 0.27, a: 0.37, lineas: ["Abajo,", "el tráfico.", "Arriba, yo."] },
  { de: 0.5, a: 0.6, lineas: ["El puente,", "mi atajo", "a casa."] },
  { de: 0.765, a: 0.84, lineas: ["El instituto.", "Mañana,", "examen."] },
  { de: 0.885, a: 0.945, lineas: ["Volver", "antes que", "la tía May."] },
];
// con movimiento reducido, planos fijos (uno por texto) en vez de vuelo continuo
const PARADAS = TEXTOS.map((t) => (t.de + t.a) / 2);
const rango = (q: number, a: number, b: number) => smooth((q - a) / (b - a));

type Props = { desde: string; hasta: string };

export default function Ciudad({ desde, hasta }: Props) {
  const sec = useRef<HTMLElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const velo = useRef<HTMLDivElement>(null);
  const textos = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const el = sec.current!;
    const quieto = reducido();
    const t0 = performance.now();
    let motor: Ciudad3D | null = null;
    let cargando = false, visible = false, raf = 0, objetivo = 0, actual = 0;

    const letreros = (p: number) =>
      TEXTOS.forEach((t, j) => {
        const box = textos.current[j];
        if (!box) return;
        const q = (p - t.de) / (t.a - t.de);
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

    const pintar = () => {
      raf = 0;
      if (!visible) return;
      if (quieto) actual = objetivo < 0.03 || objetivo > 0.96 ? objetivo : PARADAS.reduce((a, b) => (Math.abs(b - objetivo) < Math.abs(a - objetivo) ? b : a));
      else {
        actual += (objetivo - actual) * 0.12;
        if (Math.abs(objetivo - actual) < 1e-5) actual = objetivo;
      }
      // #depurar: las pruebas fijan el punto y la cámara desde fuera
      const d = location.hash === "#depurar" ? (window as unknown as { __depurar?: { p: number; toma?: Toma } }).__depurar : undefined;
      if (d) actual = d.p;
      motor?.render(actual, quieto ? 0 : (performance.now() - t0) / 1000, d?.toma);
      // funde desde el color de la sección anterior y, al cruzar su ventana, al de la siguiente
      const v = velo.current!;
      v.style.background = actual < 0.5 ? desde : hasta;
      v.style.opacity = String(actual < 0.5 ? 1 - smooth(actual / 0.025) : smooth((actual - 0.975) / 0.022));
      letreros(actual);
      raf = requestAnimationFrame(pintar);
    };
    const despertar = () => { if (visible && !raf) raf = requestAnimationFrame(pintar); };

    const cerca = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || motor || cargando) return;
      cargando = true;
      import("./ciudad3d")
        .then(({ montar }) => {
          motor = montar(lienzo.current!);
          despertar();
        })
        .catch(() => el.classList.add("sin-3d")); // sin WebGL: se queda el color y los textos
    }, { rootMargin: "150% 0px" });
    cerca.observe(el);
    const enVista = new IntersectionObserver(([e]) => { visible = e.isIntersecting; despertar(); });
    enVista.observe(el);
    const medida = new ResizeObserver(() => motor?.resize());
    medida.observe(lienzo.current!);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: pista.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (st) => { objetivo = st.progress; despertar(); },
        onToggle: (st) => el.classList.toggle("activa", st.isActive),
        onRefresh: (st) => { actual = objetivo = st.progress; despertar(); },
      });
    }, el);

    return () => {
      cancelAnimationFrame(raf);
      cerca.disconnect();
      enVista.disconnect();
      medida.disconnect();
      ctx.revert();
      motor?.destroy();
    };
  }, [desde, hasta]);

  return (
    <div ref={pista} className="pista" style={{ height: "calc(1100vh + 100svh)" }}>
      <section ref={sec} id="barrio" data-capitulo="edificio" className="escena ciudad" style={{ background: desde }} aria-label="Mi barrio: cruzando Nueva York colgado de una telaraña">
        <h2 className="sr-only">Mi barrio</h2>
        <p className="sr-only">
          Una Nueva York en 3D al anochecer. Bajo de la aguja de un rascacielos de Midtown, cruzo las avenidas
          balanceándome entre las paredes, paso por debajo de las torres del puente, salto por las azoteas de
          Queens delante del instituto y entro en mi cuarto por la ventana.
        </p>
        <canvas ref={lienzo} className="escena-lienzo" aria-hidden />
        {TEXTOS.map((t, j) => (
          <div key={j} ref={(r) => { textos.current[j] = r; }} className="cine-texto" aria-hidden>
            {t.lineas.map((ln, n) => (
              <span key={n} className="cine-linea">
                <span className={`cine-banda ${n % 2 ? "marina" : ""}`} />
                <span className="cine-palabra f-display">{ln}</span>
              </span>
            ))}
          </div>
        ))}
        <div className="franja franja-arriba" aria-hidden />
        <div className="franja franja-abajo" aria-hidden />
        <div ref={velo} className="escena-velo" style={{ background: desde, opacity: 1 }} aria-hidden />
      </section>
    </div>
  );
}
