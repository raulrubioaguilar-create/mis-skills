"use client";
import { useEffect, useRef, useState } from "react";
import { CREDITO_MAPA, PARADAS } from "@/content/datos";
import { deslizar, reducido, scrollToId } from "./Motor";
import type { Aviso, CiudadViva } from "./balanceo";

type Props = {
  /** Con una parte abierta, la ciudad no ocupa sitio ni dibuja. */
  plegada: boolean;
  /** Abre la parte de la parada k. */
  onEntrar: (k: number) => void;
};

/**
 * La ciudad: Midtown en 3D, una pantalla entera. Spider-Man se balancea de parada en parada (solo, o con el dedo) y en
 * cada una se cuelga y enseña su tarjeta para entrar. Sin WebGL, una foto de la ciudad y las cuatro paradas como botones.
 */
export default function Ciudad({ plegada, onEntrar }: Props) {
  const sec = useRef<HTMLElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const entrar = useRef<HTMLButtonElement>(null);
  const viva = useRef<CiudadViva | null>(null);
  const plegadaRef = useRef(plegada);
  plegadaRef.current = plegada;
  const onEntrarRef = useRef(onEntrar);
  onEntrarRef.current = onEntrar;
  const [estado, setEstado] = useState<"cargando" | "listo" | "sin-3d">("cargando");
  const estadoRef = useRef(estado);
  estadoRef.current = estado;
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [ayuda, setAyuda] = useState<"espera" | "ver" | "fuera">("espera");
  const [tactil, setTactil] = useState(true);
  /** Tras elegir una parada en el índice: al llegar, el foco va a «Entrar». */
  const enfocar = useRef(false);
  /** Bajar a la ciudad cuando vuelva a ocupar sitio (después de cerrar la parte abierta). */
  const aLaCiudad = useRef(false);
  const vista = useRef({ visible: false, ratio: 0 });
  const aplicar = useRef(() => {});
  const [pedido, setPedido] = useState(0);

  useEffect(() => {
    const el = sec.current!;
    const esTactil = matchMedia("(pointer: coarse)").matches;
    setTactil(esTactil);
    let vivo = true;
    /** La parada pedida antes de que la ciudad acabe de cargar. */
    let pendiente: number | null = null;

    aplicar.current = () => {
      const v = viva.current, { visible, ratio } = vista.current;
      if (!v) return;
      const activa = visible && ratio >= 0.6 && !plegadaRef.current;
      if (visible && !plegadaRef.current) v.reanudar();
      else v.pausar();
      v.activa(activa);
      if (activa) setAyuda((a) => (a === "espera" ? "ver" : a));
    };

    // se carga cuando está a una pantalla de verse; la portada no espera por ella
    const tarde = setTimeout(() => setEstado((e) => (e === "cargando" ? "sin-3d" : e)), 20000);
    const cerca = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      cerca.disconnect();
      import("./balanceo")
        .then(({ arrancar }) => arrancar(lienzo.current!, { tactil: esTactil, reducido: reducido(), alAviso: setAviso }))
        .then((v) => {
          clearTimeout(tarde);
          if (!vivo) return v.destruir();
          viva.current = v;
          if (pendiente !== null) v.irA(pendiente);
          setEstado("listo");
          aplicar.current();
        })
        .catch(() => {
          clearTimeout(tarde);
          if (vivo) setEstado("sin-3d");
        });
    }, { rootMargin: "100% 0px" });
    cerca.observe(el);

    // solo dibuja si se ve; el teclado solo la maneja si llena casi toda la pantalla
    const enVista = new IntersectionObserver(([e]) => {
      vista.current = { visible: e.isIntersecting, ratio: e.intersectionRatio };
      aplicar.current();
    }, { threshold: [0, 0.6, 1] });
    enVista.observe(el);

    // a medio ver no se queda: encima de la ciudad el dedo no baja la página, así que se encaja sola
    let quieto = 0, dedo = false;
    const encajar = () => {
      if (dedo || plegadaRef.current) return;
      const r = el.getBoundingClientRect(), h = r.height || innerHeight;
      if (Math.abs(r.top) <= 2 || r.top >= innerHeight - 2 || r.bottom <= 2) return;
      const seVe = (Math.min(innerHeight, r.bottom) - Math.max(0, r.top)) / h;
      const y = seVe > 1 / 3 ? scrollY + r.top : r.top > 0 ? scrollY + r.top - innerHeight : scrollY + r.bottom;
      deslizar(y, reducido() ? 0 : 0.5);
    };
    const alScroll = () => { clearTimeout(quieto); quieto = window.setTimeout(encajar, 150); };
    const pone = () => { dedo = true; };
    const quita = () => { dedo = false; alScroll(); };
    addEventListener("scroll", alScroll, { passive: true });
    addEventListener("touchstart", pone, { passive: true });
    addEventListener("touchend", quita, { passive: true });
    addEventListener("touchcancel", quita, { passive: true });

    // desde fuera: el índice lleva balanceándose a una parada; el Cierre, a otra vuelta
    const ir = (e: Event) => {
      const k = (e as CustomEvent<number>).detail;
      // sin 3D no hay balanceo: se abre directa, después de que Recorrido cierre la que hubiera (escucha el mismo evento)
      if (estadoRef.current === "sin-3d") return queueMicrotask(() => onEntrarRef.current(k));
      if (viva.current) viva.current.irA(k);
      else pendiente = k;
      enfocar.current = true;
      aLaCiudad.current = true;
      setPedido((n) => n + 1);
    };
    const reiniciar = () => {
      viva.current?.reiniciar();
      pendiente = null;
      aLaCiudad.current = true;
      setPedido((n) => n + 1);
    };
    addEventListener("pp:ir", ir);
    addEventListener("pp:reiniciar", reiniciar);

    return () => {
      vivo = false;
      clearTimeout(tarde);
      clearTimeout(quieto);
      cerca.disconnect();
      enVista.disconnect();
      removeEventListener("scroll", alScroll);
      removeEventListener("touchstart", pone);
      removeEventListener("touchend", quita);
      removeEventListener("touchcancel", quita);
      removeEventListener("pp:ir", ir);
      removeEventListener("pp:reiniciar", reiniciar);
      viva.current?.destruir();
      viva.current = null;
    };
  }, []);

  // al plegarse o desplegarse: parar o seguir el dibujo; y, si se ha pedido, bajar a la ciudad
  useEffect(() => {
    aplicar.current();
    if (!plegada && aLaCiudad.current) {
      aLaCiudad.current = false;
      scrollToId("edificio");
    }
  }, [plegada, pedido]);

  // la ayuda se va sola a los 7 s de verse
  useEffect(() => {
    if (ayuda !== "ver") return;
    const t = setTimeout(() => setAyuda("fuera"), 7000);
    return () => clearTimeout(t);
  }, [ayuda]);

  const parado = !!aviso?.parado && estado === "listo";
  const k = aviso?.objetivo ?? 0;
  useEffect(() => {
    if (parado && enfocar.current) {
      enfocar.current = false;
      entrar.current?.focus({ preventScroll: true });
    }
  }, [parado, k]);

  const p = PARADAS[k];
  return (
    <section
      ref={sec}
      id="edificio"
      data-capitulo="edificio"
      className={`ciudad3d ${estado}`}
      hidden={plegada}
      aria-labelledby="ciudad-titulo"
      onPointerDown={() => setAyuda("fuera")}
    >
      <h2 id="ciudad-titulo" className="sr-only">Mi barrio</h2>
      <p className="sr-only">
        Nueva York en 3D: cruzo Midtown colgado de una telaraña, de Times Square al Empire State. Hay cuatro paradas; al
        llegar a cada una me quedo colgado y puedes entrar. Si no tocas nada voy solo. Con el teclado: espacio para la
        telaraña, A y D o las flechas para girar, W o la flecha arriba para una pirueta. El índice de arriba también te
        lleva a cualquier parada.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ciudad3d-poster" src="ciudad/poster.webp" alt="" aria-hidden draggable={false} />
      <canvas ref={lienzo} className="ciudad3d-lienzo" aria-hidden />

      {estado === "listo" && aviso && !aviso.parado && (
        <p className="ciudad3d-cartel" aria-hidden>
          <span>{p.titulo} · {aviso.distancia} m</span>
          {aviso.auto && <span className="ciudad3d-auto">Piloto automático</span>}
        </p>
      )}

      {estado === "listo" && (
        <p className={`ciudad3d-ayuda ${ayuda === "ver" && !parado ? "ver" : ""}`} aria-hidden>
          {tactil ? (
            <>Mantén el dedo: telaraña · Suelta: vuela<br />Desliza a los lados: gira · Hacia arriba: pirueta</>
          ) : (
            <>Mantén pulsado o espacio: telaraña · Suelta: vuela<br />Arrastra a los lados o A/D: gira · W: pirueta</>
          )}
        </p>
      )}

      {parado && (
        <div className="ciudad-tarjeta" role="group" aria-label={`Has llegado: ${p.titulo}`} key={k}>
          <p className="ciudad-lugar">{p.lugar}</p>
          <h3 className="f-display">{p.titulo}</h3>
          <div className="ciudad-botones">
            <button ref={entrar} className="ciudad-entrar" onClick={() => onEntrar(k)}>Entrar</button>
            {k < PARADAS.length - 1 && (
              <button className="ciudad-seguir" onClick={() => viva.current?.irA(k + 1)}>Seguir</button>
            )}
          </div>
        </div>
      )}

      {estado === "sin-3d" && (
        <nav className="ciudad3d-paradas" aria-label="Las paradas">
          <p>Aquí no se puede dibujar la ciudad en 3D. Elige una parada:</p>
          {PARADAS.map((pp, i) => (
            <button key={pp.id} onClick={() => onEntrar(i)}>
              <span>{pp.titulo}</span>
              <span className="ciudad3d-lugar">{pp.lugar}</span>
            </button>
          ))}
        </nav>
      )}

      <p className="ciudad3d-credito">{CREDITO_MAPA}</p>
    </section>
  );
}
