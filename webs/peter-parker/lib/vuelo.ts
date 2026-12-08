// El vuelo por la ciudad: no es un juego. Bajar la página es balancearse. El scroll lleva un punto del
// recorrido (`tau`, en segundos) y de él sale todo: qué vídeo real se ve y en qué segundo, dónde está el
// muñeco, su postura y su telaraña, y cómo se mueve la cámara. En cada zona el recorrido se para un trecho
// de scroll: él se queda colgado mirándote y puedes entrar. Todo son funciones puras.
import { CADERA, POSES, espejo, largo, mezcla, mixPose, por, res, sum, unit, type Estado, type Luz, type Pose, type V3 } from "./pelicula.ts";
import { easeInOutCubic, easeInOutSine, smooth } from "./timeline.ts";

const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const UP: V3 = [0, 1, 0];
function cruz(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

// ---------- lo que hace el muñeco: una lista de golpes por plano ----------

/** Un golpe dura `dura` segundos de recorrido. Los de colgado son paradas posibles. */
export type Golpe =
  | { tipo: "colgado"; dura: number; pos: V3 } // colgado de una telaraña, mirándote
  | { tipo: "ciclo"; dura: number; lado: 1 | -1; vuelta?: boolean } // un balanceo y su salto, con la cámara detrás
  | { tipo: "picado"; dura: number } // cae de cabeza hacia la avenida (cámara cenital) y lanza la telaraña
  | { tipo: "arco"; dura: number; de: V3; a: V3; ancla: V3 } // entra en cuadro balanceándose hasta `a`
  | { tipo: "salida"; dura: number; a: V3 } // salta fuera de cuadro
  | { tipo: "entrar"; dura: number } // entra en su cuarto por la ventana
  | { tipo: "agachado"; dura: number }; // en cuclillas en su cuarto

/** Cómo mira la cámara: hacia delante detrás de él, de lado, desde arriba, fija en la calle, o su cuarto. */
export type Marco = "frente" | "lado" | "cenital" | "quieto" | "cuarto";
/** Hacia dónde avanza (f) y dónde queda arriba (u) en cada marco; s (su derecha) = f × u. */
const MARCOS: Record<"frente" | "lado", { f: V3; u: V3; s: V3 }> = {
  frente: { f: [0, 0, -1], u: UP, s: cruz([0, 0, -1], UP) },
  lado: { f: [1, 0, 0], u: UP, s: cruz([1, 0, 0], UP) },
};

/** Un plano real: su vídeo (`dura` s, ya recortado), lo que ocupa del recorrido y lo que hace él en él. */
export type Plano = {
  id: string;
  dura: number;
  /** Segundos de recorrido: el vídeo va a dura/viaje de velocidad. */
  viaje: number;
  marco: Marco;
  /** El punto alrededor del que se balancea (espacio de la cámara). */
  base: V3;
  golpes: Golpe[];
  /** Hacia dónde queda el cielo en la cámara, su luz y su color. */
  arriba: V3;
  luz: Luz;
  exp: number;
  sat: number;
};

const C = (lado: 1 | -1, dura: number, vuelta = false): Golpe => ({ tipo: "ciclo", dura, lado, vuelta });
/** Donde se para en cada zona: a la izquierda, que la tarjeta va a la derecha. */
const PARADO: V3 = [-1.6, 0.45, -9];

export const PLANOS: Plano[] = [
  { // sale de una azotea sobre los bloques de ladrillo y aparece Manhattan entera
    id: "despegue", dura: 29, viaje: 12.1, marco: "frente", base: [0, 0.3, -10],
    golpes: [{ tipo: "colgado", dura: 0.9, pos: [-1.4, 0.5, -9] }, C(1, 1.9), C(-1, 1.9), C(1, 1.9, true), C(-1, 1.9), { tipo: "colgado", dura: 1.6, pos: PARADO }, C(1, 2)],
    arriba: UP, exp: 1, sat: 0.95,
    luz: { cielo: [0.78, 0.8, 0.88], suelo: [0.26, 0.18, 0.14], clave: [1.5, 1.45, 1.4], desde: [-0.4, 0.8, -0.3], relleno: [0.45, 0.45, 0.5] },
  },
  { // en picado sobre la avenida, pegado a Central Park: la cámara mira hacia abajo
    id: "avenida", dura: 21, viaje: 5, marco: "cenital", base: [0, 0, -9],
    golpes: [{ tipo: "picado", dura: 5 }],
    arriba: [0, 0, 1], exp: 1, sat: 1,
    luz: { cielo: [0.62, 0.7, 0.9], suelo: [0.18, 0.24, 0.1], clave: [2, 1.85, 1.6], desde: [0.3, 0.4, 1], relleno: [0.4, 0.4, 0.45] },
  },
  { // calle abajo, por encima del tráfico
    id: "calle", dura: 16.8, viaje: 11.6, marco: "frente", base: [0, 0.3, -10],
    golpes: [C(1, 2), C(-1, 2), C(1, 2, true), C(-1, 2), { tipo: "colgado", dura: 1.6, pos: PARADO }, C(1, 2)],
    arriba: UP, exp: 1.06, sat: 0.95,
    luz: { cielo: [0.56, 0.58, 0.66], suelo: [0.26, 0.2, 0.16], clave: [1.35, 1.28, 1.2], desde: [0.2, 0.7, -0.6], relleno: [0.45, 0.42, 0.42] },
  },
  { // de lado, al atardecer, hasta el puente de Manhattan
    id: "puente", dura: 30, viaje: 12.4, marco: "lado", base: [-1, 0.3, -10],
    golpes: [C(1, 2.2), C(-1, 2.2), C(1, 2.2, true), C(-1, 2.2), { tipo: "colgado", dura: 1.6, pos: PARADO }, C(1, 2)],
    arriba: UP, exp: 1, sat: 0.95,
    luz: { cielo: [0.7, 0.5, 0.56], suelo: [0.3, 0.15, 0.1], clave: [1.9, 1.1, 0.85], desde: [0.6, 0.3, -0.6], relleno: [0.35, 0.3, 0.4] },
  },
  { // su esquina en Queens, a contraluz: entra en cuadro, se para y salta hacia casa
    id: "barrio", dura: 16.63, viaje: 5.4, marco: "quieto", base: [0, 0, -10],
    golpes: [
      { tipo: "arco", dura: 1.8, de: [-9.5, 3.6, -12], a: PARADO, ancla: [-3, 10, -11] },
      { tipo: "colgado", dura: 1.6, pos: PARADO },
      { tipo: "salida", dura: 2, a: [9, 8, -14] },
    ],
    arriba: UP, exp: 0.95, sat: 0.95,
    luz: { cielo: [0.55, 0.36, 0.42], suelo: [0.05, 0.04, 0.05], clave: [2.2, 1.15, 0.7], desde: [0.15, 0.25, -1], relleno: [0.22, 0.18, 0.22] },
  },
  { // su cuarto, mirando a la ventana: entra por ella
    id: "ventana", dura: 10, viaje: 4.2, marco: "cuarto", base: [0, 0, -4],
    golpes: [{ tipo: "entrar", dura: 2.6 }, { tipo: "agachado", dura: 1.6 }],
    arriba: UP, exp: 1, sat: 0.9,
    luz: { cielo: [0.22, 0.22, 0.26], suelo: [0.09, 0.07, 0.05], clave: [1.8, 1.7, 1.85], desde: [0, 0.15, -1], relleno: [0.3, 0.2, 0.12] },
  },
];

/** Segundos de recorrido que se solapan dos planos al fundirse. */
export const CRUCE = 0.8;
/** Dónde empieza cada plano en el recorrido (s). */
export const INICIO = PLANOS.reduce<number[]>((acc, _p, i) => [...acc, i ? acc[i - 1] + PLANOS[i - 1].viaje - CRUCE : 0], []);
export const TOTAL = INICIO[PLANOS.length - 1] + PLANOS[PLANOS.length - 1].viaje;
/** Velocidad del vídeo de cada plano respecto al recorrido. */
export const ritmo = (i: number) => PLANOS[i].dura / PLANOS[i].viaje;
/** Dónde empieza cada golpe dentro de su plano. */
const COMIENZO = PLANOS.map((p) => p.golpes.reduce<number[]>((acc, g, k) => [...acc, k ? acc[k - 1] + p.golpes[k - 1].dura : 0], []));

/** El plano que manda en `tau` (en un fundido, ya el que llega). */
export const planoEn = (tau: number) => INICIO.reduce((i, t0, k) => (tau >= t0 ? k : i), 0);

// ---------- las zonas ----------

/** Una parada: el golpe de colgado (o agachado) en el que cae, el capítulo que abre y cómo se llama el sitio. */
export type Zona = { id: string; plano: number; golpe: number; titulo: string; lugar: string };
export const ZONAS: Zona[] = [
  { id: "escritorio", plano: 0, golpe: 5, titulo: "Mis fotos", lugar: "Una azotea con Manhattan delante" },
  { id: "cama", plano: 2, golpe: 4, titulo: "Con y sin máscara", lugar: "Calle abajo, encima del tráfico" },
  { id: "mochila", plano: 3, golpe: 4, titulo: "Mis trajes", lugar: "Con el puente de Manhattan al fondo" },
  { id: "colgador", plano: 4, golpe: 1, titulo: "Mi tienda", lugar: "La esquina de casa, en Queens" },
  { id: "cierre", plano: 5, golpe: 1, titulo: "Hasta mañana", lugar: "Mi cuarto" },
];
export const CASA = ZONAS.length - 1;
/** El punto del recorrido de cada zona: a mitad de su golpe de parada. */
export const tauZona = (k: number) => {
  const z = ZONAS[k], g = PLANOS[z.plano].golpes[z.golpe];
  return INICIO[z.plano] + COMIENZO[z.plano][z.golpe] + g.dura * (k === CASA ? 0.75 : 0.5);
};
/** El segundo de vídeo en el que cae cada zona (su póster): lo usa scripts/videos.sh. */
export const segundoZona = (k: number) => (tauZona(k) - INICIO[ZONAS[k].plano]) * ritmo(ZONAS[k].plano);

// ---------- del scroll al recorrido ----------

/** Pantallas de scroll por segundo de recorrido, las que dura cada parada y la de antes de empezar. */
export const POR_SEGUNDO = 0.28;
export const PARADA = 0.8;
export const ARRANQUE = 0.4;
/** Tramos de scroll (en pantallas) → recorrido: un trecho quieto al principio, y en cada zona; viaje entre medias. */
const TRAMOS: { s0: number; s1: number; t0: number; t1: number }[] = (() => {
  const out = [{ s0: 0, s1: ARRANQUE, t0: 0, t1: 0 }];
  let s = ARRANQUE, t = 0;
  ZONAS.forEach((_z, k) => {
    const tz = tauZona(k), ds = (tz - t) * POR_SEGUNDO;
    out.push({ s0: s, s1: s + ds, t0: t, t1: tz }, { s0: s + ds, s1: s + ds + PARADA, t0: tz, t1: tz });
    s += ds + PARADA;
    t = tz;
  });
  return out;
})();
/** Pantallas de scroll que tiene la ciudad (sin contar la que se queda fija). */
export const PANTALLAS = TRAMOS[TRAMOS.length - 1].s1;
/** Dónde (pantallas) cae la parada de la zona `k`: el centro de su trecho quieto. */
export const sZona = (k: number) => TRAMOS[2 + 2 * k].s0 + PARADA / 2;
/** Dónde acaba la parada de `k`: ahí se corta la ciudad cuando su capítulo está abierto. */
export const finParada = (k: number) => TRAMOS[2 + 2 * k].s1;

export function tauDe(s: number): number {
  for (const r of TRAMOS) if (s <= r.s1) return r.t0 + (r.t1 - r.t0) * limita((s - r.s0) / (r.s1 - r.s0 || 1), 0, 1);
  return TOTAL;
}
/** La zona en cuya parada está el scroll, o null si va de camino. */
export function zonaEn(s: number): number | null {
  const k = ZONAS.findIndex((_z, i) => Math.abs(s - sZona(i)) <= PARADA / 2 + 1e-6);
  return k < 0 ? null : k;
}
/** La zona más cercana al scroll (con movimiento reducido no hay viaje: se ve siempre una). */
export const zonaCercana = (s: number) => ZONAS.reduce((m, _z, k) => (Math.abs(s - sZona(k)) < Math.abs(s - sZona(m)) ? k : m), 0);
/** Adónde sigue solo al dejar de bajar (dir > 0) o de subir: la parada siguiente en ese sentido, o el principio. */
export function paradaSiguiente(s: number, dir: number): number {
  const ps = [0, ...ZONAS.map((_z, k) => sZona(k))];
  return dir > 0 ? ps.find((p) => p > s + 1e-3) ?? ps[ps.length - 1] : [...ps].reverse().find((p) => p < s - 1e-3) ?? 0;
}
/** Está quieto: en el arranque o en una parada. */
export const enParada = (s: number) => s <= ARRANQUE + 1e-6 || zonaEn(s) !== null;

// ---------- el muñeco en cada golpe ----------

const W = 0.6; // parte del ciclo colgado de la telaraña; el resto, en el aire
/** Lo que hace la cámara además del vídeo: girar un poco con él, empujar y emborronar con la velocidad. */
export type Sacudida = { giro: number; zoom: number; borroso: number };
const QUIETA: Sacudida = { giro: 0, zoom: 1, borroso: 0 };
type Toma = { e: Estado; c: Sacudida };

const colgada = (lado: 1 | -1, p: Pose) => (lado < 0 ? espejo(p) : p);

function ciclo(g: Extract<Golpe, { tipo: "ciclo" }>, P: Plano, x: number): Toma {
  const { f, u, s } = MARCOS[P.marco === "lado" ? "lado" : "frente"];
  const B = P.base, L = g.lado;
  const donde = (fw: number, dy: number, sd: number): V3 => sum(sum(B, por(f, fw)), sum(por(u, dy), por(s, sd)));
  // vista: de espaldas si la cámara va detrás; de tres cuartos si va de lado
  const vista = P.marco === "lado" ? [0, 0, -0.55] as V3 : [0, 0, 0] as V3;
  if (x < W) {
    // colgado: baja y se adelanta (la cámara no le alcanza en el fondo del balanceo) y vuelve a subir
    const v = x / W, sn = Math.sin(Math.PI * v);
    const pos = donde(3 * sn, -2 * sn + 0.5 * v, L * 0.9 * -Math.cos(Math.PI * v));
    const ancla = donde(9 - 6 * v, 9.5, L * 4.5); // en alto, delante y a su lado; se acerca mientras la cámara avanza
    const arriba = unit(mezcla(u, unit(res(ancla, pos)), 0.65 * sn));
    const frente = unit(sum(sum(f, vista), por(s, 0.3 * L * sn)));
    let pose = mixPose(POSES.colgado, POSES.patada, sn);
    if (v > 0.8) pose = mixPose(pose, POSES.tiron, smooth((v - 0.8) / 0.2));
    return {
      e: { pos, arriba, frente, giro: 0, pose: colgada(L, pose), ancla, hilo: smooth(v / 0.07), lado: L },
      c: { giro: 0.018 * L * sn * (P.marco === "lado" ? 0.6 : 1), zoom: 1 + 0.035 * sn, borroso: 0.5 * sn },
    };
  }
  // en el aire: sube, la cámara le alcanza, y al caer echa la mano para la siguiente telaraña (al otro lado)
  const v = (x - W) / (1 - W), sn = Math.sin(Math.PI * v);
  const pos = donde(-1.5 * sn, 0.5 * (1 - v) + 4 * v * (1 - v), L * 0.9);
  const giro = g.vuelta ? Math.PI * 2 * easeInOutCubic(limita((v - 0.08) / 0.75, 0, 1)) : 0;
  const medio = colgada(L, mixPose(POSES.tiron, g.vuelta ? POSES.bola : POSES.patada, smooth(v / 0.35)));
  const pose = mixPose(medio, colgada(L < 0 ? 1 : -1, POSES.colgado), smooth((v - 0.55) / 0.45));
  return {
    e: { pos, arriba: unit(sum(u, por(f, 0.45 * sn))), frente: unit(sum(f, vista)), giro, pose, ancla: null, hilo: 0, lado: L },
    c: QUIETA,
  };
}

function colgado(pos: V3, t: number, dentro: number): Toma {
  const p = sum(pos, [0.12 * Math.sin(0.9 * t), 0.05 * Math.sin(1.3 * t), 0.08 * Math.cos(0.7 * t)]);
  const ancla = sum(pos, [-0.25, 8, -1.5]);
  return {
    e: { pos: p, arriba: unit(res(ancla, p)), frente: unit([0.35, 0, 1]), giro: 0, pose: POSES.colgado, ancla, hilo: smooth(dentro / 0.1), lado: 1 },
    c: QUIETA,
  };
}

/** En caída libre: brazos por delante, espalda arqueada y rodillas dobladas hacia atrás (no parece de pie). */
const CAIDA: Pose = { lean: 0.1, head: -0.5, shL: 2.7, elL: 0.5, shR: 2.9, elR: 0.3, hipL: -0.35, knL: -1.2, hipR: -0.15, knR: -0.7 };

function picado(x: number, dura: number): Toma {
  // cae de cabeza hacia la calle y se aleja de la cámara; de espaldas, la cabeza hacia donde va (arriba del cuadro)
  const s = x * dura;
  const pos: V3 = [0.45 - 0.8 * x + 0.25 * Math.sin(2.3 * s), -0.8 + 1.4 * x + 0.1 * Math.sin(3.1 * s), -7 - 5 * x];
  const arriba = unit([0.15 * Math.sin(1.7 * s), 1, -0.3]);
  const frente = unit([0, -0.3, -1]);
  let pose = mixPose(CAIDA, POSES.tiron, 0.15 + 0.15 * Math.sin(2.1 * s));
  // al final lanza la telaraña hacia delante y tira de ella
  const w = smooth((x - 0.78) / 0.12);
  pose = mixPose(pose, POSES.tiron, w);
  const ancla: V3 | null = x > 0.78 ? [1.6, 7, -11] : null;
  return {
    e: { pos, arriba, frente, giro: 0, pose, ancla, hilo: smooth((x - 0.78) / 0.05), lado: 1 },
    c: { giro: 0.012 * Math.sin(1.1 * s), zoom: 1.03, borroso: 0.35 },
  };
}

function arco(g: Extract<Golpe, { tipo: "arco" }>, x: number): Toma {
  // un péndulo de verdad alrededor del ancla: entra rápido desde fuera y llega frenando
  const d0 = res(g.de, g.ancla), d1 = res(g.a, g.ancla);
  const e = easeInOutSine(0.5 + 0.5 * x); // empieza a media velocidad: viene ya lanzado
  const k = (e - 0.5) / 0.5;
  const dir = unit(mezcla(unit(d0), unit(d1), k));
  const pos = sum(g.ancla, por(dir, largo(d0) + (largo(d1) - largo(d0)) * k));
  const sn = Math.sin(Math.PI * x);
  const pose = mixPose(mixPose(POSES.tiron, POSES.patada, sn), POSES.colgado, smooth((x - 0.6) / 0.4));
  const ida = Math.sign(g.a[0] - g.de[0]) || 1;
  return {
    e: { pos, arriba: unit(mezcla(UP, unit(res(g.ancla, pos)), 0.7)), frente: unit([ida, 0, -0.5]), giro: 0, pose, ancla: g.ancla, hilo: smooth(x / 0.06), lado: 1 },
    c: { giro: 0, zoom: 1, borroso: 0.2 * sn },
  };
}

/** Un salto de `a` a `b` con una parábola de `alto`; si aterriza, acaba en cuclillas mirando a la cámara. */
function salto(a: V3, b: V3, alto: number, u: number, aterriza = false): Estado {
  const s = 0.5 * u + 0.5 * easeInOutSine(u);
  const pos = sum(mezcla(a, b, s), por(UP, alto * 4 * s * (1 - s)));
  let pose = mixPose(POSES.tiron, POSES.patada, Math.sin(Math.PI * u));
  let frente = unit([b[0] - a[0], 0, b[2] - a[2]]);
  if (aterriza) {
    const w = smooth((u - 0.7) / 0.3);
    pose = mixPose(pose, POSES.agachado, w);
    frente = unit(mezcla(frente, [0, 0, 1], w));
  }
  return { pos, arriba: UP, frente, giro: 0, pose, ancla: null, hilo: 0, lado: 1 };
}

/** En su cuarto: aterriza en cuclillas mirando a la cámara; antes, el punto del cielo por el que entra. */
export const SUELO_CUARTO = -1.1;
export const EN_CASA: V3 = [0, SUELO_CUARTO + CADERA, -3.2];
const POR_LA_VENTANA: V3 = [0.4, 5.5, -30]; // pequeño, al otro lado de la ventana
const DESDE_EL_CIELO: V3 = [3, 16, -36];

function golpe(i: number, k: number, x: number, t: number): Toma {
  const P = PLANOS[i], g = P.golpes[k], dentro = x * g.dura;
  switch (g.tipo) {
    case "ciclo": return ciclo(g, P, x);
    case "colgado": return colgado(g.pos, t, dentro);
    case "picado": return picado(x, g.dura);
    case "arco": return arco(g, x);
    case "salida": {
      const de = P.golpes[k - 1].tipo === "colgado" ? (P.golpes[k - 1] as { pos: V3 }).pos : P.base;
      const u = limita(x / 0.6, 0, 1); // salta y en 0,6 del golpe ya está fuera de cuadro
      const e = salto(de, g.a, 2.5, u);
      return { e: { ...e, giro: Math.PI * 2 * easeInOutCubic(limita((u - 0.2) / 0.7, 0, 1)), pose: mixPose(e.pose, POSES.bola, Math.sin(Math.PI * u)) }, c: QUIETA };
    }
    case "entrar": {
      const T1 = 0.3;
      return { e: x < T1 ? salto(DESDE_EL_CIELO, POR_LA_VENTANA, 2, x / T1) : salto(POR_LA_VENTANA, EN_CASA, 1, (x - T1) / (1 - T1), true), c: QUIETA };
    }
    case "agachado": {
      const e = salto(POR_LA_VENTANA, EN_CASA, 1, 1, true);
      return { e: { ...e, pos: sum(EN_CASA, [0, 0.015 * Math.sin(1.6 * t), 0]) }, c: QUIETA };
    }
  }
}

const envolver = (g: number) => g - Math.PI * 2 * Math.round(g / (Math.PI * 2));
function fundir(a: Toma, b: Toma, w: number): Toma {
  return {
    e: {
      ...b.e,
      pos: mezcla(a.e.pos, b.e.pos, w),
      arriba: unit(mezcla(a.e.arriba, b.e.arriba, w)),
      frente: unit(mezcla(a.e.frente, b.e.frente, w)),
      giro: envolver(a.e.giro) * (1 - w) + b.e.giro * w,
      pose: mixPose(a.e.pose, b.e.pose, w),
    },
    c: { giro: a.c.giro + (b.c.giro - a.c.giro) * w, zoom: a.c.zoom + (b.c.zoom - a.c.zoom) * w, borroso: a.c.borroso + (b.c.borroso - a.c.borroso) * w },
  };
}

/** Cuánto tarda en fundirse con lo anterior un golpe: el primero de un plano, lo que dura el fundido. */
const mezclaDe = (i: number, k: number) => (k === 0 ? (i ? CRUCE : 0) : PLANOS[i].golpes[k].tipo === "colgado" || PLANOS[i].golpes[k - 1].tipo === "colgado" ? 0.45 : 0.15);

/** El muñeco y la cámara en el segundo `s` del plano `i`, fundido con el golpe anterior al empezar cada uno. */
function enPlano(i: number, s: number, t: number): Toma {
  const P = PLANOS[i], c = COMIENZO[i];
  let k = 0;
  while (k < P.golpes.length - 1 && s >= c[k + 1]) k++;
  const dentro = s - c[k], x = limita(dentro / P.golpes[k].dura, 0, 1);
  const ahora = golpe(i, k, x, t), m = mezclaDe(i, k);
  if (dentro >= m) return ahora;
  const antes = k ? golpe(i, k - 1, 1, t) : enPlano(i - 1, INICIO[i] - INICIO[i - 1], t);
  return fundir(antes, ahora, smooth(dentro / m));
}

/** Cómo se le ve en el punto `tau` del recorrido; `t` (s de reloj) le mece mientras espera en una parada. */
export function estado(tau: number, t = 0): Estado {
  const q = limita(tau, 0, TOTAL), i = planoEn(q);
  return enPlano(i, q - INICIO[i], t).e;
}

// ---------- el fondo ----------

export type Pieza = { plano: number; t: number; zoom: number };
export type Fondo = { a: Pieza; b: Pieza | null; mezcla: number; borroso: number; giro: number; luz: Luz; exp: number; sat: number };
const enVideo = (i: number, tau: number, zoom = 1): Pieza => ({ plano: i, t: limita((tau - INICIO[i]) * ritmo(i), 0, PLANOS[i].dura - 0.04), zoom });
const mezclaLuz = (a: Luz, b: Luz, t: number): Luz => ({
  cielo: mezcla(a.cielo, b.cielo, t), suelo: mezcla(a.suelo, b.suelo, t), clave: mezcla(a.clave, b.clave, t),
  desde: unit(mezcla(a.desde, b.desde, t)), relleno: mezcla(a.relleno, b.relleno, t),
});

/** Qué se ve de fondo en `tau`: un plano, o dos fundiéndose con un empujón de cámara; y cómo se mueve la cámara. */
export function fondo(tau: number, t = 0): Fondo {
  const q = limita(tau, 0, TOTAL), i = planoEn(q);
  const cam = enPlano(i, q - INICIO[i], t).c;
  const z = cam.zoom * (1 + 1.9 * Math.abs(cam.giro)); // al girar, un poco más cerca para que no asomen las esquinas
  if (i > 0 && q < INICIO[i] + CRUCE) {
    const u = (q - INICIO[i]) / CRUCE, m = smooth(u);
    const A = PLANOS[i - 1], B = PLANOS[i];
    return {
      a: enVideo(i - 1, q, z * (1 + 0.22 * m)), // el que se va, empuja hacia delante
      b: enVideo(i, q, z * (1 + 0.16 * (1 - m))), // y el que llega, acaba de empujar
      mezcla: m,
      borroso: Math.max(cam.borroso, Math.sin(Math.PI * u)),
      giro: cam.giro,
      luz: mezclaLuz(A.luz, B.luz, m),
      exp: A.exp + (B.exp - A.exp) * m,
      sat: A.sat + (B.sat - A.sat) * m,
    };
  }
  const P = PLANOS[i];
  return { a: enVideo(i, q, z), b: null, mezcla: 0, borroso: cam.borroso, giro: cam.giro, luz: P.luz, exp: P.exp, sat: P.sat };
}
