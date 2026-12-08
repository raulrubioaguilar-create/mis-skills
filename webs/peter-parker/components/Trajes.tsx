"use client";
import { useState } from "react";
import { TRAJES } from "@/content/datos";
import Mascara from "./Mascara";

/** Rejilla de máscaras: con ratón se inclinan hacia el puntero y les pasa un brillo; con el dedo se encienden al tocar. */
export default function Trajes() {
  const [encendida, setEncendida] = useState<string | null>(null);

  const inclinar = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--rx", `${(0.5 - y) * 12}deg`);
    el.style.setProperty("--ry", `${(x - 0.5) * 14}deg`);
    el.style.setProperty("--bx", `${x * 100}%`);
    el.style.setProperty("--by", `${y * 100}%`);
  };
  const soltar = (e: React.PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  return (
    <section id="trajes" data-capitulo="mochila" className="trajes" aria-labelledby="trajes-titulo">
      <div className="trajes-cabeza">
        <h2 id="trajes-titulo" className="f-display">Mis trajes</h2>
        <p>Seis versiones en seis años. Todas cosidas, descosidas y vueltas a coser en esta habitación.</p>
      </div>
      <ul className="trajes-rejilla">
        {TRAJES.map((t) => (
          <li key={t.v}>
            <button
              className={`traje ${encendida === t.v ? "encendida" : ""}`}
              onPointerMove={inclinar}
              onPointerLeave={soltar}
              onClick={() => setEncendida((v) => (v === t.v ? null : t.v))}
              aria-pressed={encendida === t.v}
            >
              <span className="traje-foto">
                <Mascara v={t.v} />
                <span className="traje-brillo" aria-hidden />
              </span>
              <span className="traje-nombre f-display">{t.nombre}</span>
              <span className="traje-ano">{t.ano}</span>
              <span className="traje-linea">{t.linea}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
