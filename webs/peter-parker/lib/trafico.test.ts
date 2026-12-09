import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { avanzar, donde, repartir, type Coche } from "./trafico.ts";
import type { DatosCiudad } from "./ciudad.ts";
import type { V3 } from "./pelicula.ts";

const d: DatosCiudad = JSON.parse(readFileSync(new URL("../public/ciudad/datos.json", import.meta.url), "utf8"));
const ruta: V3[] = d.ruta.map(([x, z]) => [x, 0, z]);
const lcg = () => {
  let s = 12345;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
};

test("ningún coche pisa al de delante en su carril, tampoco al dar la vuelta", () => {
  const coches = repartir(d.calles, ruta, true, lcg()).filter((c) => !c.aparcado);
  const carriles = new Map<string, Coche[]>();
  const ids = new Map<object, number>();
  for (const c of coches) {
    if (!ids.has(c.via)) ids.set(c.via, ids.size);
    const k = `${ids.get(c.via)}|${c.carril}|${c.sentido}`;
    (carriles.get(k) ?? carriles.set(k, []).get(k)!).push(c);
  }
  for (let t = 0; t <= 120; t += 0.1) {
    for (const [k, lista] of carriles) {
      const orden = lista.map((c) => c.s).sort((p, q) => p - q);
      for (let i = 1; i < orden.length; i++) assert.ok(orden[i] - orden[i - 1] >= 13, `${k} a los ${t.toFixed(1)} s: ${(orden[i] - orden[i - 1]).toFixed(1)} m`);
      const { a, b } = lista[0];
      const vuelta = b - orden[orden.length - 1] + (orden[0] - a);
      assert.ok(vuelta >= 13, `${k} a los ${t.toFixed(1)} s: hueco de la vuelta ${vuelta.toFixed(1)} m`);
    }
    for (const c of coches) avanzar(c, 0.1);
  }
});

test("respeta el tope en el móvil", () => {
  const coches = repartir(d.calles, ruta, true, lcg());
  assert.ok(coches.filter((c) => !c.aparcado).length <= 420);
  assert.ok(coches.filter((c) => c.aparcado).length <= 300);
});

test("hay tráfico en la 7ª delante de la salida", () => {
  const delante = repartir(d.calles, ruta, true, lcg()).filter((c) => {
    if (c.aparcado) return false;
    const { x, z } = donde(c);
    return Math.abs(x - ruta[0][0]) < 15 && z > -560 && z < -300;
  });
  assert.ok(delante.length >= 8, `solo ${delante.length}`);
});
