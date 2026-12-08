import { test } from "node:test";
import assert from "node:assert/strict";
import { CASA, PUENTE, VENTANA, ciudad, type Caja, type V3 } from "./ciudad.ts";
import { TRAMOS, camara, dist, estado, inicioTramo } from "./ruta.ts";

const { cajas } = ciudad();
const ENTRA = inicioTramo(TRAMOS.length - 1); // el último tramo cruza la ventana: ahí sí entra en la casa
const pasos = (hasta: number, d = 0.0005) => Array.from({ length: Math.floor(hasta / d) + 1 }, (_, i) => i * d);

const dentro = (p: V3, c: Caja, m: number) =>
  Math.abs(p[0] - c.x) < c.w / 2 + m && Math.abs(p[2] - c.z) < c.d / 2 + m && p[1] > c.y - m && p[1] < c.y + c.h - 0.05;
const enTorre = (p: V3) =>
  PUENTE.torres.some((x) => Math.abs(p[0] - x) < 3.5 && Math.abs(Math.abs(p[2]) - PUENTE.medio) < 3.5 && p[1] < PUENTE.alto + 2);

test("ruta: sin saltos, ni el muñeco ni la cámara", () => {
  let antes = estado(0).pos, cam = camara(0).pos, paso = 0;
  for (const p of pasos(1)) {
    const e = estado(p).pos, c = camara(p).pos;
    assert.ok(dist(e, antes) < 6, `muñeco salta ${dist(e, antes).toFixed(1)} m en p=${p}`);
    const d = dist(c, cam);
    assert.ok(d < 20, `cámara salta ${d.toFixed(1)} m en p=${p}`);
    assert.ok(Math.abs(d - paso) < 2.5, `cámara da un tirón (${paso.toFixed(2)} → ${d.toFixed(2)} m) en p=${p}`);
    antes = e; cam = c; paso = d;
  }
});

test("ruta: el muñeco nunca atraviesa un edificio ni las torres del puente", () => {
  for (const p of pasos(ENTRA)) {
    const e = estado(p).pos;
    assert.ok(e[1] > 2, `a ras de suelo en p=${p}`);
    const c = cajas.find((c) => dentro(e, c, 0.3));
    assert.ok(!c, `dentro de un edificio (${c?.x}, ${c?.z}, h ${c?.h?.toFixed(0)}) en p=${p}: ${e.map((v) => v.toFixed(1))}`);
    assert.ok(!enTorre(e), `dentro de una torre del puente en p=${p}`);
  }
});

test("ruta: la cámara tampoco, hasta que se asoma a la ventana", () => {
  for (const p of pasos(ENTRA)) {
    const k = camara(p).pos;
    const c = cajas.find((c) => dentro(k, c, 0.5));
    assert.ok(!c, `cámara dentro de un edificio (${c?.x}, ${c?.z}, h ${c?.h?.toFixed(0)}) en p=${p}: ${k.map((v) => v.toFixed(1))}`);
    assert.ok(!enTorre(k), `cámara dentro de una torre en p=${p}`);
  }
});

test("ruta: cada telaraña de calle se engancha en una pared más alta que el ancla", () => {
  for (const t of TRAMOS) {
    if (t.tipo !== "pendulo" || PUENTE.torres.includes(t.k[0])) continue;
    const k = t.k;
    const pared = cajas.find(
      (c) => Math.abs(Math.abs(c.z - k[2]) - c.d / 2) < 0.6 && Math.abs(k[0] - c.x) < c.w / 2 && c.y + c.h >= k[1],
    );
    assert.ok(pared, `ancla sin pared en ${k.map((v) => v.toFixed(0))}`);
  }
});

test("ruta: acaba dentro de su cuarto, con la cámara detrás de él", () => {
  const e = estado(1).pos, k = camara(1).pos;
  assert.ok(dentro(e, CASA, 0), "el muñeco no ha entrado");
  assert.ok(k[2] < VENTANA[2] && dentro(k, CASA, 0), "la cámara no ha entrado");
});
