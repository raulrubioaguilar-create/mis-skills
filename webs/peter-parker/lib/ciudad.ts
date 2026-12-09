// La ciudad 3D de la portada: Midtown de verdad (OpenStreetMap) y la física del balanceo, sin three.js, para poder probarla.
// Spider-Man va de parada en parada por la ruta (Times Square → Séptima → calle 34 → Empire State) y en cada una se cuelga.
import { largo, por, pto, res, sum, unit, type V3 } from "./pelicula.ts";

export type DatosCiudad = {
  edificios: [number, number, number, number[]][];
  calles: [number, number[], number][];
  ruta: [number, number][];
  paradas: [number, number][];
};
/** Un edificio o una parte de uno (los escalonados como el Empire State vienen por partes). `p`: x,z,x,z… */
export type Edificio = { h: number; hmin: number; tex: number; p: number[]; x0: number; z0: number; x1: number; z1: number; tanque: boolean };
export type Ciudad = {
  edificios: Edificio[];
  en(x: number, z: number, margen?: number): Edificio[];
  alturaEn(x: number, z: number, y?: number): number;
  calles: DatosCiudad["calles"];
  ruta: V3[];
  paradas: V3[];
  /** Metros recorridos por la ruta hasta cada parada. */
  sParadas: number[];
};
const CELDA = 25;

/** ¿(x, z) dentro del polígono? */
function dentro(p: number[], x: number, z: number) {
  let c = false;
  for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2)
    if ((p[i + 1] > z) !== (p[k + 1] > z) && x < ((p[k] - p[i]) * (z - p[i + 1])) / (p[k + 1] - p[i + 1]) + p[i]) c = !c;
  return c;
}
/** El punto del borde más cercano, con la normal hacia fuera (el polígono gira en positivo). */
export function borde(p: number[], x: number, z: number) {
  let mejor = { d: Infinity, x: 0, z: 0, nx: 0, nz: 0 };
  for (let i = 0, k = p.length - 2; i < p.length; k = i, i += 2) {
    const ax = p[k], az = p[k + 1], bx = p[i], bz = p[i + 1], dx = bx - ax, dz = bz - az;
    const L2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    const cx = ax + dx * t, cz = az + dz * t, d = Math.hypot(x - cx, z - cz);
    if (d < mejor.d) { const L = Math.sqrt(L2); mejor = { d, x: cx, z: cz, nx: dz / L, nz: -dx / L }; }
  }
  return mejor;
}

export function ciudad(d: DatosCiudad): Ciudad {
  const edificios: Edificio[] = d.edificios.map(([h, hmin, tex, p], k) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    // los depósitos de agua de madera, en las azoteas bajas y anchas
    return { h, hmin, tex, p, x0, z0, x1, z1, tanque: h < 90 && hmin === 0 && (x1 - x0) * (z1 - z0) > 500 && (k * 2654435761) % 100 < 40 };
  });
  const rejilla = new Map<number, number[]>();
  const clave = (i: number, k: number) => (i + 2000) * 4000 + (k + 2000);
  edificios.forEach((e, n) => {
    for (let i = Math.floor(e.x0 / CELDA); i <= Math.floor(e.x1 / CELDA); i++)
      for (let k = Math.floor(e.z0 / CELDA); k <= Math.floor(e.z1 / CELDA); k++) {
        const c = clave(i, k);
        (rejilla.get(c) ?? rejilla.set(c, []).get(c)!).push(n);
      }
  });
  /** Edificios cuyo suelo contiene (x, z), o que están a menos de `margen` de su fachada. */
  const en = (x: number, z: number, margen = 0) => {
    const ids = rejilla.get(clave(Math.floor(x / CELDA), Math.floor(z / CELDA))) ?? [];
    const out: Edificio[] = [];
    for (const n of ids) {
      const e = edificios[n];
      if (x < e.x0 - margen || x > e.x1 + margen || z < e.z0 - margen || z > e.z1 + margen) continue;
      if (dentro(e.p, x, z) || (margen > 0 && borde(e.p, x, z).d < margen)) out.push(e);
    }
    return out;
  };
  /** Lo más alto que hay en (x, z) por debajo de `y` incluido (0 si es calle). */
  const alturaEn = (x: number, z: number, y = Infinity) => {
    let h = 0;
    for (const e of en(x, z)) if (e.hmin <= Math.min(y, e.h)) h = Math.max(h, e.hmin <= y ? e.h : 0);
    return h;
  };
  const ruta: V3[] = d.ruta.map(([x, z]) => [x, 0, z]);
  const paradas: V3[] = d.paradas.map(([x, z]) => [x, 0, z]);
  const c: Ciudad = { edificios, en, alturaEn, calles: d.calles, ruta, paradas, sParadas: [] };
  c.sParadas = paradas.map((p) => sEn(c, p[0], p[2]).s);
  return c;
}

