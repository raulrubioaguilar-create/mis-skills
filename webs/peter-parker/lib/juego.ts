// El juego de la ciudad. Mantener pulsado lanza la telaraña y le balancea; soltar le suelta y vuela. El
// balanceo es física de verdad (un péndulo con cuerda) en el espacio de la cámara, que le sigue: lo rápido
// que va manda en lo rápido que avanza el vídeo real de fondo. Por el camino hay zonas: al llegar a una,
// frena y se queda colgado hasta que entras o sigues. Todo son funciones puras, paso a paso.
import { CADERA, POSES, dist, espejo, largo, mezcla, mixPose, por, pto, res, sum, unit, type Estado, type Luz, type Pose, type V3 } from "./pelicula.ts";
import { easeInOutCubic, easeInOutSine, smooth } from "./timeline.ts";

const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const Y: V3 = [0, 1, 0];

// ---------- el recorrido: cinco planos reales, cada uno funde con el siguiente ----------

/** Un plano real: su vídeo, cuánto dura (s), hacia dónde queda el cielo en la cámara, su luz y su color. */
export type Plano = { id: string; dura: number; arriba: V3; luz: Luz; exp: number; sat: number };
export const PLANOS: Plano[] = [
  { // Midtown a la hora azul: el dron baja entre las torres
    id: "midtown", dura: 26.03, arriba: [0, 1, 0], exp: 1.05, sat: 1,
    luz: { cielo: [0.32, 0.4, 0.66], suelo: [0.22, 0.13, 0.07], clave: [1.6, 0.85, 0.75], desde: [-0.3, 0.35, -1], relleno: [0.35, 0.4, 0.6] },
  },
  { // las calles desde arriba, de noche: el cielo queda a la espalda de la cámara
    id: "calles", dura: 21.03, arriba: [0, 0, 1], exp: 1.12, sat: 1,
    luz: { cielo: [0.14, 0.15, 0.22], suelo: [0.6, 0.38, 0.17], clave: [1.5, 0.9, 0.45], desde: [0.2, -0.3, -1], relleno: [0.35, 0.33, 0.4] },
  },
  { // el puente de Brooklyn de noche, hacia los rascacielos
    id: "puente", dura: 15.6, arriba: [0, 1, 0], exp: 0.92, sat: 0.86,
    luz: { cielo: [0.42, 0.24, 0.5], suelo: [0.6, 0.3, 0.14], clave: [1.3, 1.2, 1.55], desde: [0.3, 0.3, -1], relleno: [0.4, 0.3, 0.45] },
  },
  { // su barrio al atardecer, a contraluz
    id: "barrio", dura: 16.63, arriba: [0, 1, 0], exp: 0.95, sat: 0.95,
    luz: { cielo: [0.55, 0.36, 0.42], suelo: [0.05, 0.04, 0.05], clave: [2.2, 1.15, 0.7], desde: [0.15, 0.25, -1], relleno: [0.22, 0.18, 0.22] },
  },
  { // su cuarto, mirando a la ventana: entra por ella
    id: "ventana", dura: 10, arriba: [0, 1, 0], exp: 1, sat: 0.9,
    luz: { cielo: [0.22, 0.22, 0.26], suelo: [0.09, 0.07, 0.05], clave: [1.8, 1.7, 1.85], desde: [0, 0.15, -1], relleno: [0.3, 0.2, 0.12] },
  },
];
/** Segundos de vídeo que se solapan dos planos al fundirse. */
export const CRUCE = 0.8;
/** Dónde empieza cada plano en el recorrido (s). */
export const INICIO = PLANOS.reduce<number[]>((acc, _p, i) => [...acc, i ? acc[i - 1] + PLANOS[i - 1].dura - CRUCE : 0], []);
export const TOTAL = INICIO[PLANOS.length - 1] + PLANOS[PLANOS.length - 1].dura;

