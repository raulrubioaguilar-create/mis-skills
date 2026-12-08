"use client";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Ciudad from "./Ciudad";
import Escena from "./Escena";
import Fotos from "./Fotos";
import DobleVida from "./DobleVida";
import Trajes from "./Trajes";
import Tienda from "./Tienda";
import Cierre from "./Cierre";
import { CAMA_PLANOS, COLGADOR_PLANOS, ESCRITORIO, MOCHILA_PLANOS } from "@/content/datos";
import { ZONAS } from "@/lib/vuelo";
import { scrollToId } from "./Motor";

const NOCHE = "#0b0d12";
const CUARTO = "#232523";
const PAPEL = "#f1ece3";

// lo que hay dentro de cada zona: su escena de cámara y su capítulo
const CAPITULOS: Record<string, ReactNode> = {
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
  colgador: (
    <>
      <Escena id="colgador" capitulo="colgador" planos={COLGADOR_PLANOS} colorSalida={PAPEL} etiqueta="El colgador" />
      <Tienda />
    </>
  ),
  cierre: <Cierre />,
};

/**
 * La ciudad y, debajo, solo el capítulo de la zona en la que has entrado: se monta al entrar y se desmonta
 * al volver a la ciudad. El índice abre cualquiera con el evento `pp:abrir` (y deja la ciudad en su zona).
 */
export default function Recorrido() {
  const [abierto, setAbierto] = useState<string | null>(null);
  const caja = useRef<HTMLDivElement>(null);

  const abrir = useCallback((id: string, desdeFuera = false) => {
    const k = ZONAS.findIndex((z) => z.id === id);
    if (k < 0) return;
    if (desdeFuera) window.dispatchEvent(new CustomEvent("pp:zona", { detail: k }));
    setAbierto(id);
  }, []);

  useEffect(() => {
    const f = (e: Event) => abrir((e as CustomEvent<string>).detail, true);
    window.addEventListener("pp:abrir", f);
    return () => window.removeEventListener("pp:abrir", f);
  }, [abrir]);

  // recién montado: recalcular las escenas y bajar a él. Y desmontarlo cuando se vuelve a la ciudad
  useEffect(() => {
    if (!abierto) return;
    ScrollTrigger.refresh();
    const r = requestAnimationFrame(() => scrollToId(abierto));
    // se cierra al volver a la ciudad: cuando, tras haberlo visto, queda entero por debajo de la pantalla
    let visto = false, mirar = 0;
    const comprobar = () => {
      mirar = 0;
      const top = caja.current?.getBoundingClientRect().top ?? 0;
      if (top < innerHeight - 2) visto = true;
      else if (visto) setAbierto(null);
    };
    const alMover = () => { if (!mirar) mirar = requestAnimationFrame(comprobar); };
    window.addEventListener("scroll", alMover, { passive: true });
    return () => {
      cancelAnimationFrame(r);
      cancelAnimationFrame(mirar);
      window.removeEventListener("scroll", alMover);
    };
  }, [abierto]);
  useEffect(() => {
    if (!abierto) ScrollTrigger.refresh();
  }, [abierto]);

  // la ciudad sabe dónde volver: a la parada de este capítulo, o al principio para otra vuelta
  const volver = (otraVuelta: boolean) => window.dispatchEvent(new Event(otraVuelta ? "pp:reiniciar" : "pp:volver"));
  const k = abierto ? ZONAS.findIndex((z) => z.id === abierto) : -1;

  return (
    <>
      <Ciudad onEntrar={(k) => abrir(ZONAS[k].id)} abierto={k < 0 ? null : k} onCerrar={() => setAbierto(null)} />
      {abierto && (
        <div ref={caja} key={abierto} className="capitulo-abierto">
          {CAPITULOS[abierto]}
          <div className="volver-ciudad">
            <button onClick={() => volver(abierto === "cierre")} className="f-display">
              {abierto === "cierre" ? "Otra vuelta por la ciudad" : "Volver a la ciudad"} <span aria-hidden>↑</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
