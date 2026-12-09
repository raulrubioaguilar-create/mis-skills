// El tráfico de Midtown sin three.js: dónde va cada coche y cómo avanza. Las avenidas son de dirección única como en
// Manhattan; en las calles laterales hay coches aparcados junto a la acera. El dibujo está en components/balanceo/coches.ts.
import type { V3 } from "./pelicula.ts";

type Tramo = { ax: number; az: number; dx: number; dz: number; L: number; s0: number };
export type Via = { seg: Tramo[]; largo: number };
export type Coche = {
  /** 0 taxi, 1 taxi furgoneta, 2 SUV, 3 berlina, 4 autobús. */
  tipo: number;
  s: number; a: number; b: number; carril: number; sentido: 1 | -1; vel: number; aparcado: boolean;
  via: Via; cache: { k: number };
};
export const LARGOS = [4.85, 4.4, 5.6, 4.85, 12.2];

const via = (pts: number[]): Via => {
  const seg: Tramo[] = [];
  let s = 0;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const dx = pts[i + 2] - pts[i], dz = pts[i + 3] - pts[i + 1], L = Math.hypot(dx, dz);
    if (L > 0.1) { seg.push({ ax: pts[i], az: pts[i + 1], dx: dx / L, dz: dz / L, L, s0: s }); s += L; }
  }
  return { seg, largo: s };
};
function punto(v: Via, s: number, carril: number, cache: { k: number }) {
  let k = Math.min(cache.k, v.seg.length - 1);
  while (k > 0 && s < v.seg[k].s0) k--;
  while (k < v.seg.length - 1 && s >= v.seg[k].s0 + v.seg[k].L) k++;
  cache.k = k;
  const g = v.seg[k], d = s - g.s0;
  // carril > 0: a la derecha de la marcha (en Nueva York se conduce por la derecha)
  return { x: g.ax + g.dx * d - g.dz * carril, z: g.az + g.dz * d + g.dx * carril, dx: g.dx, dz: g.dz };
}

/** Posición del coche y dirección en la que va. */
export function donde(c: Coche) {
  const q = punto(c.via, c.s, c.carril, c.cache);
  return { x: q.x, z: q.z, dx: q.dx * c.sentido, dz: q.dz * c.sentido };
}

/** Los que circulan van y vuelven a empezar dentro de [a, b]; los de un carril llevan todos la misma velocidad. */
export function avanzar(c: Coche, dt: number) {
  if (c.aparcado) return;
  const L = c.b - c.a;
  c.s = c.a + ((((c.s - c.a + c.vel * c.sentido * dt) % L) + L) % L);
}

/** Reparte los coches por las calles a menos de 380 m de la ruta: primero las de la ruta (se ven siempre); de las que la
 *  cruzan y de los aparcados, los que quepan hasta el tope, al azar. */
export function repartir(calles: [number, number[], number][], ruta: V3[], tactil: boolean, azar = Math.random): Coche[] {
  const coches: Coche[] = [];
  const pesoMovil = [0.34, 0.1, 0.2, 0.31, 0.05], pesoAparcado = [0.06, 0.04, 0.3, 0.6, 0];
  const elegir = (pesos: number[]) => { let r = azar(); for (let i = 0; i < pesos.length; i++) if ((r -= pesos[i]) < 0) return i; return 3; };
  const cercaRuta = (x: number, z: number) => {
    let d = Infinity;
    for (let i = 0; i + 1 < ruta.length; i++) {
      const [ax, , az] = ruta[i], [bx, , bz] = ruta[i + 1], ex = bx - ax, ez = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)));
      d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
    }
    return d;
  };
  const maxMoviles = tactil ? 420 : 600, maxAparcados = tactil ? 300 : 500, R = 380;
  let moviles = 0;
  const aparcadosTodos: Coche[] = [];
  const otros: Coche[] = [];
  const vias = calles.map(([ancho, pts, unico]) => {
    const v = via(pts);
    let a = Infinity, b = -Infinity, pegada = 0;
    for (let s = 0; s <= v.largo; s += 10) {
      const q = punto(v, s, 0, { k: 0 }), d = cercaRuta(q.x, q.z);
      if (d < R) { a = Math.min(a, s); b = Math.max(b, s); }
      if (d < 20) pegada += 10;
    }
    // de la ruta: la recorre al menos 100 m (las que solo la cruzan la tocan en 10 o 20 m)
    return { ancho, unico, v, a, b, enRuta: pegada >= 100 };
  }).filter((q) => q.b - q.a >= 40).sort((p, q) => +q.enRuta - +p.enRuta);
  for (const { ancho, unico, v, a, b, enRuta } of vias) {
    const avenida = ancho > 15;
    const carriles: [number, 1 | -1][] = avenida
      ? unico ? [[-5, 1], [-1.7, 1], [1.7, 1], [5, 1]] : [[2.2, 1], [5.6, 1], [-2.2, -1], [-5.6, -1]]
      : unico ? [[0, 1]] : [[1.6, 1], [-1.6, -1]];
    for (const [carril, sentido] of carriles) {
      const vel = (avenida ? 9 : 6) + azar() * 4; // todos los de un carril a la misma velocidad: nunca se pisan
      // hasta b - 14: el hueco de la vuelta nunca baja del largo de un autobús
      for (let s = a + azar() * 30; s < b - 14; s += (enRuta ? 26 : avenida ? 48 : 60) + azar() * (enRuta ? 35 : 60)) {
        const c: Coche = { tipo: avenida ? elegir(pesoMovil) : elegir([0.4, 0.1, 0.2, 0.3, 0]), via: v, s, a, b, carril, sentido, vel, cache: { k: 0 }, aparcado: false };
        if (enRuta && moviles < maxMoviles) { coches.push(c); moviles++; } else if (!enRuta) otros.push(c);
      }
    }
    // aparcados junto a la acera de las calles laterales
    if (!avenida)
      for (const lado of [-1, 1])
        for (let s = a + 3 + azar() * 4; s < b - 3; s += 6.4 + azar() * 1.2) {
          const cache = { k: 0 }, q = punto(v, s, lado * (ancho / 2 - 1.15), cache);
          if (azar() < 0.25 || cercaRuta(q.x, q.z) > 300) continue;
          aparcadosTodos.push({ tipo: elegir(pesoAparcado), via: v, s, a, b, carril: lado * (ancho / 2 - 1.15), sentido: 1, vel: 0, cache, aparcado: true });
        }
  }
  const barajar = (l: Coche[]) => { for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(azar() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
  coches.push(...barajar(otros).slice(0, Math.max(0, maxMoviles - moviles)), ...barajar(aparcadosTodos).slice(0, maxAparcados));
  return coches;
}
