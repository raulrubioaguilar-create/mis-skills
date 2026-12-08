import { test } from "node:test";
import assert from "node:assert/strict";
import { frame } from "./camera.ts";
import { segment } from "./timeline.ts";
import { desenfocar, muestra, celdas, type Campo } from "./suit.ts";

test("frame: zoom 1 centrado es cover", () => {
  const f = frame({ w: 2000, h: 1000 }, { w: 1000, h: 1000 }, { x: 0.5, y: 0.5 }, 1);
  assert.equal(f.scale, 1);
  assert.equal(f.x, -500);
  assert.equal(f.y, 0);
});

test("frame: foco en la esquina se pega al borde, nunca enseña fuera", () => {
  const f = frame({ w: 2000, h: 1000 }, { w: 1000, h: 1000 }, { x: 0, y: 0 }, 2);
  assert.equal(f.x, 0);
  assert.equal(f.y, 0);
  const g = frame({ w: 2000, h: 1000 }, { w: 1000, h: 1000 }, { x: 1, y: 1 }, 2);
  assert.equal(g.x, 1000 - 2000 * g.scale);
  assert.equal(g.y, 1000 - 1000 * g.scale);
});

test("segment: 70 % viaje, 30 % pausa", () => {
  assert.deepEqual(segment(0, 4), { i: 0, phase: "travel", t: 0 });
  assert.equal(segment(0.2, 4).phase, "hold");
  assert.equal(segment(0.2, 4).i, 0);
  assert.equal(segment(1, 4).i, 3);
  assert.equal(segment(1, 4).t, 1);
  assert.equal(segment(-1, 4).i, 0);
});

test("desenfocar: un campo liso sigue liso y un punto conserva su masa", () => {
  const liso: Campo = { d: new Float32Array(40 * 30).fill(0.7), w: 40, h: 30, f: 1 };
  for (const v of desenfocar(liso, 3).d) assert.ok(Math.abs(v - 0.7) < 1e-5);
  const punto: Campo = { d: new Float32Array(40 * 30), w: 40, h: 30, f: 1 };
  punto.d[15 * 40 + 20] = 1;
  const suma = desenfocar(punto, 2).d.reduce((s, v) => s + v, 0);
  assert.ok(Math.abs(suma - 1) < 1e-4);
});

test("muestra: interpola en una rampa y celdas separa piel de pelo", () => {
  const rampa: Campo = { d: Float32Array.from({ length: 4 * 4 }, (_, i) => i % 4), w: 4, h: 4, f: 2 };
  assert.ok(Math.abs(muestra(rampa, 3, 3) - 1) < 1e-6); // centro de la celda 1
  const px = new Uint8ClampedArray([220, 170, 140, 255, 30, 25, 20, 255, 250, 250, 250, 255, 0, 0, 0, 0]);
  const [alfa, piel, , oscuro] = celdas(px, 4, 1, 4);
  assert.equal(alfa.d[0], 0.75);
  assert.equal(piel.d[0], 0.25);
  assert.equal(oscuro.d[0], 0.25); // el blanco (dientes) no cuenta
});
