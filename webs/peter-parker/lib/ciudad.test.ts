import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ciudad, inicio, paso, seguir, sEn, type Entrada, type Jugador } from "./ciudad.ts";
import { dist } from "./pelicula.ts";

const c = ciudad(JSON.parse(readFileSync(new URL("../public/ciudad/datos.json", import.meta.url), "utf8")));
const DT = 1 / 60;
const PILOTO: Entrada = { tela: false, giro: 0, auto: true };

/** Avanza hasta que se cuelga en una parada o se acaba el tiempo. */
function hasta(j: Jugador, segundos: number, e = PILOTO, cada?: (j: Jugador) => void) {
  let ymin = Infinity, t = 0;
  for (; t < segundos && !j.parado; t += DT) {
    j = paso(c, j, e, DT);
    ymin = Math.min(ymin, j.pos[1]);
    cada?.(j);
  }
  return { j, ymin, t };
}
/** Parado en la parada k, llegando desde el principio. */
function enParada(k: number) {
  let j = inicio(c);
  for (let i = 0; i <= k; i++) {
    if (i > 0) j = seguir(c, j, i);
    j = hasta(j, 120).j;
    assert.equal(j.parado, true, `no llega a la parada ${i}`);
  }
  return j;
}

test("el piloto llega a las cuatro paradas en orden y se cuelga", () => {
  let j = inicio(c), ymin = Infinity;
  for (let k = 0; k <= 3; k++) {
    const r = hasta(j, 120);
    j = r.j;
    ymin = Math.min(ymin, r.ymin);
    assert.equal(j.parado, true, `parada ${k}: no llega en 120 s`);
    assert.equal(j.objetivo, k);
    if (k < 3) j = seguir(c, j, k + 1);
  }
  assert.ok(ymin > 8, `baja hasta ${ymin.toFixed(1)} m`);
});

test("colgado en una parada no se mueve con el dedo", () => {
  let j = enParada(0);
  for (let t = 0; t < 3; t += DT) j = paso(c, j, { tela: true, giro: 1, auto: false }, DT);
  assert.equal(j.parado, true);
  assert.ok(dist(j.pos, j.colgado![1]) < 2.5, `se ha ido ${dist(j.pos, j.colgado![1]).toFixed(1)} m`);
});

test("tras seguir no vuelve a la parada anterior", () => {
  let j = seguir(c, enParada(1), 2);
  let smax = -Infinity, peor = 0;
  const r = hasta(j, 120, PILOTO, (j) => {
    const { s } = sEn(c, j.pos[0], j.pos[2]);
    smax = Math.max(smax, s);
    peor = Math.max(peor, smax - s);
  });
  assert.ok(peor <= 30, `retrocede ${peor.toFixed(0)} m`);
  assert.equal(r.j.parado, true);
  assert.equal(r.j.objetivo, 2);
});

test("a una parada de atrás da la vuelta y pasa de largo las de en medio", () => {
  const r = hasta(seguir(c, enParada(2), 0), 150);
  assert.equal(r.j.parado, true, "no llega en 150 s");
  assert.equal(r.j.objetivo, 0);
});

test("a una parada lejana pasa de largo las de en medio", () => {
  const r = hasta(seguir(c, inicio(c), 3), 150);
  assert.equal(r.j.parado, true, "no llega en 150 s");
  assert.equal(r.j.objetivo, 3);
});

test("elegir la parada en la que ya está no la suelta", () => {
  const j = enParada(1);
  const k = seguir(c, j, 1);
  assert.equal(k.parado, true);
  assert.deepEqual(k.colgado, j.colgado);
});

test("desde 12 salidas al azar llega a la parada que toca", () => {
  let s = 12345;
  const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let n = 0; n < 12; n++) {
    const rumbo = r() * 2 * Math.PI;
    const j0: Jugador = {
      ...inicio(c),
      pos: [-350 + r() * 600, 30 + r() * 30, -650 + r() * 900],
      rumbo,
      vel: [-Math.sin(rumbo) * 20, 0, -Math.cos(rumbo) * 20],
      objetivo: Math.floor(r() * 4),
    };
    const fin = hasta(j0, 240);
    assert.equal(fin.j.parado, true, `salida ${n} (${j0.pos.map(Math.round)}) hacia ${j0.objetivo}: no llega`);
    assert.equal(fin.j.objetivo, j0.objetivo);
  }
});