export type Toma = { plano: number; t: number; zoom: number };
export type Fondo = { a: Toma; b: Toma | null; mezcla: number; borroso: number; luz: Luz; exp: number; sat: number };
const enPlano = (i: number, tau: number, zoom = 1): Toma => ({ plano: i, t: limita(tau - INICIO[i], 0, PLANOS[i].dura - 0.04), zoom });
const mezclaLuz = (a: Luz, b: Luz, t: number): Luz => ({
  cielo: mezcla(a.cielo, b.cielo, t), suelo: mezcla(a.suelo, b.suelo, t), clave: mezcla(a.clave, b.clave, t),
  desde: unit(mezcla(a.desde, b.desde, t)), relleno: mezcla(a.relleno, b.relleno, t),
});

/** Qué se ve de fondo en el punto `tau` del recorrido: un plano, o dos fundiéndose con un empujón de cámara. */
export function fondo(tau: number): Fondo {
  const q = limita(tau, 0, TOTAL);
  let i = 0;
  while (i < PLANOS.length - 1 && q >= INICIO[i + 1]) i++;
  if (i > 0 && q < INICIO[i] + CRUCE) {
    const u = (q - INICIO[i]) / CRUCE, m = smooth(u);
    const A = PLANOS[i - 1], B = PLANOS[i];
    return {
      a: enPlano(i - 1, q, 1 + 0.22 * m), // el que se va, empuja hacia delante
      b: enPlano(i, q, 1 + 0.16 * (1 - m)), // y el que llega, acaba de empujar
      mezcla: m,
      borroso: Math.sin(Math.PI * u),
      luz: mezclaLuz(A.luz, B.luz, m),
      exp: A.exp + (B.exp - A.exp) * m,
      sat: A.sat + (B.sat - A.sat) * m,
    };
  }
  const P = PLANOS[i];
  return { a: enPlano(i, q), b: null, mezcla: 0, borroso: 0, luz: P.luz, exp: P.exp, sat: P.sat };
}

// ---------- las zonas ----------

/** Una parada: en qué plano y segundo cae, qué capítulo abre y dónde se marca en la imagen (0–1). */
export type Zona = { id: string; plano: number; t: number; titulo: string; lugar: string; pin: [number, number] };
export const ZONAS: Zona[] = [
  { id: "escritorio", plano: 0, t: 12, titulo: "Mis fotos", lugar: "Una azotea de Midtown", pin: [0.52, 0.2] },
  { id: "cama", plano: 1, t: 13, titulo: "Con y sin máscara", lugar: "Encima de la 7.ª Avenida", pin: [0.48, 0.36] },
  { id: "mochila", plano: 2, t: 9.5, titulo: "Mis trajes", lugar: "El puente de Brooklyn", pin: [0.56, 0.3] },
  { id: "colgador", plano: 3, t: 10.5, titulo: "Mi tienda", lugar: "La esquina de casa, en Queens", pin: [0.19, 0.56] },
  { id: "cierre", plano: 4, t: 2.4, titulo: "Hasta mañana", lugar: "Mi cuarto", pin: [0.7, 0.3] },
];
export const tauZona = (k: number) => INICIO[ZONAS[k].plano] + ZONAS[k].t;
export const CASA = ZONAS.length - 1;

// ---------- el muñeco ----------

const G = 22; // gravedad de cómic: más rápida que la de verdad
export const Z0 = -7.5; // la distancia a la que le sigue la cámara
export const XMAX = 3.4; // lo más que se aparta del centro (luego se estrecha en vertical)
const YMIN = -2.5, YMAX = 2.4; // por debajo, se engancha solo; por encima, ya no sube
const FONDO_Y = -1.0; // el punto más bajo de cada balanceo
const REPOSO_Y = 0.7; // la altura a la que se queda colgado esperando
const BOMBEO = 7; // lo que acelera al mantener pulsado (m/s²)
const VEL_MAX = 2.2, VEL_PILOTO = 3.4; // vídeo a velocidad x2,2 jugando; x3,4 con el piloto
const FRENO = 0.9; // al llegar a una zona, el vídeo frena así (velocidad/s)
/** En su cuarto: aterriza en cuclillas mirando a la cámara; antes, el punto del cielo por el que entra. */
export const SUELO_CUARTO = -1.1;
export const EN_CASA: V3 = [0, SUELO_CUARTO + CADERA, -3.2];
const POR_LA_VENTANA: V3 = [0.4, 13.5, -34];

