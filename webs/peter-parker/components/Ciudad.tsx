"use client";
import { useEffect, useRef, useState } from "react";
import { ARRANQUE, CASA, INICIO, PANTALLAS, PLANOS, ZONAS, enParada, finParada, paradaSiguiente, planoEn, sZona, tauDe, tauZona, zonaEn } from "@/lib/vuelo";
import { deslizar, reducido } from "./Motor";
import type { Vuelo3D } from "./vuelo3d";

// lo que dice al entrar en cada plano
const TEXTOS = [
  ["Nueva York", "desde arriba.", "Mi ciudad."],
  ["Abajo,", "el tráfico.", "Arriba, yo."],
  ["Calle", "a calle,", "sin pisarla."],
  ["El puente,", "mi atajo", "a casa."],
  ["Queens.", "Mañana,", "examen."],
  ["Volver", "antes que", "la tía May."],
];
/** Al soltar entre dos paradas sigue solo hasta la siguiente: segundos de recorrido por segundo de reloj. */
const VELOCIDAD = 1.25;
const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

type Props = {
  /** Abre el capítulo de la zona `k` (lo monta debajo y baja hasta él). */
  onEntrar: (k: number) => void;
  /** La zona cuyo capítulo está abierto debajo: la ciudad se corta en su parada, para bajar directo a él. */
  abierto: number | null;
  /** Cierra el capítulo abierto (para seguir el recorrido más allá de su parada). */
  onCerrar: () => void;
};

/**
 * La ciudad: bajar la página es cruzar Nueva York colgado de una telaraña. La sección se queda fija y el
 * scroll lleva el recorrido (vídeo real de fondo, el muñeco 3D delante, la cámara detrás de él). Al dejar
 * de bajar, termina el balanceo hasta el siguiente sitio; en cada uno se para, te mira y puedes entrar.
 */