/** Metros recorridos por la ruta hasta su punto más cercano a (x, z), y la distancia a él. */
export function sEn(c: Ciudad, x: number, z: number) {
  let mejor = { s: 0, fuera: Infinity }, hecho = 0;
  for (let i = 1; i < c.ruta.length; i++) {
    const A = c.ruta[i - 1], B = c.ruta[i], dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz) || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[2]) * dz) / (L * L)));
    const fuera = Math.hypot(x - (A[0] + dx * t), z - (A[2] + dz * t));
    if (fuera < mejor.fuera) mejor = { s: hecho + t * L, fuera };
    hecho += L;
  }
  return mejor;
}

/** El punto de la ruta a `s` metros del principio (recortado a la ruta), a ras de suelo. */
export function puntoRuta(c: Ciudad, s: number): V3 {
  let resto = Math.max(0, s);
  for (let i = 1; i < c.ruta.length; i++) {
    const A = c.ruta[i - 1], B = c.ruta[i], L = Math.hypot(B[0] - A[0], B[2] - A[2]);
    if (resto <= L || i === c.ruta.length - 1) {
      const t = Math.min(1, resto / (L || 1));
      return [A[0] + (B[0] - A[0]) * t, 0, A[2] + (B[2] - A[2]) * t];
    }
    resto -= L;
  }
  return [...c.ruta[0]];
}

// ---------- el balanceo ----------
export type Jugador = {
  pos: V3; vel: V3; rumbo: number;
  ancla: V3 | null; cuerda: number; recoge: number; lado: 1 | -1; enCuerda: number; enAire: number;
  /** La parada a la que va (0..3). */
  objetivo: number;
  /** Colgado en la parada `objetivo`: no se mueve hasta `seguir`. */
  parado: boolean;
  /** Mientras está parado: el ancla y el punto donde cuelga. */
  colgado?: [V3, V3];
  atasco?: number; reloj?: number; vuelve?: number;
};
export type Entrada = { tela: boolean; giro: number; auto: boolean };

export const G = 26;
const VMAX = 42;
/** A cuántos metros (en horizontal) de la parada cuenta como llegado. */
export const LLEGA = 25;
export const frente = (rumbo: number): V3 => [-Math.sin(rumbo), 0, -Math.cos(rumbo)];
export const derecha = (rumbo: number): V3 => [Math.cos(rumbo), 0, -Math.sin(rumbo)];
/** El rumbo que mira hacia (dx, dz). */
const hacia = (dx: number, dz: number) => Math.atan2(-dx, -dz);

export function inicio(c: Ciudad): Jugador {
  const [A, B] = c.ruta, rumbo = hacia(B[0] - A[0], B[2] - A[2]);
  return { pos: [A[0], 42, A[2]], vel: por(frente(rumbo), 14), rumbo, ancla: null, cuerda: 0, recoge: 0, lado: 1, enCuerda: 0, enAire: 0, objetivo: 0, parado: false };
}

/** Suelta la parada (si está colgado) y pone rumbo a la parada `k`. */
export function seguir(c: Ciudad, j: Jugador, k: number): Jugador {
  k = Math.max(0, Math.min(c.paradas.length - 1, Math.round(k)));
  if (k === j.objetivo && j.parado) return j;
  const n: Jugador = { ...j, objetivo: k, parado: false, colgado: undefined, reloj: undefined, atasco: 0 };
  if (j.parado) {
    // sale de la parada por la ruta, hacia la nueva
    const { s } = sEn(c, j.pos[0], j.pos[2]), dir = Math.sign(c.sParadas[k] - s) || 1;
    const a = puntoRuta(c, s), b = puntoRuta(c, s + dir * 10);
    if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 1) n.rumbo = hacia(b[0] - a[0], b[2] - a[2]);
    n.vel = sum(por(frente(n.rumbo), 14), [0, 10, 0]);
    n.ancla = null;
    n.enAire = 0;
  }
  return n;
}

/** Dónde se engancha la telaraña: en la fachada de un lado, por delante y por encima. Si el edificio de la calle es
 *  bajo, mira unos metros más allá por si detrás sube la torre (los escalonados de Nueva York). */
