import { test } from "node:test";
import assert from "node:assert/strict";
import { CRUCE, EN_CASA, MOVIMIENTOS, PLANOS, dist, enPantalla, figura, montaje, type V3 } from "./pelicula.ts";

const pasos = (d = 0.0005) => Array.from({ length: Math.floor(1 / d) + 1 }, (_, i) => Math.min(1, i * d));
const LENTE: V3 = [0, 0, 0];

test("montaje: cada plano en orden, fotogramas dentro de rango y sin volver atrás", () => {
  let antes = { plano: 0, f: -1 };
  for (const p of pasos()) {
    const m = montaje(p);
    for (const t of [m.a, m.b]) if (t) assert.ok(t.f >= 0 && t.f <= PLANOS[t.plano].n - 1, `fotograma ${t.f} fuera del plano ${t.plano} en p=${p}`);
    assert.ok(m.mezcla >= 0 && m.mezcla <= 1);
    const vis = m.b && m.mezcla > 0.5 ? m.b : m.a; // el que más se ve
    assert.ok(vis.plano >= antes.plano, `vuelve a un plano anterior en p=${p}`);
    if (vis.plano === antes.plano) assert.ok(vis.f >= antes.f - 1e-9, `el plano ${vis.plano} va hacia atrás en p=${p}`);
    antes = vis;
  }
  assert.equal(montaje(0).a.plano, 0);
  assert.equal(montaje(1).a.plano, PLANOS.length - 1);
});

test("montaje: los fundidos son continuos (nunca un corte seco ni negro)", () => {
  for (let j = 0; j < PLANOS.length - 1; j++) {
    const b = PLANOS[j].hasta;
    const antes = montaje(b - CRUCE / 2 - 1e-6), despues = montaje(b + CRUCE / 2 + 1e-6);
    assert.equal(antes.a.plano, j);
    assert.equal(despues.a.plano, j + 1);
    // justo al entrar y salir del fundido, el fotograma y el zoom casi no cambian
    const ent = montaje(b - CRUCE / 2 + 1e-4), sal = montaje(b + CRUCE / 2 - 1e-4);
    assert.ok(Math.abs(ent.a.f - antes.a.f) < 0.2 && Math.abs(ent.a.zoom - antes.a.zoom) < 0.01, `salto al empezar el fundido ${j}`);
    assert.ok(sal.b && Math.abs(sal.b.f - despues.a.f) < 0.2 && Math.abs(sal.b.zoom - despues.a.zoom) < 0.01, `salto al acabar el fundido ${j}`);
  }
});

test("muñeco: se mueve sin saltos y nunca atraviesa el objetivo", () => {
  let antes = figura(0).pos;
  for (const p of pasos()) {
    const e = figura(p).pos;
    assert.ok(dist(e, antes) < 1, `salta ${dist(e, antes).toFixed(2)} m en p=${p}`);
    assert.ok(dist(e, LENTE) > 1, `atraviesa la cámara en p=${p}: ${e.map((v) => v.toFixed(2))}`);
    antes = e;
  }
});

test("muñeco: en cada juntura pasa por delante del objetivo y la tapa", () => {
  for (const pl of PLANOS.slice(0, 3)) {
    const e = figura(pl.hasta);
    const [x, y] = enPantalla(e.pos);
    assert.ok(Math.abs(x) < 0.25 && Math.abs(y) < 0.4 && e.pos[2] > -3, `no tapa la juntura de ${pl.id}: ${e.pos.map((v) => v.toFixed(2))}`);
  }
});

test("muñeco: cada telaraña cuelga de encima de él", () => {
  for (const p of pasos(0.002)) {
    const e = figura(p);
    if (!e.ancla) continue;
    // el cielo del movimiento: en las calles se filma mirando abajo y queda hacia la cámara (+z)
    const m = MOVIMIENTOS.findLast((m) => m.de <= p)!;
    const U = m.arriba ?? PLANOS[montaje(m.de).a.plano].arriba;
    const sube = U.reduce((s, u, k) => s + u * (e.ancla![k] - e.pos[k]), 0);
    assert.ok(sube > 1, `el ancla no queda por encima en p=${p}`);
  }
});

test("muñeco: se le ve en cada plano y acaba agachado en su cuarto, mirando a la cámara", () => {
  for (let i = 0; i < PLANOS.length; i++) {
    const de = i ? PLANOS[i - 1].hasta + CRUCE : 0, a = PLANOS[i].hasta - CRUCE;
    const visto = pasos(0.002).filter((p) => p > de && p < a).some((p) => {
      const [x, y] = enPantalla(figura(p).pos);
      return figura(p).pos[2] < -2 && Math.abs(x) < 0.8 && Math.abs(y) < 0.8;
    });
    assert.ok(visto, `no se le ve en el plano ${PLANOS[i].id}`);
  }
  const fin = figura(1);
  assert.deepEqual(fin.pos, EN_CASA);
  assert.ok(fin.frente[2] > 0.99, "no mira a la cámara");
  const [x, y] = enPantalla(fin.pos);
  assert.ok(Math.abs(x) < 0.3 && y > -0.8 && y < 0, "no queda en el cuadro");
  assert.ok(MOVIMIENTOS.every((m, i) => !i || m.de > MOVIMIENTOS[i - 1].de), "movimientos desordenados");
});
