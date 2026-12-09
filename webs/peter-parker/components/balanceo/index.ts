// La ciudad 3D en un lienzo: carga el mapa, dibuja Midtown con su tráfico y mueve a Spider-Man de parada en parada.
// Mantener = telaraña, soltar = vuela, deslizar = gira, deslizar hacia arriba = pirueta. Sin tocar, va solo.
import * as THREE from "three";
import { ciudad, frente, inicio, paso, puntoRuta, seguir, type DatosCiudad, type Jugador } from "@/lib/ciudad";
import { por, type V3 } from "@/lib/pelicula";
import { ponerCamara } from "./camara";
import { ponerCoches } from "./coches";
import { ponerEdificios } from "./edificios";
import { ponerEscena } from "./escena";
import { ponerRuta } from "./ruta";
import { ponerSpiderman } from "./spiderman";

/** Lo que la página necesita saber para el cartel y la tarjeta de la parada. */
export type Aviso = { objetivo: number; distancia: number; parado: boolean; auto: boolean };
export type CiudadViva = {
  pausar(): void;
  reanudar(): void;
  /** Se balancea hasta la parada k (si ya está colgado en ella, no hace nada). */
  irA(k: number): void;
  /** Vuelve a Times Square. */
  reiniciar(): void;
  /** Con la ciudad en pantalla, el teclado la maneja; fuera, no (y suelta la telaraña). */
  activa(si: boolean): void;
  tamano(): void;
  destruir(): void;
};

const hayWebGL = () => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
};
const mismaAncla = (a: V3 | null, b: V3 | null) => a === b || (!!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2]);
const TECLAS = ["Space", "ArrowLeft", "KeyA", "ArrowRight", "KeyD", "ArrowUp", "KeyW"];

