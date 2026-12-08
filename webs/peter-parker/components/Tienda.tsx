"use client";
import { useRef, useState } from "react";
import { TIENDA } from "@/content/datos";

/** Diafragma de cámara: la marca de la tienda (diseño propio). */
function Diafragma({ color = "#d63028" }: { color?: string }) {
  return (
    <g stroke={color} fill="none" strokeLinecap="round">
      <circle r="46" strokeWidth="7" />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const t = (i / 6) * Math.PI * 2;
        return <line key={i} x1={Math.cos(t) * 46} y1={Math.sin(t) * 46} x2={Math.cos(t + 2.1) * 19} y2={Math.sin(t + 2.1) * 19} strokeWidth="5" />;
      })}
    </g>
  );
}

const GRAFICO: Record<string, React.ReactNode> = {
  sudadera: (
    <svg viewBox="0 0 220 160">
      <g transform="translate(110 58) scale(.62)"><Diafragma /></g>
      <text x="110" y="140" textAnchor="middle" className="g-texto">VECINO AMABLE</text>
    </svg>
  ),
  gorra: (
    <svg viewBox="0 0 220 110">
      <text x="110" y="82" textAnchor="middle" className="g-hora">2:14</text>
    </svg>
  ),
  bolsa: (
    <svg viewBox="0 0 220 200">
      <g transform="translate(110 70) scale(.9)"><Diafragma color="#1f2a4d" /></g>
      <text x="110" y="168" textAnchor="middle" className="g-texto">FOTOS PARKER</text>
      <text x="110" y="190" textAnchor="middle" className="g-sub">QUEENS · DESDE 2016</text>
    </svg>
  ),
};

/** Tres productos de exposición. Nada se compra: el botón lo dice al pulsarlo. */
export default function Tienda() {
  const [tallas, setTallas] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState("");
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);

  const avisar = (nombre: string) => {
    setAviso(`${nombre}: es de exposición, aquí no se vende nada.`);
    clearTimeout(t.current);
    t.current = setTimeout(() => setAviso(""), 3200);
  };

  return (
    <section id="tienda" data-capitulo="colgador" className="tienda" aria-labelledby="tienda-titulo">
      <div className="tienda-cabeza">
        <h2 id="tienda-titulo" className="f-display">Mi tienda</h2>
        <p>Idea de Ned. Tienda de exposición: se mira, se elige talla y no se compra nada.</p>
      </div>
      <ul className="tienda-rejilla">
        {TIENDA.map((p) => (
          <li key={p.id} className="producto">
            <div className="producto-foto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.foto} alt={p.alt} width={1200} height={1500} loading="lazy" decoding="async" />
              <div
                className="producto-grafico"
                style={{ left: `${p.grafico.x * 100}%`, top: `${p.grafico.y * 100}%`, width: `${p.grafico.w * 100}%` }}
                aria-hidden
              >
                {GRAFICO[p.id]}
              </div>
            </div>
            <div className="producto-datos">
              <h3 className="f-display">{p.nombre}</h3>
              <p className="producto-precio">{p.precio}</p>
            </div>
            <p className="producto-texto">{p.texto}</p>
            <fieldset className="producto-tallas">
              <legend className="sr-only">Talla de {p.nombre}</legend>
              {p.tallas.map((ta) => (
                <label key={ta}>
                  <input type="radio" name={`talla-${p.id}`} value={ta} checked={(tallas[p.id] ?? p.tallas[0]) === ta} onChange={() => setTallas((s) => ({ ...s, [p.id]: ta }))} />
                  <span>{ta}</span>
                </label>
              ))}
            </fieldset>
            <button className="producto-boton" onClick={() => avisar(p.nombre)}>
              Lo quiero
            </button>
          </li>
        ))}
      </ul>
      <p className={`aviso ${aviso ? "visible" : ""}`} role="status" aria-live="polite">
        {aviso}
      </p>
    </section>
  );
}