export type Fase = "colgado" | "balanceo" | "vuelo" | "casa";
export type Juego = {
  /** El punto del recorrido (s de vídeo) y a qué velocidad avanza (1 = el vídeo a su ritmo). */
  tau: number;
  vel: number;
  fase: Fase;
  /** Tiempo (s) que lleva en esta fase. */
  t: number;
  pos: V3;
  v: V3;
  ancla: V3 | null;
  cuerda: number;
  /** Lado de la pantalla desde el que empezó el balanceo (el piloto lo usa para soltar al otro lado). */
  desde: number;
  /** La mano de la telaraña, fija durante el balanceo (-1: la izquierda). */
  mano: 1 | -1;
  /** Cuánto dura el vuelo previsto y si da una vuelta de campana. */
  aire: number;
  vuelta: boolean;
  /** Cómo iba al cambiar de fase: se funde con lo nuevo para que no salte la postura. */
  antes: Pick<Estado, "arriba" | "frente" | "giro" | "pose"> | null;
  /** La próxima zona y en la que está parado (null si va de camino). */
  siguiente: number;
  enZona: number | null;
  /** Zona a la que le lleva el piloto automático. */
  piloto: number | null;
  balanceos: number;
  pulsado: boolean;
  /** Se ha enganchado solo al caer: se le recuerda que puede balancearse. */
  red: boolean;
};

export function inicial(): Juego {
  const pos: V3 = [0.6, 0.3, Z0], ancla: V3 = [0.2, 7, Z0 - 1.5];
  return {
    tau: 0.4, vel: 0, fase: "colgado", t: 1, pos, v: [0, 0, 0], ancla, cuerda: dist(pos, ancla), desde: 0, mano: 1, aire: 0.8, vuelta: false,
    antes: null, siguiente: 0, enZona: null, piloto: null, balanceos: 0, pulsado: false, red: false,
  };
}

/** Elige dónde se engancha: delante, en alto y al otro lado de la pantalla, para cruzarla de una pasada. */
function anclar(p: V3, v: V3): V3 {
  const s = Math.abs(p[0]) > 0.4 ? Math.sign(p[0]) : v[0] >= 0 ? -1 : 1;
  const kx = -s * 0.35, kz = Z0 - 0.8;
  // muy abajo: telaraña casi vertical, para no hundirse más al balancearse
  if (p[1] < FONDO_Y - 0.5) return [p[0] * 0.85 + kx * 0.15, p[1] + 7, kz];
  const fondo = Math.min(FONDO_Y, p[1] - 0.6);
  const a2 = (p[0] - kx) ** 2 + (p[2] - kz) ** 2;
  const ky = limita((a2 + p[1] ** 2 - fondo ** 2) / (2 * (p[1] - fondo)), p[1] + 2.5, 14);
  return [kx, ky, kz];
}

/** Qué mano lanza: la del lado del ancla según hacia dónde mira (+x del cuerpo es su izquierda). */
function manoHacia(j: Juego, ancla: V3): 1 | -1 {
  const arriba = unit(res(ancla, j.pos)), f = mirada(j.v);
  const z = unit(sum(f, por(arriba, -pto(f, arriba))));
  return pto(res(ancla, j.pos), cruz(arriba, z)) > 0 ? -1 : 1;
}

/** Se engancha a `ancla` con la cuerda justa. */
function enganchar(j: Juego, ancla: V3) {
  j.mano = manoHacia(j, ancla);
  j.ancla = ancla;
  j.cuerda = dist(j.pos, ancla);
}