export default function Ciudad({ onEntrar, abierto, onCerrar }: Props) {
  const pista = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const barra = useRef<HTMLElement>(null);
  const abiertoRef = useRef(abierto);
  abiertoRef.current = abierto;
  const [vh, setVh] = useState(0);
  const [zona, setZona] = useState<number | null>(null);
  const [texto, setTexto] = useState<number | null>(null);
  const [plano, setPlano] = useState(0);
  const [inicio, setInicio] = useState(true);
  const [estado, setEstado] = useState<"cargando" | "listo" | "sin-3d">("cargando");
  const [fallo, setFallo] = useState<string | null>(null);
  const irRef = useRef<(k: number, max: number) => void>(() => {});

  /** Hasta dónde llega la ciudad (pantallas): con un capítulo abierto, hasta su parada. */
  const fin = (k: number | null) => (k === null ? PANTALLAS : finParada(k));

  useEffect(() => {
    const el = pista.current!;
    // con «reducir movimiento» (en muchos móviles viene puesto, o lo pone el ahorro de batería) se sigue
    // balanceando al bajar, porque lo mueve tu dedo; lo que se quita es lo que se mueve solo
    const sinMovimiento = reducido();
    // el alto de pantalla se mide una vez (y al cambiar el ancho): si cambiase al esconderse la barra del
    // móvil, el recorrido daría saltos
    let alto = innerHeight, ancho = innerWidth;
    setVh(alto);
    const t0 = performance.now();
    let motor: Vuelo3D | null = null, cargando = false, visible = false, raf = 0, antes = 0, hasta = 0, pintando = false;
    let tau = 0, vel = 0, dir = 1, ultimaY = scrollY, ultimoScroll = 0, auto = false, dedo = false;
    let vistos = { zona: -2, texto: -2, plano: -1, inicio: true };

    const arriba = () => el.getBoundingClientRect().top + scrollY;
    const donde = () => limita(-el.getBoundingClientRect().top / alto, 0, fin(abiertoRef.current));
    /** Lleva el scroll a la pantalla `s` de la ciudad, en `dur` s. */
    const ir = (s: number, dur: number) => {
      auto = dur > 0;
      deslizar(arriba() + s * alto, sinMovimiento ? 0 : dur, () => { auto = false; });
      despertar();
    };

    const pintar = (ahora: number) => {
      raf = 0;
      if (!visible) { motor?.parar(); return; }
      pintando = true;
      const dt = antes ? Math.min(0.05, (ahora - antes) / 1000) : 0;
      antes = ahora;
      const top = el.getBoundingClientRect().top;
      const s = donde();
      const objetivo = tauDe(s);
      const previo = tau;
      // un pelín de suavizado (la rueda va a saltos); un salto grande, directo
      tau = !dt || Math.abs(objetivo - tau) > 4 ? objetivo : tau + (objetivo - tau) * (1 - Math.exp(-dt * 14));
      if (Math.abs(objetivo - tau) < 1e-4) tau = objetivo;
      vel = dt ? vel + ((tau - previo) / dt - vel) * Math.min(1, dt * 10) : 0;
      motor?.render(tau, vel, sinMovimiento ? 0 : (ahora - t0) / 1000, sinMovimiento);
      barra.current?.style.setProperty("--p", String(s / PANTALLAS));

      // al soltar entre dos paradas, sigue solo hasta la siguiente en el sentido en que iba
      const fijo = top <= 1 && s < fin(abiertoRef.current) - 1e-3;
      if (!sinMovimiento && !auto && !dedo && fijo && ahora - ultimoScroll > 180 && !enParada(s)) {
        const destino = paradaSiguiente(s, dir);
        ir(destino, limita(Math.abs(tauDe(destino) - tau) / VELOCIDAD, 0.5, 12));
      }

      // lo que cambia poco, por React
      const z = !fijo && top > 1 ? null : zonaEn(s);
      const pl = planoEn(tau);
      const tx = z === null && tau - INICIO[pl] > 0.25 && tau - INICIO[pl] < 3.4 ? pl : -1;
      const ini = s < ARRANQUE * 0.8;
      if (vistos.zona !== (z ?? -1)) setZona(z);
      if (vistos.texto !== tx) setTexto(tx < 0 ? null : tx);
      if (vistos.plano !== pl) setPlano(pl);
      if (vistos.inicio !== ini) setInicio(ini);
      vistos = { zona: z ?? -1, texto: tx, plano: pl, inicio: ini };
      // con movimiento reducido no se mece solo: se pinta mientras bajas y un rato después (lo que tarda el vídeo)
      pintando = false;
      if (!sinMovimiento || ahora < hasta) raf = requestAnimationFrame(pintar);
    };
    function despertar() {
      hasta = performance.now() + 3000;
      if (visible && !raf && !pintando) { antes = 0; raf = requestAnimationFrame(pintar); }
    }
    irRef.current = (k: number, max: number) => {
      const s = donde();
      ir(sZona(k), limita(Math.abs(tauZona(k) - tauDe(s)) / VELOCIDAD, 0.6, max));
    };

    // #depurar: las pruebas leen el recorrido
    if (location.hash === "#depurar") Object.assign(window, { __vuelo: { get: () => ({ tau, vel, s: donde(), auto }), sZona, alto: () => alto } });

    const cerca = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || motor || cargando) return;
      cargando = true;
      // si el 3D no arranca quedan los pósters y la ruta, y se dice por qué (para poder arreglarlo)
      const sin3d = (porque: string) => { if (!motor) { setFallo(porque); setEstado("sin-3d"); } };
      const tarde = setTimeout(() => sin3d("no termina de cargar"), 20000);
      import("./vuelo3d")
        .then(({ montar }) => montar(lienzo.current!))
        .then((m) => {
          motor = m;
          clearTimeout(tarde);
          setFallo(null);
          setEstado("listo");
          despertar();
        })
        .catch((e) => { clearTimeout(tarde); sin3d(String(e?.message ?? e).slice(0, 120)); });
    }, { rootMargin: "100% 0px" });
    cerca.observe(el);
    const enVista = new IntersectionObserver(([e]) => { visible = e.isIntersecting; despertar(); }, { threshold: 0 });
    enVista.observe(el);
    const medida = new ResizeObserver(() => {
      motor?.resize();
      if (innerWidth !== ancho) { ancho = innerWidth; alto = innerHeight; setVh(alto); }
      despertar();
    });
    medida.observe(lienzo.current!);

    // quién mueve el scroll: el usuario (y entonces manda él) o el balanceo automático
    const alScroll = () => {
      const y = scrollY;
      if (y !== ultimaY) dir = Math.sign(y - ultimaY);
      ultimaY = y;
      ultimoScroll = performance.now();
      despertar();
    };
    const tomaElMando = () => { auto = false; ultimoScroll = performance.now(); };
    const pone = () => { dedo = true; tomaElMando(); };
    const quita = () => { dedo = false; ultimoScroll = performance.now(); };
    window.addEventListener("scroll", alScroll, { passive: true });
    window.addEventListener("wheel", tomaElMando, { passive: true });
    window.addEventListener("keydown", tomaElMando);
    window.addEventListener("touchstart", pone, { passive: true });
    window.addEventListener("touchend", quita);
    window.addEventListener("touchcancel", quita);

    // desde fuera: el índice deja la ciudad en una zona; los capítulos devuelven a ella o al principio
    const aZona = (e: Event) => ir(sZona((e as CustomEvent<number>).detail), 0);
    const volver = () => { const k = abiertoRef.current; if (k !== null) ir(sZona(k), 1.4); };
    const reiniciar = () => ir(0, 0);
    window.addEventListener("pp:zona", aZona);
    window.addEventListener("pp:volver", volver);
    window.addEventListener("pp:reiniciar", reiniciar);

    return () => {
      cancelAnimationFrame(raf);
      cerca.disconnect();
      enVista.disconnect();
      medida.disconnect();
      window.removeEventListener("scroll", alScroll);
      window.removeEventListener("wheel", tomaElMando);
      window.removeEventListener("keydown", tomaElMando);
      window.removeEventListener("touchstart", pone);
      window.removeEventListener("touchend", quita);
      window.removeEventListener("touchcancel", quita);
      window.removeEventListener("pp:zona", aZona);
      window.removeEventListener("pp:volver", volver);
      window.removeEventListener("pp:reiniciar", reiniciar);
      motor?.destroy();
    };
  }, []);

  /**
   * A una zona balanceándose: desde la ruta, en 3,5 s como mucho (a toda prisa si está lejos); con «Siguiente
   * sitio», a su ritmo. Si está más allá de un capítulo abierto, lo cierra antes.
   */
  const ir = (k: number, max = 3.5) => {
    if (abierto !== null && sZona(k) > fin(abierto)) {
      onCerrar();
      requestAnimationFrame(() => requestAnimationFrame(() => irRef.current(k, max)));
    } else irRef.current(k, max);
  };
  const seguir = () => {
    if (zona === CASA) window.dispatchEvent(new Event("pp:reiniciar"));
    else if (zona !== null) ir(zona + 1, 12);
  };

  const z = zona === null ? null : ZONAS[zona];
  const n = fin(abierto) + 1;
  return (
    <div ref={pista} className="pista ciudad-pista" style={{ height: vh ? `${n * vh}px` : `${n * 100}svh` }}>
      <section id="edificio" data-capitulo="edificio" className={`escena ciudad ${estado}`} aria-label="Mi barrio: cruzando Nueva York colgado de una telaraña">
        <h2 className="sr-only">Mi barrio</h2>
        <p className="sr-only">
          Al bajar la página cruzo Nueva York de telaraña en telaraña, sobre vídeo real de la ciudad. Por el
          camino hay cinco sitios; en cada uno me paro y puedes entrar. También puedes ir directo con la ruta.
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="ciudad-poster" src={`img/ciudad/${PLANOS[plano].id}.webp`} alt="" aria-hidden draggable={false} />
        <canvas ref={lienzo} className="escena-lienzo" aria-hidden />

        {TEXTOS.map((lineas, j) => (
          <div key={j} className={`cine-texto ${texto === j ? "activo" : ""}`} aria-hidden>
            {lineas.map((ln, m) => (
              <span key={m} className="cine-linea" style={{ "--n": m } as React.CSSProperties}>
                <span className={`cine-banda ${m % 2 ? "marina" : ""}`} />
                <span className="cine-palabra f-display">{ln}</span>
              </span>
            ))}
          </div>
        ))}

        <p className={`ciudad-ayuda ${inicio && estado !== "cargando" ? "ver" : ""}`} aria-hidden={!inicio}>
          {fallo ? `El 3D no arranca aquí: ${fallo}` : "Baja y cruzamos Nueva York"}
          <span className="ciudad-flecha" aria-hidden>↓</span>
        </p>

        {z && (
          <div className="ciudad-tarjeta" role="group" aria-label={`Has llegado: ${z.titulo}`} key={zona}>
            <p className="ciudad-lugar">{z.lugar}</p>
            <h3 className="f-display">{z.titulo}</h3>
            <div className="ciudad-botones">
              <button className="ciudad-entrar" onClick={() => onEntrar(zona!)}>Entrar</button>
              <button className="ciudad-seguir" onClick={seguir}>{zona === CASA ? "Otra vuelta" : "Siguiente sitio"}</button>
            </div>
          </div>
        )}

        <nav ref={barra} className="ciudad-ruta" aria-label="La ruta">
          <div className="ciudad-ruta-linea" aria-hidden><div /></div>
          <ol>
            {ZONAS.map((zz, k) => (
              <li key={zz.id} style={{ left: `${(sZona(k) / PANTALLAS) * 100}%` }}>
                <button onClick={() => (zona === k ? onEntrar(k) : ir(k))} aria-current={zona === k ? "location" : undefined}>
                  <span className="ciudad-ruta-punto" aria-hidden />
                  <span className="ciudad-ruta-nombre">{zz.titulo}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="franja franja-arriba" aria-hidden />
        <div className="franja franja-abajo" aria-hidden />
      </section>
    </div>
  );
}