export function buscarAncla(c: Ciudad, j: Jugador, lado: 1 | -1): V3 | null {
  const f = frente(j.rumbo), r = derecha(j.rumbo);
  const quiere = Math.max(j.pos[1] + 26, 38);
  for (const delante of [30, 38, 22, 46]) {
    const p0 = sum(j.pos, por(f, delante));
    let bajo: V3 | null = null;
    for (let d = 2; d <= 44; d += 1) {
      const p = sum(p0, por(r, lado * d));
      const h = c.alturaEn(p[0], p[2], quiere);
      if (h <= 0) { if (bajo) break; continue; }
      const atras = sum(p, por(r, -lado * 0.4)); // en la cara de la fachada, no dentro
      if (h >= quiere) return [atras[0], quiere, atras[2]];
      if (!bajo && h - 1.5 >= j.pos[1] + 7) bajo = [atras[0], h - 1.5, atras[2]];
      if (bajo && d > 30) break;
    }
    if (bajo) return bajo;
  }
  return null;
}

/** Un paso de simulación. Devuelve el jugador nuevo (no toca el de entrada). */
export function paso(c: Ciudad, j0: Jugador, e: Entrada, dt: number): Jugador {
  const j: Jugador = { ...j0, pos: [...j0.pos], vel: [...j0.vel], ancla: j0.ancla ? [...j0.ancla] : null };
  if (j.parado) return colgar(c, j, dt);

  // giro > 0: a la derecha. Lo da el dedo, o el piloto hacia la parada que toca
  let giro = e.giro;
  if (e.auto) {
    // el piloto sigue la ruta mirando 45 m por delante, hacia la parada (aunque quede atrás); si se ha salido, vuelve a ella
    const { s, fuera } = sEn(c, j.pos[0], j.pos[2]);
    const sObj = c.sParadas[j.objetivo], dir = Math.sign(sObj - s);
    const t = fuera > 18 ? puntoRuta(c, s) : puntoRuta(c, s + dir * Math.min(45, Math.abs(sObj - s)));
    const deseado = hacia(t[0] - j.pos[0], t[2] - j.pos[2]);
    let d = deseado - j.rumbo;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    giro = Math.max(-1, Math.min(1, -d * 2.2));
    // atascado contra una pared: primero salta; si sigue sin salir, vuelve a la ruta un poco más allá
    j.atasco = Math.hypot(j.vel[0], j.vel[2]) < 6 ? (j.atasco ?? 0) + dt : 0;
    if (j.atasco > 1 && j.atasco - dt <= 1) {
      j.ancla = null;
      j.vel = [-Math.sin(deseado) * 10, 18, -Math.cos(deseado) * 10];
      j.rumbo = deseado;
      j.enAire = 0;
    } else if (j.atasco > 2.2) {
      const p = puntoRuta(c, s + dir * 20), q = puntoRuta(c, s + dir * 25);
      const r = Math.hypot(q[0] - p[0], q[2] - p[2]) > 1 ? hacia(q[0] - p[0], q[2] - p[2]) : deseado;
      j.pos = [p[0], 36, p[2]];
      j.vel = por(frente(r), 18);
      j.rumbo = r;
      j.ancla = null;
      j.atasco = 0;
      j.enAire = 0;
      j.vuelve = (j.vuelve ?? 0) + 1;
    }
  }
  j.rumbo -= giro * 1.9 * dt;
  const f = frente(j.rumbo);

  // telaraña: con el dedo, o el piloto (engancha al caer, suelta pasado el fondo)
  let tela = e.tela;
  if (e.auto) {
    if (!j.ancla) tela = (j.vel[1] < -1 && j.enAire > 0.3) || j.pos[1] < 16;
    else {
      const delante = pto(res(j.pos, j.ancla), f);
      tela = !(j.enCuerda > 0.5 && j.vel[1] > 2 && delante > j.cuerda * 0.3) && j.enCuerda < 2.4;
    }
  }
  if (j.ancla && j.pos[1] > j.ancla[1] - 1.5) { j.ancla = null; j.enAire = 0; } // por encima del ancla la telaraña ya no sujeta
  if (tela && !j.ancla) {
    const lado: 1 | -1 = giro > 0.25 ? 1 : giro < -0.25 ? -1 : (j.lado === 1 ? -1 : 1);
    const a = buscarAncla(c, j, lado) ?? buscarAncla(c, j, lado === 1 ? -1 : 1);
    if (a) {
      j.ancla = a;
      j.cuerda = largo(res(j.pos, a));
      // si el arco tocaría el suelo, la telaraña se recoge un poco al engancharse
      j.recoge = Math.min(j.cuerda, a[1] - 11);
      j.lado = pto(res(a, j.pos), derecha(j.rumbo)) >= 0 ? 1 : -1;
      j.enCuerda = 0;
    }
  } else if (!tela && j.ancla) {
    // al soltar, un empujón hacia delante y arriba
    j.vel = sum(j.vel, sum(por(f, 3), [0, 7, 0]));
    j.ancla = null;
    j.enAire = 0;
  }

  // fuerzas
  j.vel[1] -= G * dt;
  if (j.ancla) {
    const n = unit(res(j.pos, j.ancla));
    // impulso en la dirección de la marcha, a lo largo del arco: si no, el péndulo se para
    const t = res(f, por(n, pto(f, n)));
    j.vel = sum(j.vel, por(unit(t), 11 * dt));
    j.cuerda = Math.max(j.recoge, j.cuerda - 26 * dt);
    j.enCuerda += dt;
  } else j.enAire += dt;
  // control en el aire: la velocidad horizontal se va girando hacia el rumbo
  const vh = Math.hypot(j.vel[0], j.vel[2]);
  if (vh > 0.5) {
    const ang = Math.atan2(-j.vel[0], -j.vel[2]);
    let d = j.rumbo - ang;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const nuevo = ang + Math.max(-2.4 * dt, Math.min(2.4 * dt, d));
    j.vel[0] = -Math.sin(nuevo) * vh;
    j.vel[2] = -Math.cos(nuevo) * vh;
  }
  const v = largo(j.vel);
  if (v > VMAX) j.vel = por(j.vel, VMAX / v);
  j.vel = por(j.vel, 1 - 0.08 * dt);

  j.pos = sum(j.pos, por(j.vel, dt));
  // la cuerda no se estira
  if (j.ancla) {
    const d = res(j.pos, j.ancla), L = largo(d);
    if (L > j.cuerda) {
      const n = por(d, 1 / L);
      j.pos = sum(j.ancla, por(n, j.cuerda));
      const vr = pto(j.vel, n);
      if (vr > 0) j.vel = res(j.vel, por(n, vr));
    }
  }
  chocar(c, j);
  // solo cuenta la parada a la que va: las de en medio las pasa de largo
  const P = c.paradas[j.objetivo];
  if (Math.hypot(P[0] - j.pos[0], P[2] - j.pos[2]) < LLEGA) {
    j.parado = true;
    j.ancla = null;
  }
  return j;
}

