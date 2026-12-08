// Una Nueva York de bolsillo a escala real, en metros: x hacia el este, y hacia arriba, z hacia el sur.
// La ruta de la escena manda: la calle, el puente y los tejados por los que pasa se fijan a mano y el
// resto se genera alrededor con una semilla, así la ciudad sale siempre igual.

export type V3 = [number, number, number];
/** Caja de edificio: centro en planta (x, z), ancho en x (w), fondo en z (d), base (y) y alto (h). */
export type Caja = { x: number; z: number; w: number; d: number; y: number; h: number; zona: 0 | 1 | 2; s: number };
export type Tanque = { x: number; y: number; z: number; r: number };

export const CALLE_M = 18; // media anchura de la calle de la ruta en Manhattan
export const CALLE_Q = 11; // y en Queens
export const AVENIDAS_M = [-700, -440, -180, 80, 340]; // media anchura 15
export const AVENIDAS_Q = Array.from({ length: 14 }, (_, k) => 960 + 120 * k); // media anchura 8
export const RIO = { x0: 560, x1: 950 };
export const PUENTE = { x0: 520, x1: 990, y: 34, torres: [630, 830], alto: 112, medio: 13 };

// los sitios de la historia
export const TORRE: Caja = { x: -135, z: -45, w: 50, d: 50, y: 0, h: 240, zona: 0, s: 0.42 };
export const TORRE_ALTA: Caja[] = [
  { x: -135, z: -45, w: 40, d: 40, y: 240, h: 60, zona: 0, s: 0.42 },
  { x: -135, z: -45, w: 30, d: 30, y: 300, h: 20, zona: 0, s: 0.42 },
];
export const INSTITUTO: Caja = { x: 1500, z: 45, w: 100, d: 68, y: 0, h: 18, zona: 2, s: 0.31 };
export const CASA: Caja = { x: 1740, z: -29, w: 36, d: 36, y: 0, h: 21, zona: 2, s: 0.77 };
/** Su ventana, en la fachada sur de su casa: centro del hueco (encaja con la rejilla de ventanas del
 *  ladrillo: 2,8 m de paso, 3,2 m por piso) y el suelo de la escalera de incendios, bajo el alféizar. */
export const VENTANA: V3 = [1740.2, 14.62, -11];
export const HUECO = { w: 1.79, h: 1.86 };
export const SUELO_ESCALERA = 13.4;
/** Tejados donde aterriza en Queens: [x, alto]; todos en la fila norte de la calle, centro z = -29. */
export const TEJADOS: [number, number][] = [[1290, 20], [1414, 18], [1534, 22], [1704, 27]];