/** Se queda colgado de una telaraña recta hacia arriba. */
function colgar(j: Juego) {
  j.fase = "colgado";
  j.t = 0;
  enganchar(j, [j.pos[0] * 0.7, j.pos[1] + 6.5, j.pos[2] - 0.8]);
}

/** Cambia de fase guardando cómo iba, para fundir la postura. */
function cambiar(j: Juego, fase: Fase) {
  const e = estado(j);
  j.antes = { arriba: e.arriba, frente: e.frente, giro: e.giro, pose: e.pose };
  j.fase = fase;
  j.t = 0;
}

/** Lo que haría el piloto: engancharse al caer y soltarse al llegar al otro lado. */
function quierePiloto(j: Juego) {
  if (j.fase === "colgado") return true;
  if (j.fase === "vuelo") return j.v[1] < 0 && j.pos[1] < 0.6;
  if (j.fase === "balanceo") return !(Math.sign(j.pos[0]) === -Math.sign(j.desde) && Math.abs(j.pos[0]) > 1.6 && j.v[1] < 2.5);
  return false;
}

/** Avanza el juego `dt` segundos con el botón pulsado o no. */
export function paso(j0: Juego, dt: number, pulsar: boolean): Juego {
  const j: Juego = { ...j0, pos: [...j0.pos], v: [...j0.v], ancla: j0.ancla && [...j0.ancla] };
  dt = Math.min(dt, 0.1);
  if (j.piloto !== null) pulsar = quierePiloto(j);
  // pulsar engancha; mantenido, vuelve a engancharse solo al caer. Soltar suelta; mantenido, suelta solo
  // al llegar arriba del todo (si no, daría la vuelta por encima del ancla)
  const arribaDelTodo = j.fase === "balanceo" && !!j.ancla && j.v[1] > 0 && (j.ancla[1] - j.pos[1] < 2.2 || j.pos[1] > YMAX - 0.3);
  const pulsa = pulsar && (!j.pulsado || (j.fase === "vuelo" && j.v[1] < 0 && j.t > 0.15));
  const suelta = (!pulsar && j.pulsado) || arribaDelTodo;
  j.pulsado = pulsar;

  if (pulsa && (j.fase === "vuelo" || j.fase === "colgado")) {
    cambiar(j, "balanceo");
    enganchar(j, anclar(j.pos, j.v));
    j.desde = j.pos[0] || 0.01;
    j.balanceos++;
    j.enZona = null;
    j.red = false;
    if (largo(j.v) < 3) j.v[0] += Math.sign(j.ancla![0] - j.pos[0]) * 6; // el primer tirón
  } else if (suelta && j.fase === "balanceo") {
    cambiar(j, "vuelo");
    j.ancla = null;
    j.v = sum(j.v, por(unit(j.v), 1.2));
    j.v[2] = limita(j.v[2], -2.5, 2.5); // el salto va de lado a lado, no hacia la cámara
    j.v[1] = Math.min(j.v[1] + 1.8, Math.sqrt(2 * G * Math.max(0.2, YMAX - j.pos[1])));
    j.vuelta = largo(j.v) > 8.5;
    j.aire = limita((2 * Math.max(j.v[1], 1)) / G + 0.25, 0.45, 1.2);
  }

  // la física, en pasos pequeños
  const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
  for (let s = 0; s < n && j.fase !== "casa"; s++) {
    j.v[1] -= G * h;
    const fuera = Math.abs(j.pos[0]) - Math.min(XMAX, -j.pos[2] * 0.52);
    if (fuera > 0) {
      j.v[0] -= Math.sign(j.pos[0]) * fuera * 40 * h;
      if (j.v[0] * j.pos[0] > 0) j.v[0] *= 1 - 10 * h; // contra el borde, frena
    }
    if (j.fase === "vuelo") {
      // la cámara le alcanza (vuelve a su distancia) y no le deja salirse por los lados
      j.v[2] += ((Z0 - j.pos[2]) * 3 - j.v[2] * 3.4) * h;
      j.v[0] *= 1 - 0.3 * h;
      if (j.pos[1] > YMAX && j.v[1] > 0) j.v[1] *= 1 - 8 * h;
    } else {
      // colgado, la profundidad se calma sola: el balanceo va de lado a lado del cuadro
      j.v[2] += ((Z0 - j.pos[2]) * 2 - j.v[2] * 3) * h;
      if (j.fase === "balanceo" && pulsar && largo(j.v) > 0.5 && largo(j.v) < 15) j.v = sum(j.v, por(unit(j.v), BOMBEO * h));
      if (j.fase === "colgado") {
        j.v = por(j.v, 1 - 1.8 * h);
        if (j.ancla) j.cuerda = limita(j.cuerda + (j.pos[1] - REPOSO_Y) * 0.9 * h, 2.5, 12); // baja o trepa hasta su sitio
      }
      if (j.fase === "balanceo" && pulsar && j.cuerda > 4) j.cuerda = Math.max(4, j.cuerda - 0.6 * h); // recoge, nunca suelta
    }
    if (j.ancla && j.pos[1] < YMIN) j.cuerda = Math.max(2.5, j.cuerda - 3 * h); // trepa por la telaraña
    j.pos = sum(j.pos, por(j.v, h));
    if (j.ancla) {
      const d = res(j.pos, j.ancla), L = largo(d);
      if (L > j.cuerda) {
        const u = por(d, 1 / L);
        j.pos = sum(j.ancla, por(u, j.cuerda));
        const vr = pto(j.v, u);
        if (vr > 0) j.v = sum(j.v, por(u, -vr));
      }
    }
    if (j.fase === "vuelo" && j.pos[1] < YMIN) {
      cambiar(j, "colgado");
      colgar(j);
      j.red = true;
    }
  }
  j.t += dt;

  // el vídeo: tan rápido como él; al llegar a la próxima zona, frena y para
  const objetivo = j.fase === "casa" ? 1 : j.fase === "colgado" ? 0 : limita(0.3 + largo(j.v) / 8, 0, j.piloto !== null ? VEL_PILOTO : VEL_MAX);
  j.vel += limita(objetivo - j.vel, -1.4 * dt, 2.2 * dt);
  if (j.siguiente < ZONAS.length) {
    const tz = tauZona(j.siguiente);
    const para = j.piloto === null || j.piloto <= j.siguiente; // el piloto no para en las de paso
    if (para) j.vel = Math.min(j.vel, Math.sqrt(2 * FRENO * Math.max(0, tz - j.tau)) + (j.fase === "casa" ? 0.05 : 0));
    j.tau = Math.min(TOTAL, j.tau + j.vel * dt);
    if (j.tau >= tz - 0.02) {
      if (para) {
        j.tau = tz;
        j.vel = 0;
        j.enZona = j.siguiente;
        j.piloto = null;
        if (j.fase === "balanceo" || j.fase === "vuelo") {
          cambiar(j, "colgado");
          colgar(j);
        }
      }
      j.siguiente++;
    }
  } else j.vel = 0;

  // a casa: al acercarse a su cuarto salta fuera de cuadro y entra por la ventana
  if (j.fase !== "casa" && j.siguiente === CASA && j.tau >= INICIO[ZONAS[CASA].plano] - 0.5) {
    cambiar(j, "casa");
    j.ancla = null;
    j.piloto = null;
  }
  return j;
}

