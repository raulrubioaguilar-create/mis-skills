"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Ciudad from "./Ciudad";
import Escena from "./Escena";
import Fotos from "./Fotos";
import DobleVida from "./DobleVida";
import Trajes from "./Trajes";
import Cierre from "./Cierre";
import { CAMA_PLANOS, ESCRITORIO, MOCHILA_PLANOS, PARADAS } from "@/content/datos";
import { scrollToId } from "./Motor";

const NOCHE = "#0b0d12";
const CUARTO = "#232523";
const PAPEL = "#f1ece3";

// lo que hay dentro de cada parada: su escena de cámara y su capítulo
const PARTES: Record<string, ReactNode> = {
  escritorio: (
    <>
      <Escena id="escritorio" capitulo="escritorio" planos={ESCRITORIO} colorEntrada={CUARTO} colorSalida={NOCHE} etiqueta="Mi escritorio" />
      <Fotos />
    </>
  ),
  cama: (
    <>
      <Escena id="cama" capitulo="cama" planos={CAMA_PLANOS} colorSalida={NOCHE} etiqueta="Mi cama" />
      <DobleVida />
    </>
  ),
  mochila: (
    <>
      <Escena id="mochila" capitulo="mochila" planos={MOCHILA_PLANOS} colorSalida={PAPEL} etiqueta="La mochila" />
      <Trajes />
    </>
  ),
  cierre: <Cierre />,
};

/**
 * La ciudad y, debajo, solo la parte de la parada en la que has entrado. Mientras está abierta, la ciudad se pliega;
 * al volver, la parte se desmonta y Spider-Man sigue. Cualquier `pp:ir`, `pp:volver` o `pp:reiniciar` la cierra.
 */
export default function Recorrido() {
  const [abierto, setAbierto] = useState<string | null>(null);

  useEffect(() => {
    const cerrar = () => setAbierto(null);
    const eventos = ["pp:ir", "pp:volver", "pp:reiniciar"];
    eventos.forEach((ev) => addEventListener(ev, cerrar));
    return () => eventos.forEach((ev) => removeEventListener(ev, cerrar));
  }, []);

  // recién montada (o desmontada): recalcular las escenas y, si se ha abierto, bajar a ella
  useEffect(() => {
    ScrollTrigger.refresh();
    if (!abierto) return;
    const r = requestAnimationFrame(() => scrollToId(abierto));
    return () => cancelAnimationFrame(r);
  }, [abierto]);

  const k = abierto ? PARADAS.findIndex((p) => p.id === abierto) : -1;
  const volver = () =>
    abierto === "cierre"
      ? dispatchEvent(new Event("pp:reiniciar")) // otra vuelta desde Times Square
      : dispatchEvent(new CustomEvent("pp:ir", { detail: k + 1 })); // sigue hacia la siguiente parada

  return (
    <>
      <Ciudad plegada={abierto !== null} onEntrar={(i) => setAbierto(PARADAS[i].id)} />
      {abierto && (
        <div key={abierto} className="capitulo-abierto">
          {PARTES[abierto]}
          <div className="volver-ciudad">
            <button onClick={volver} className="f-display">
              {abierto === "cierre" ? "Otra vuelta por la ciudad" : "Volver a la ciudad"} <span aria-hidden>↑</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
