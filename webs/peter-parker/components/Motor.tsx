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

const suave = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
let parar: (() => void) | null = null;

/**
 * Lleva el scroll hasta `y` en `duracion` s (0: de golpe). Lo corta cualquier gesto del usuario.
 * `alAcabar` solo se llama si llega.
 */
export function deslizar(y: number, duracion: number, alAcabar?: () => void) {
  parar?.();
  if (duracion <= 0) {
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
    alAcabar?.();
    return;
  }
  if (lenis) {
    lenis.scrollTo(y, { duration: duracion, easing: suave, lerp: 0, force: true, onComplete: () => alAcabar?.() }); // sin lerp: si no, ignora la duración
    return;
  }
  // sin Lenis (táctil): a mano, fotograma a fotograma
  const y0 = window.scrollY, t0 = performance.now();
  let raf = 0;
  const cortar = () => {
    cancelAnimationFrame(raf);
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach((ev) => window.removeEventListener(ev, cortar));
    if (parar === cortar) parar = null;
  };
  const paso = (ahora: number) => {
    const u = Math.min(1, (ahora - t0) / (duracion * 1000));
    window.scrollTo(0, y0 + (y - y0) * suave(u));
    if (u < 1) raf = requestAnimationFrame(paso);
    else { cortar(); alAcabar?.(); }
  };
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach((ev) => window.addEventListener(ev, cortar, { passive: true }));
  parar = cortar;
  raf = requestAnimationFrame(paso);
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