/** Ir a una zona: si está por delante, el piloto le lleva balanceándose; si no, corte y piloto. */
export function irA(j: Juego, k: number): Juego {
  if (k === j.enZona) return j;
  if (j.fase !== "casa" && tauZona(k) > j.tau + 0.05) return { ...j, piloto: k, enZona: null };
  return { ...inicial(), tau: Math.max(0.4, tauZona(k) - 5), siguiente: k, piloto: k, balanceos: j.balanceos };
}

/** Directamente parado en una zona (con movimiento reducido no hay viaje). */
export function enLaZona(k: number): Juego {
  const j: Juego = { ...inicial(), tau: tauZona(k), enZona: k, siguiente: k + 1 };
  if (k === CASA) return { ...j, fase: "casa", t: 99, ancla: null };
  return j;
}

// ---------- de la física a la postura ----------

const envolver = (g: number) => g - Math.PI * 2 * Math.round(g / (Math.PI * 2));
const horizontal = (v: V3): V3 => unit([v[0], 0, v[2]]);
function cruz(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
/** De frente a la cámara si está quieto; de tres cuartos hacia donde va si se mueve. */
function mirada(v: V3): V3 {
  const fx = v[0] / (Math.abs(v[0]) + 1.5);
  return unit([fx, 0, 0.45 + 0.55 * (1 - Math.abs(fx))]);
}

/** Un salto de `a` a `b` con una parábola de `alto`; si aterriza, acaba en cuclillas. */
function salto(a: V3, b: V3, alto: number, u: number, aterriza = false): Estado {
  const s = 0.5 * u + 0.5 * easeInOutSine(u);
  const pos = sum(mezcla(a, b, s), por(Y, alto * 4 * s * (1 - s)));
  let pose = mixPose(POSES.tiron, POSES.patada, Math.sin(Math.PI * u));
  let frente = horizontal(res(b, a));
  if (aterriza) {
    const w = smooth((u - 0.7) / 0.3);
    pose = mixPose(pose, POSES.agachado, w);
    frente = unit(mezcla(frente, [0, 0, 1], w));
  }
  return { pos, arriba: Y, frente, giro: 0, pose, ancla: null, hilo: 0, lado: 1 };
}

function propio(j: Juego): Estado {
  if (j.fase === "casa") {
    const T1 = 0.7, T2 = 1.6;
    return j.t < T1 ? salto(j.pos, POR_LA_VENTANA, 2, j.t / T1) : salto(POR_LA_VENTANA, EN_CASA, 1, Math.min(1, (j.t - T1) / T2), true);
  }
  const frente = mirada(j.v);
  if (j.ancla) {
    const arriba = unit(res(j.ancla, j.pos));
    const ang = Math.acos(limita(arriba[1], -1, 1));
    const p = mixPose(POSES.colgado, POSES.patada, 1 - smooth(ang / 0.9));
    const hilo = j.fase === "balanceo" ? smooth(j.t / 0.12) : 1;
    return { pos: j.pos, arriba, frente, giro: 0, pose: j.mano < 0 ? espejo(p) : p, ancla: j.ancla, hilo, lado: j.mano };
  }
  // en el aire: estirado, encogido en la vuelta de campana si la da, y de cabeza si cae mucho
  const u = limita(j.t / j.aire, 0, 1);
  let pose: Pose, giro = 0;
  if (j.vuelta) {
    giro = Math.PI * 2 * easeInOutCubic(limita((u - 0.05) / 0.85, 0, 1));
    pose = mixPose(POSES.tiron, POSES.bola, Math.sin(Math.PI * u));
  } else pose = mixPose(POSES.tiron, POSES.patada, Math.sin(Math.PI * u));
  if (j.t > j.aire) pose = mixPose(pose, POSES.picado, smooth((j.t - j.aire) / 0.5) * 0.6);
  return { pos: j.pos, arriba: Y, frente, giro, pose, ancla: null, hilo: 0, lado: 1 };
}

/** Cómo se le ve: la postura de su fase, fundida con la de la fase anterior al principio. */
export function estado(j: Juego): Estado {
  const e = propio(j);
  if (!j.antes || j.t >= 0.2) return e;
  const w = smooth(j.t / 0.2), a = j.antes;
  return {
    ...e,
    arriba: unit(mezcla(a.arriba, e.arriba, w)),
    frente: unit(mezcla(a.frente, e.frente, w)),
    giro: envolver(a.giro) * (1 - w) + e.giro * w,
    pose: mixPose(a.pose, e.pose, w),
  };
}
