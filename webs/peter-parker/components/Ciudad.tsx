"use client";
import { useEffect, useRef, useState } from "react";
import { CASA, INICIO, PLANOS, TOTAL, ZONAS, enLaZona, inicial, irA, paso, tauZona, type Juego } from "@/lib/juego";
import { reducido } from "./Motor";
import type { Juego3D } from "./juego3d";

// lo que dice al entrar en cada plano
const TEXTOS = [
  ["Nueva York", "no duerme.", "Yo tampoco."],
  ["Abajo,", "el tráfico.", "Arriba, yo."],
  ["El puente,", "mi atajo", "a casa."],
  ["Queens.", "Mañana,", "examen."],
  ["Volver", "antes que", "la tía May."],
];
const plano = (tau: number) => INICIO.reduce((i, t0, k) => (tau >= t0 ? k : i), 0);

type Props = {
  /** Abre el capítulo de la zona `k` (lo monta debajo y baja hasta él). */
  onEntrar: (k: number) => void;
  /** Hay un capítulo abierto debajo: la rueda vuelve a ser scroll. */
  abierto: boolean;
};

/**
 * La ciudad es un juego: mantener pulsado (ratón, dedo, espacio o rueda) lanza la telaraña y le balancea;
 * soltar le suelta. Cuanto más rápido va, más rápido corre el vídeo real de fondo. En cada zona frena,
 * se queda colgado y deja entrar a su capítulo.
 */
