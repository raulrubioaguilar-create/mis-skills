"use client";
import { useEffect, useState } from "react";
import { reducido } from "./Motor";

const fin = () => {
  document.documentElement.dataset.intro = "fin";
  window.dispatchEvent(new Event("intro:fin"));
};

/** Telón rojo: se dibuja el diafragma y se abre en círculo. Una vez por sesión, menos de 2 s. */
export default function Intro() {
  const [estado, setEstado] = useState<"on" | "sale" | "off">("on");

  useEffect(() => {
    let visto = false;
    try {
      visto = sessionStorage.getItem("intro") === "1";
      sessionStorage.setItem("intro", "1");
    } catch {}
    if (visto || reducido()) {
      setEstado("off");
      setTimeout(fin, 0);
      return;
    }
    document.documentElement.style.overflow = "hidden";
    const a = setTimeout(() => setEstado("sale"), 1050);
    const b = setTimeout(() => {
      setEstado("off");
      document.documentElement.style.overflow = "";
      fin();
    }, 1650);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
      document.documentElement.style.overflow = "";
    };
  }, []);

  if (estado === "off") return null;
  return (
    <div className={`intro ${estado === "sale" ? "sale" : ""}`} aria-hidden>
      <svg viewBox="-60 -60 120 120" className="intro-marca">
        <circle r="46" />
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const t = (i / 6) * Math.PI * 2;
          return <line key={i} x1={Math.cos(t) * 46} y1={Math.sin(t) * 46} x2={Math.cos(t + 2.1) * 19} y2={Math.sin(t + 2.1) * 19} style={{ animationDelay: `${0.25 + i * 0.06}s` }} />;
        })}
      </svg>
      <p className="intro-texto f-display">Queens · 2:14</p>
    </div>
  );
}