export async function arrancar(lienzo: HTMLCanvasElement, o: { tactil: boolean; reducido: boolean; alAviso: (a: Aviso) => void }): Promise<CiudadViva> {
  if (!hayWebGL()) throw new Error("sin WebGL");
  const r = await fetch("ciudad/datos.json");
  if (!r.ok) throw new Error(`no se pudo cargar el mapa (${r.status})`);
  const c = ciudad((await r.json()) as DatosCiudad);

  const { renderer, escena, cam, textura, aniso, seguirSol } = ponerEscena(lienzo, o.tactil);
  const liberar = () => {
    escena.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if ((m as unknown as THREE.InstancedMesh).isInstancedMesh) (m as unknown as THREE.InstancedMesh).dispose();
      m.geometry?.dispose();
      for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
        for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
        mat.dispose();
      }
    });
    escena.environment?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  let spider: Awaited<ReturnType<typeof ponerSpiderman>>;
  let moverCoches: (dt: number) => void;
  let ruta: ReturnType<typeof ponerRuta>;
  try {
    ponerEdificios(escena, c, textura, aniso);
    moverCoches = ponerCoches(escena, c.calles, c.ruta, o.tactil);
    ruta = ponerRuta(escena, c.ruta);
    spider = await ponerSpiderman(escena, o.reducido);
  } catch (e) {
    liberar();
    throw e;
  }

  let j: Jugador = inicio(c);
  const camara = ponerCamara(cam, c, j, o.reducido);

  // ---------- entrada: dedo, ratón y teclado ----------
  const entrada = { tela: false, giro: 0, auto: true };
  let ultimoToque = -10, dedoX = 0, dedoY = 0, giroDedo = 0, teclas = 0, pideTruco = -10, activo = false;
  const ahora = () => performance.now() / 1000;
  const abajo = (ev: PointerEvent) => {
    if (j.parado) return; // colgado en una parada, el dedo no le mueve
    entrada.tela = true; dedoX = ev.clientX; dedoY = ev.clientY; giroDedo = 0; ultimoToque = ahora();
    lienzo.setPointerCapture(ev.pointerId);
  };
  const mueve = (ev: PointerEvent) => {
    if (!entrada.tela) return;
    giroDedo = Math.max(-1, Math.min(1, (ev.clientX - dedoX) / ((lienzo.clientWidth || innerWidth) * 0.18)));
    if (dedoY - ev.clientY > 45) pideTruco = ahora(); // desliza hacia arriba: pirueta al soltar
    ultimoToque = ahora();
  };
  const soltar = () => { entrada.tela = false; giroDedo = 0; ultimoToque = ahora(); };
  const tecla = (ev: KeyboardEvent) => {
    if (!TECLAS.includes(ev.code)) return;
    if (ev.type === "keyup") {
      if (ev.code === "Space") entrada.tela = false;
      if (["ArrowLeft", "KeyA", "ArrowRight", "KeyD"].includes(ev.code)) teclas = 0;
      ultimoToque = ahora();
      return;
    }
    // con el foco en un botón o un campo, las teclas son suyas
    const foco = ev.target as HTMLElement | null;
    if (!activo || j.parado || ev.metaKey || ev.ctrlKey || ev.altKey || foco?.closest?.("button, a, input, textarea, select, [contenteditable]")) return;
    ev.preventDefault();
    if (ev.code === "Space") entrada.tela = true;
    if (ev.code === "ArrowLeft" || ev.code === "KeyA") teclas = -1;
    if (ev.code === "ArrowRight" || ev.code === "KeyD") teclas = 1;
    if (ev.code === "ArrowUp" || ev.code === "KeyW") pideTruco = ahora();
    ultimoToque = ahora();
  };
  lienzo.addEventListener("pointerdown", abajo);
  lienzo.addEventListener("pointermove", mueve);
  lienzo.addEventListener("pointerup", soltar);
  lienzo.addEventListener("pointercancel", soltar);
  addEventListener("keydown", tecla);
  addEventListener("keyup", tecla);

  // ---------- el aviso para la página ----------
  let aviso: Aviso | null = null;
  const calcular = (): Aviso => {
    const P = c.paradas[j.objetivo];
    return { objetivo: j.objetivo, distancia: Math.round(Math.hypot(P[0] - j.pos[0], P[2] - j.pos[2]) / 10) * 10, parado: j.parado, auto: entrada.auto };
  };
  const avisar = () => {
    const a = calcular();
    if (aviso && a.objetivo === aviso.objetivo && a.distancia === aviso.distancia && a.parado === aviso.parado && a.auto === aviso.auto) return;
    aviso = a;
    o.alAviso(a);
  };

  // ---------- bucle ----------
  let raf = 0, pausada = false, antes = 0, acumulado = 0, tela = 0, anclaAntes: V3 | null = null;
  const bucle = (ms: number) => {
    raf = requestAnimationFrame(bucle);
    const t = ms / 1000;
    const dt = antes ? Math.min(0.05, t - antes) : 0;
    antes = t;
    // si no tocas en 1,5 s, el piloto lleva a Spider-Man a la parada que toca
    entrada.auto = t - ultimoToque > 1.5 && !entrada.tela && !teclas;
    entrada.giro = teclas || giroDedo;
    acumulado += dt;
    while (acumulado > 1 / 120) { j = paso(c, j, entrada, 1 / 120); acumulado -= 1 / 120; }
    if (!mismaAncla(j.ancla, anclaAntes)) {
      // al soltar con impulso hacia arriba: pirueta (si la pides deslizando arriba, siempre)
      if (anclaAntes && !j.ancla && !j.parado && spider.soltar(j, entrada.auto, ahora() - pideTruco < 0.8)) {
        j.vel[1] += 5; // la pirueta pedida sube un poco más
        pideTruco = -10;
      }
      tela = 0;
      anclaAntes = j.ancla;
    }
    tela = Math.min(1, tela + dt / 0.12);
    spider.poner(j, dt, t, tela);
    camara(j, dt, entrada.giro);
    const p = new THREE.Vector3(...j.pos);
    spider.soplar(p, new THREE.Vector3(...j.vel));
    moverCoches(dt);
    seguirSol(p);
    ruta.animar(t);
    ruta.moverBaliza(j.parado ? null : c.paradas[j.objetivo]);
    avisar();
    renderer.render(escena, cam);
  };
  const parar = () => { cancelAnimationFrame(raf); raf = 0; };
  const seguirBucle = () => {
    if (raf || pausada || document.hidden) return;
    antes = 0;
    raf = requestAnimationFrame(bucle);
  };
  const visibilidad = () => (document.hidden ? parar() : seguirBucle());
  document.addEventListener("visibilitychange", visibilidad);

  const tamano = () => {
    const w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (!w || !h) return; // plegada
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  };
  const observa = new ResizeObserver(tamano);
  observa.observe(lienzo);
  tamano();
  seguirBucle();

  const empezarEn = (nuevo: Jugador) => { j = nuevo; anclaAntes = null; acumulado = 0; };
  if (new URLSearchParams(location.search).has("prueba"))
    Object.assign(window, {
      __ciudad: {
        estado: () => ({ ...calcular(), pos: j.pos.map(Math.round), tela: entrada.tela }),
        /** Le pone en la ruta 120 m antes de la parada k, mirando hacia ella. */
        cerca: (k: number) => {
          const s = c.sParadas[Math.max(0, Math.min(c.paradas.length - 1, k))] - 120;
          const a = puntoRuta(c, s), b = puntoRuta(c, s + 5), rumbo = Math.atan2(-(b[0] - a[0]), -(b[2] - a[2]));
          empezarEn({ ...inicio(c), pos: [a[0], 32, a[2]], vel: por(frente(rumbo), 14), rumbo, objetivo: k });
        },
      },
    });

  return {
    pausar: () => { pausada = true; parar(); },
    reanudar: () => { pausada = false; seguirBucle(); },
    irA: (k) => { j = seguir(c, j, k); },
    reiniciar: () => empezarEn(inicio(c)),
    activa: (si) => {
      activo = si;
      if (!si) { entrada.tela = false; teclas = 0; giroDedo = 0; }
    },
    tamano,
    destruir: () => {
      parar();
      observa.disconnect();
      document.removeEventListener("visibilitychange", visibilidad);
      removeEventListener("keydown", tecla);
      removeEventListener("keyup", tecla);
      lienzo.removeEventListener("pointerdown", abajo);
      lienzo.removeEventListener("pointermove", mueve);
      lienzo.removeEventListener("pointerup", soltar);
      lienzo.removeEventListener("pointercancel", soltar);
      delete (window as { __ciudad?: unknown }).__ciudad;
      liberar();
    },
  };
}