/** Aleatorio con semilla (mulberry32): la misma ciudad en cada visita. */
export function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const solapa = (a: Caja, b: Caja, m = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + m;

/** Toda la ciudad: edificios (algunos en varios cuerpos) y depósitos de agua en los tejados bajos. */
export function ciudad(): { cajas: Caja[]; tanques: Tanque[] } {
  const r = azar(7);
  const reservados: Caja[] = [
    TORRE, INSTITUTO, CASA,
    ...TEJADOS.map(([x, h]): Caja => ({ x, z: -29, w: 26, d: 36, y: 0, h, zona: 2, s: r() })),
    // los anclajes de piedra del puente
    { x: 520, z: 0, w: 40, d: 30, y: 0, h: 30, zona: 2, s: 0.1 },
    { x: 990, z: 0, w: 40, d: 30, y: 0, h: 30, zona: 2, s: 0.2 },
  ];
  const cajas: Caja[] = [...reservados, ...TORRE_ALTA];
  const tanques: Tanque[] = [];

  const lote = (x0: number, x1: number, z0: number, z1: number, alto: (cx: number, cz: number) => number, zona: 0 | 1, escalonar: boolean) => {
    let x = x0;
    while (x1 - x > 8) {
      const ancho = Math.min(x1 - x, zona ? 14 + r() * 16 : 22 + r() * 34);
      const c: Caja = { x: x + ancho / 2, z: (z0 + z1) / 2, w: ancho, d: z1 - z0, y: 0, h: alto(x + ancho / 2, (z0 + z1) / 2), zona, s: r() };
      x += ancho;
      if (reservados.some((q) => solapa(c, q, 1))) continue;
      if (escalonar && c.h > 110) {
        // rascacielos con retranqueos: cuerpo, fuste y remate cada vez más estrechos
        const h1 = c.h * 0.55, h2 = c.h * 0.3;
        cajas.push({ ...c, h: h1 });
        cajas.push({ ...c, y: h1, h: h2, w: c.w * 0.74, d: c.d * 0.74 });
        cajas.push({ ...c, y: h1 + h2, h: c.h - h1 - h2, w: c.w * 0.5, d: c.d * 0.5 });
      } else cajas.push(c);
      if (c.h < 60 && r() < 0.32) tanques.push({ x: c.x + (r() - 0.5) * c.w * 0.5, y: c.h, z: c.z + (r() - 0.5) * c.d * 0.5, r: 2 + r() * 1.5 });
    }
  };

  // Manhattan: avenidas norte-sur, calles cada 80 m; dos grupos de rascacielos (Midtown y el sur)
  const altoM = (x: number, z: number) => {
    const mid = Math.exp(-((x + 120) ** 2 + (z + 160) ** 2) / 420 ** 2);
    const sur = Math.exp(-((x + 260) ** 2 + (z - 820) ** 2) / 300 ** 2);
    return Math.max(25, (45 + 270 * mid + 230 * sur) * (0.4 + 0.6 * r()));
  };
  // la calle de la ruta tiene paredes altas y continuas para colgarse
  // (junto a la torre, más bajas: se tira por encima de ellas)
  const frenteM = (x: number) => (x < -40 ? 140 + 30 * r() : x < 300 ? 220 + 70 * r() : x < 420 ? 150 + 40 * r() : 130 + 25 * r());
  const xsM = [...AVENIDAS_M, 575];
  for (let k = 0; k < xsM.length - 1; k++) {
    const x0 = xsM[k] + 15, x1 = Math.min(xsM[k + 1] - 15, RIO.x0 - 5);
    for (let zc = -1520; zc < 900; zc += 80) {
      const z0 = zc + (zc === 0 ? CALLE_M : 9), z1 = zc + 80 - (zc + 80 === 0 ? CALLE_M : 9), zm = (z0 + z1) / 2;
      for (const [a, b] of [[z0, zm], [zm, z1]]) {
        const aRuta = (a === CALLE_M || b === -CALLE_M) && x1 > -170;
        lote(x0, x1, a, b, aRuta ? (cx) => frenteM(cx) : altoM, 0, !aRuta);
      }
    }
  }

  // Queens: avenidas cada 120 m, calles cada 90; Long Island City alta junto al río, el resto bajo
  for (let k = 0; k < AVENIDAS_Q.length - 1; k++) {
    const x0 = AVENIDAS_Q[k] + 8, x1 = AVENIDAS_Q[k + 1] - 8;
    for (let zc = -900; zc < 900; zc += 90) {
      const z0 = zc + (zc === 0 ? CALLE_Q : 7), z1 = zc + 90 - (zc + 90 === 0 ? CALLE_Q : 7), zm = (z0 + z1) / 2;
      for (const [a, b] of [[z0, zm], [zm, z1]]) {
        const aRuta = a === CALLE_Q || b === -CALLE_Q;
        lote(x0, x1, a, b, (cx) => {
          if (cx < 1200) return aRuta ? 110 + 20 * r() : 40 + 60 * r() * Math.exp(-(cx - 960) / 300);
          if (aRuta) return 10 + 5 * r(); // los tejados de la ruta quedan por debajo de los saltos
          return r() < 0.07 ? 25 + 20 * r() : 9 + 9 * r();
        }, 1, false);
      }
    }
  }
  return { cajas, tanques };
}
