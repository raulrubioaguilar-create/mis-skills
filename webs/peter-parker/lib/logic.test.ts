import { test } from "node:test";
import assert from "node:assert/strict";
import { frame } from "./camera.ts";
import { segment } from "./timeline.ts";
import { swingState, type Move } from "./swing.ts";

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

const a = { x: 100, y: 500 };
const b = { x: 900, y: 450 };
const moves: Move[] = ["pendulo", "voltereta", "tiron", "picado"];

for (const m of moves) {
  test(`swingState ${m}: empieza en a, acaba en b, sin saltos`, () => {
    const s0 = swingState(m, 0, a, b).pos;
    const s1 = swingState(m, 1, a, b).pos;
    assert.ok(Math.hypot(s0.x - a.x, s0.y - a.y) < 0.5, `inicio ${JSON.stringify(s0)}`);
    assert.ok(Math.hypot(s1.x - b.x, s1.y - b.y) < 0.5, `final ${JSON.stringify(s1)}`);
    let prev = s0;
    for (let t = 0.001; t <= 1; t += 0.001) {
      const p = swingState(m, t, a, b).pos;
      assert.ok(Math.hypot(p.x - prev.x, p.y - prev.y) < 5, `salto en t=${t.toFixed(3)}`);
      prev = p;
    }
    const rot = swingState(m, 1, a, b).rot;
    assert.ok(Math.abs(Math.sin(rot)) < 1e-9 && Math.cos(rot) > 0, `acaba de pie, rot=${rot}`);
  });
}

test("swingState pendulo: lleva telaraña en mitad del arco", () => {
  assert.notEqual(swingState("pendulo", 0.5, a, b).rope, null);
});