/** Ni dentro de los edificios ni por debajo del suelo: si toca, rebota y sigue. */
function chocar(c: Ciudad, j: Jugador) {
  if (j.pos[1] < 2.2) {
    j.pos[1] = 2.2;
    if (j.vel[1] < 0) j.vel[1] = j.ancla ? 0 : 11; // en el suelo, salta
  }
  for (const e of c.en(j.pos[0], j.pos[2], 1.2)) {
    if (j.pos[1] < e.hmin - 1 || j.pos[1] > e.h + 1.2) continue;
    if (j.pos[1] > e.h - 2.5) {
      // por encima: corre por la azotea
      j.pos[1] = e.h + 1.2;
      if (j.vel[1] < 0) j.vel[1] = 8;
      continue;
    }
    if (j.pos[1] < e.hmin + 1 && j.vel[1] > 0) { j.pos[1] = e.hmin - 1; j.vel[1] = 0; continue; } // cornisa por debajo
    const b = borde(e.p, j.pos[0], j.pos[2]);
    j.pos[0] = b.x + b.nx * 1.2;
    j.pos[2] = b.z + b.nz * 1.2;
    const vn = j.vel[0] * b.nx + j.vel[2] * b.nz;
    if (vn < 0) { j.vel[0] -= vn * b.nx; j.vel[2] -= vn * b.nz; }
  }
}

/** En una parada: se cuelga del edificio de la derecha de la marcha (si no hay, del de la izquierda) y se mece. */
function colgar(c: Ciudad, j: Jugador, dt: number): Jugador {
  if (!j.colgado) {
    const alto: Jugador = { ...j, pos: [j.pos[0], Math.max(j.pos[1], 30), j.pos[2]] };
    let lado: 1 | -1 = 1;
    let a = buscarAncla(c, alto, 1);
    if (!a) { a = buscarAncla(c, alto, -1); if (a) lado = -1; }
    a ??= [j.pos[0], j.pos[1] + 14, j.pos[2]];
    const fuera = por(derecha(j.rumbo), -lado * 1.4);
    j.colgado = [a, sum(sum(a, fuera), [0, -12, 0])];
    j.lado = lado;
  }
  const [ancla, punto] = j.colgado;
  j.ancla = ancla;
  j.reloj = (j.reloj ?? 0) + dt;
  const quieto: V3 = [punto[0] + Math.sin(j.reloj * 1.4) * 1.2, punto[1], punto[2]];
  j.cuerda = 12;
  const k = 1 - Math.exp(-dt * 2.2);
  j.pos = sum(j.pos, por(res(quieto, j.pos), k));
  j.vel = por(j.vel, 1 - k);
  return j;
}
