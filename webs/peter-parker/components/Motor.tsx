"use client";
import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

let lenis: Lenis | null = null;

export const reducido = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Salta al principio de una sección (o al punto `extra` × alto de pantalla dentro de ella). */
export function scrollToId(id: string, extra = 0) {
  const el = document.getElementById(id);
  if (!el) return;
  const box = el.parentElement?.classList.contains("pista") ? el.parentElement : el;
  const y = box.getBoundingClientRect().top + window.scrollY + extra * window.innerHeight;
  if (lenis) {
    lenis.resize(); // la página puede haber crecido (un capítulo recién montado)
    lenis.scrollTo(y, { duration: 1.6 });
  } else window.scrollTo({ top: y, behavior: reducido() ? "auto" : "smooth" });
}

/** Lenis solo con ratón; en táctil, scroll nativo (Safari de iOS lo agradece). */
export default function Motor() {
  useEffect(() => {
    if (!reducido() && window.matchMedia("(pointer: fine)").matches) {
      lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
      lenis.on("scroll", ScrollTrigger.update);
      const tick = (t: number) => lenis?.raf(t * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      return () => {
        gsap.ticker.remove(tick);
        lenis?.destroy();
        lenis = null;
      };
    }
  }, []);

  useEffect(() => {
    // las fotos tardan en llegar: recalcular los pines cuando la página entera ha cargado
    const refrescar = () => ScrollTrigger.refresh();
    window.addEventListener("load", refrescar);
    const t = setTimeout(refrescar, 600);
    return () => {
      window.removeEventListener("load", refrescar);
      clearTimeout(t);
    };
  }, []);
  return null;
}