export default function Ciudad({ onEntrar, abierto }: Props) {
  const sec = useRef<HTMLElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const barra = useRef<HTMLDivElement>(null);
  const marca = useRef<HTMLButtonElement>(null);
  const juego = useRef<Juego>(inicial());
  const abiertoRef = useRef(abierto);
  abiertoRef.current = abierto;
  const [zona, setZona] = useState<number | null>(null);
  const [proxima, setProxima] = useState(0);
  const [texto, setTexto] = useState<number | null>(null);
  const [ayuda, setAyuda] = useState<"empieza" | "red" | null>("empieza");
  const [estado, setEstado] = useState<"cargando" | "listo" | "sin-3d">("cargando");
  const [quieto, setQuieto] = useState(false);
  const pintarRef = useRef<() => void>(() => {});

  useEffect(() => {
    const el = sec.current!;
    const sinMovimiento = reducido();
    setQuieto(sinMovimiento);
    if (sinMovimiento) juego.current = enLaZona(0);
    const t0 = performance.now();
    let motor: Juego3D | null = null, cargando = false, visible = false, raf = 0, antes = 0;
    let pulsado = false, rueda = 0, hasta = 0, planoVisto = -1, desdePlano = 0;
    let vistos = { zona: -2, proxima: -1, plano: -1, ayuda: "" };

    const pintar = (ahora: number) => {
      raf = 0;
      if (!visible) { motor?.parar(); return; }
      const dt = antes ? Math.min(0.05, (ahora - antes) / 1000) : 0;
      antes = ahora;
      let j = juego.current;
      if (!sinMovimiento && motor) j = juego.current = paso(j, dt, pulsado || ahora < rueda);
      motor?.render(j, (ahora - t0) / 1000, sinMovimiento);

      // el interfaz: barra de ruta y marca de la próxima zona (a mano, sin pasar por React en cada fotograma)
      barra.current?.style.setProperty("--p", String(j.tau / TOTAL));
      const k = j.enZona ?? Math.min(j.siguiente, ZONAS.length - 1);
      const m = motor && (j.enZona !== null || tauZona(k) - j.tau < 6) ? motor.marca(k) : null;
      const b = marca.current;
      if (b) {
        b.style.visibility = m ? "visible" : "hidden";
        if (m) b.style.transform = `translate3d(${m[0] * el.clientWidth}px, ${m[1] * el.clientHeight}px, 0)`;
      }

      // y lo que cambia poco, por React
      // el texto de cada plano, unos segundos al entrar en él
      const pl = plano(j.tau);
      if (pl !== planoVisto) { planoVisto = pl; desdePlano = ahora; }
      const verTexto = j.enZona === null && ahora - desdePlano < 4200 ? pl : -1;
      const ay = j.red ? "red" : j.balanceos < 2 && j.enZona === null ? "empieza" : "";
      if (vistos.zona !== (j.enZona ?? -1)) setZona(j.enZona);
      if (vistos.proxima !== k) setProxima(k);
      if (vistos.plano !== verTexto) setTexto(verTexto < 0 ? null : verTexto);
      if (vistos.ayuda !== ay) setAyuda((ay || null) as typeof ayuda);
      vistos = { zona: j.enZona ?? -1, proxima: k, plano: verTexto, ayuda: ay };
      // con movimiento reducido no hay física: solo se pinta un rato tras cada cambio (lo que tarda el vídeo en saltar)
      if (!sinMovimiento || ahora < hasta) raf = requestAnimationFrame(pintar);
    };
    const despertar = () => {
      hasta = performance.now() + 3000;
      if (visible && !raf) { antes = 0; raf = requestAnimationFrame(pintar); }
    };
    pintarRef.current = despertar;

    // #depurar: las pruebas mueven el juego desde fuera
    if (location.hash === "#depurar")
      Object.assign(window, { __juego: { get: () => juego.current, poner: (x: Juego) => { juego.current = x; despertar(); }, enLaZona, irA, inicial } });

    const cerca = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || motor || cargando) return;
      cargando = true;
      import("./juego3d")
        .then(({ montar }) => montar(lienzo.current!))
        .then((m) => {
          motor = m;
          setEstado("listo");
          despertar();
        })
        .catch(() => setEstado("sin-3d")); // sin WebGL: quedan el póster y la ruta
    }, { rootMargin: "100% 0px" });
    cerca.observe(el);
    const enVista = new IntersectionObserver(([e]) => { visible = e.isIntersecting; despertar(); }, { threshold: 0.01 });
    enVista.observe(el);
    const medida = new ResizeObserver(() => { motor?.resize(); despertar(); });
    medida.observe(lienzo.current!);

    // mantener pulsado: ratón o dedo sobre la escena (no sobre sus botones), espacio, o la rueda hacia abajo
    const jugable = () => Math.abs(el.getBoundingClientRect().top) < 8 && !document.querySelector("dialog[open]");
    const pulsar = (e: PointerEvent) => {
      if (e.button > 0 || (e.target as HTMLElement).closest("button, a, .juego-tarjeta, .juego-ruta")) return;
      pulsado = true;
      el.setPointerCapture?.(e.pointerId);
    };
    const soltar = () => { pulsado = false; };
    const tecla = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !jugable() || (e.target as HTMLElement).closest("button, a, input, textarea")) return;
      e.preventDefault();
      pulsado = e.type === "keydown";
    };
    const girar = (e: WheelEvent) => {
      if (abiertoRef.current || e.deltaY <= 0 || !jugable()) return;
      rueda = performance.now() + 260;
    };
    if (!sinMovimiento) {
      el.addEventListener("pointerdown", pulsar);
      el.addEventListener("pointerup", soltar);
      el.addEventListener("pointercancel", soltar);
      window.addEventListener("keydown", tecla);
      window.addEventListener("keyup", tecla);
      window.addEventListener("wheel", girar, { passive: true });
      window.addEventListener("blur", soltar);
    }
    const aZona = (e: Event) => { juego.current = enLaZona((e as CustomEvent<number>).detail); despertar(); };
    const reiniciar = () => { juego.current = sinMovimiento ? enLaZona(0) : inicial(); despertar(); };
    window.addEventListener("pp:zona", aZona);
    window.addEventListener("pp:reiniciar", reiniciar);

    return () => {
      cancelAnimationFrame(raf);
      cerca.disconnect();
      enVista.disconnect();
      medida.disconnect();
      el.removeEventListener("pointerdown", pulsar);
      el.removeEventListener("pointerup", soltar);
      el.removeEventListener("pointercancel", soltar);
      window.removeEventListener("keydown", tecla);
      window.removeEventListener("keyup", tecla);
      window.removeEventListener("wheel", girar);
      window.removeEventListener("blur", soltar);
      window.removeEventListener("pp:zona", aZona);
      window.removeEventListener("pp:reiniciar", reiniciar);
      motor?.destroy();
    };
  }, []);

  /** Ir a una zona desde la ruta: balanceándose (o directo con movimiento reducido). */
  const ir = (k: number) => {
    juego.current = quieto ? enLaZona(k) : irA(juego.current, k);
    pintarRef.current();
  };
  const seguir = () => {
    const j = juego.current;
    if (j.enZona === CASA) {
      juego.current = quieto ? enLaZona(0) : inicial();
    } else if (quieto && j.enZona !== null) juego.current = enLaZona(j.enZona + 1);
    else juego.current = { ...j, enZona: null }; // pulsar le vuelve a lanzar
    pintarRef.current();
  };

  const z = zona === null ? null : ZONAS[zona];
  return (
    <section ref={sec} id="edificio" data-capitulo="edificio" className={`escena ciudad ${estado}`} aria-label="Mi barrio: cruzando Nueva York colgado de una telaraña">
      <h2 className="sr-only">Mi barrio</h2>
      <p className="sr-only">
        Un juego sobre vídeo real de Nueva York: mantén pulsado para lanzar la telaraña y balancearte de calle en
        calle, suelta para saltar. Por el camino hay cinco sitios; al llegar a cada uno puedes entrar. También
        puedes ir directo con los botones de la ruta.
      </p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ciudad-poster" src={`img/ciudad/${PLANOS[0].id}.webp`} alt="" aria-hidden draggable={false} />
      <canvas ref={lienzo} className="escena-lienzo" aria-hidden />

      {TEXTOS.map((lineas, j) => (
        <div key={j} className={`cine-texto ${texto === j ? "activo" : ""}`} aria-hidden>
          {lineas.map((ln, n) => (
            <span key={n} className="cine-linea" style={{ "--n": n } as React.CSSProperties}>
              <span className={`cine-banda ${n % 2 ? "marina" : ""}`} />
              <span className="cine-palabra f-display">{ln}</span>
            </span>
          ))}
        </div>
      ))}

      <button ref={marca} className="juego-marca" onClick={() => (zona === proxima ? onEntrar(proxima) : ir(proxima))} aria-label={`${zona === proxima ? "Entrar" : "Ir"}: ${ZONAS[proxima].titulo}`} tabIndex={-1}>
        <span className="hotspot-anillo" aria-hidden />
        <span className="juego-marca-texto">{ZONAS[proxima].titulo}</span>
      </button>

      <p className={`juego-ayuda ${ayuda && !z ? "ver" : ""}`} aria-live="polite">
        {estado === "cargando" ? "Cargando la ciudad…" : quieto ? "Elige un sitio en la ruta" : ayuda === "red" ? "¡Pulsa para volver a lanzar la telaraña!" : (
          <>
            <span className="solo-raton">Mantén pulsado (o la barra espaciadora) para lanzar la telaraña. Suelta para saltar.</span>
            <span className="solo-dedo">Mantén el dedo para lanzar la telaraña. Suelta para saltar.</span>
          </>
        )}
      </p>

      {z && (
        <div className="juego-tarjeta" role="group" aria-label={`Has llegado: ${z.titulo}`} key={zona}>
          <p className="juego-lugar">{z.lugar}</p>
          <h3 className="f-display">{z.titulo}</h3>
          <div className="juego-botones">
            <button className="juego-entrar" onClick={() => onEntrar(zona!)} autoFocus={false}>Entrar</button>
            <button className="juego-seguir" onClick={seguir}>{zona === CASA ? "Otra vuelta" : quieto ? "Siguiente sitio" : (
              <>
                <span className="solo-raton">Seguir balanceándome</span>
                <span className="solo-dedo">Seguir</span>
              </>
            )}</button>
          </div>
        </div>
      )}

      <nav ref={barra} className="juego-ruta" aria-label="La ruta">
        <div className="juego-ruta-linea" aria-hidden><div /></div>
        <ol>
          {ZONAS.map((zz, k) => (
            <li key={zz.id} style={{ left: `${(tauZona(k) / TOTAL) * 100}%` }}>
              <button onClick={() => (zona === k ? onEntrar(k) : ir(k))} aria-current={zona === k ? "location" : undefined} className={k < proxima || zona === k ? "hecha" : ""}>
                <span className="juego-ruta-punto" aria-hidden />
                <span className="juego-ruta-nombre">{zz.titulo}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <div className="franja franja-arriba" aria-hidden />
      <div className="franja franja-abajo" aria-hidden />
    </section>
  );
}
