import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ARRANQUE, CASA, CRUCE, EN_CASA, INICIO, PANTALLAS, PARADA, PLANOS, TOTAL, ZONAS,
  enParada, estado, finParada, fondo, paradaSiguiente, planoEn, sZona, segundoZona, tauDe, tauZona, zonaCercana, zonaEn,
} from "./vuelo.ts";
import { dist, enPantalla, type Joint } from "./pelicula.ts";

const FIN = tauZona(CASA);
/** Trechos en los que puede estar fuera de cuadro: sale por la izquierda antes de entrar en su calle, y salta hacia casa. */
const FUERA = [
  [INICIO[4], INICIO[4] + 1.1],
  [INICIO[4] + 3.6, INICIO[5] + 0.7],
];
const fuera = (tau: number) => FUERA.some(([a, b]) => tau >= a && tau <= b);

test("planos: cada uno es la suma de sus golpes, van en orden y los fundidos no saltan", () => {
  for (const p of PLANOS) assert.ok(Math.abs(p.golpes.reduce((s, g) => s + g.dura, 0) - p.viaje) < 1e-9, `${p.id}: los golpes no suman su viaje`);
  assert.ok(INICIO.every((t, i) => !i || t > INICIO[i - 1]));
  for (let i = 1; i < PLANOS.length; i++) {
    const antes = fondo(INICIO[i] - 1e-4), dentro = fondo(INICIO[i] + 1e-4), casi = fondo(INICIO[i] + CRUCE - 1e-4), despues = fondo(INICIO[i] + CRUCE + 1e-4);
    assert.equal(antes.b, null);
    assert.ok(dentro.b && dentro.mezcla < 0.01 && Math.abs(dentro.a.t - antes.a.t) < 0.01, `salto al empezar el fundido ${i}`);
    assert.ok(casi.b && casi.mezcla > 0.99 && Math.abs(casi.b.t - despues.a.t) < 0.01 && Math.abs(casi.b.zoom - despues.a.zoom) < 0.02, `salto al acabar el fundido ${i}`);
    assert.equal(despues.a.plano, i);
  }
  for (let tau = 0; tau <= TOTAL; tau += 0.05) {
    const f = fondo(tau);
    for (const t of [f.a, f.b]) if (t) assert.ok(t.t >= 0 && t.t < PLANOS[t.plano].dura, `fuera del vídeo en ${tau}`);
    assert.ok(f.a.zoom >= 1 && Math.abs(f.giro) < 0.03, `la cámara gira demasiado en ${tau}`);
  }
});

test("zonas: cada una cae en su plano, dentro de su vídeo y en orden", () => {
  ZONAS.forEach((z, k) => {
    assert.equal(planoEn(tauZona(k)), z.plano, `${z.id} no cae en su plano`);
    assert.ok(tauZona(k) > INICIO[z.plano] + CRUCE, `${z.id} cae en un fundido`);
    assert.ok(segundoZona(k) > 0 && segundoZona(k) < PLANOS[z.plano].dura);
    if (k) assert.ok(tauZona(k) > tauZona(k - 1) + 3, "dos zonas casi juntas");
  });
});

test("scroll: bajar siempre avanza, y en cada parada se queda quieto", () => {
  assert.equal(tauDe(0), 0);
  assert.equal(tauDe(ARRANQUE), 0);
  let antes = 0;
  for (let s = 0; s <= PANTALLAS + 0.5; s += 0.01) {
    const t = tauDe(s);
    assert.ok(t >= antes - 1e-9, `retrocede en ${s}`);
    antes = t;
  }
  ZONAS.forEach((_z, k) => {
    const s = sZona(k);
    assert.ok(Math.abs(tauDe(s) - tauZona(k)) < 1e-9);
    assert.equal(tauDe(s - PARADA / 2 + 0.01), tauDe(s + PARADA / 2 - 0.01), "la parada no está quieta");
    assert.equal(zonaEn(s), k);
    assert.equal(zonaEn(s + PARADA / 2 + 0.05), null);
    assert.equal(zonaCercana(s + 0.3), k);
    assert.ok(Math.abs(finParada(k) - (s + PARADA / 2)) < 1e-9);
    assert.ok(enParada(s));
  });
  assert.ok(Math.abs(PANTALLAS - finParada(CASA)) < 1e-9);
  // al dejar de bajar sigue hasta la parada siguiente; al dejar de subir, a la anterior (o al principio)
  const entre = (sZona(0) + sZona(1)) / 2;
  assert.equal(paradaSiguiente(entre, 1), sZona(1));
  assert.equal(paradaSiguiente(entre, -1), sZona(0));
  assert.equal(paradaSiguiente(sZona(0) / 2, -1), 0);
  assert.equal(paradaSiguiente(PANTALLAS, 1), sZona(CASA));
  assert.ok(!enParada(entre));
});

test("el muñeco no se sale de cuadro, no atraviesa la cámara y no pega saltos", () => {
  for (const aspecto of [16 / 9, 4 / 3]) {
    let prev = estado(0, 0);
    for (let tau = 0.01; tau <= FIN; tau += 0.01) {
      const e = estado(tau, 0);
      const [x, y] = enPantalla(e.pos, aspecto);
      if (!fuera(tau)) {
        assert.ok(Math.abs(x) < 0.92 && y > -0.85 && y < 0.72, `fuera de cuadro en ${tau.toFixed(2)} (plano ${PLANOS[planoEn(tau)].id}): ${x.toFixed(2)}, ${y.toFixed(2)}`);
      }
      assert.ok(e.pos[2] < -2.5, `demasiado cerca de la cámara en ${tau.toFixed(2)}`);
      if (!fuera(tau)) assert.ok(dist(prev.pos, e.pos) < 0.3, `salta en ${tau.toFixed(2)}: ${dist(prev.pos, e.pos).toFixed(2)}`);
      for (const k of Object.keys(e.pose) as Joint[]) assert.ok(Math.abs(e.pose[k] - prev.pose[k]) < 0.25, `${k} salta en ${tau.toFixed(2)}`);
      if (e.ancla && !fuera(tau)) assert.ok(e.ancla[1] - e.pos[1] > 1, `la telaraña no cuelga de arriba en ${tau.toFixed(2)}`);
      prev = e;
    }
  }
});

test("en cada parada se queda colgado mirándote; en casa, agachado en su cuarto", () => {
  ZONAS.forEach((z, k) => {
    for (const t of [0, 1.3, 2.9]) {
      const e = estado(tauZona(k), t);
      if (k === CASA) {
        assert.equal(e.ancla, null);
        assert.ok(dist(e.pos, EN_CASA) < 0.05);
      } else {
        assert.ok(e.ancla && e.ancla[1] - e.pos[1] > 6, `${z.id}: no está colgado`);
        assert.ok(e.hilo > 0.99);
      }
      assert.ok(e.frente[2] > 0.5, `${z.id}: no mira a la cámara`);
    }
    // y quieto: la parada entera es el mismo punto del recorrido
    assert.equal(fondo(tauDe(sZona(k) - 0.3)).a.t, fondo(tauDe(sZona(k) + 0.3)).a.t);
  });
});

test("de camino va de espaldas, con la cámara detrás, y se balancea de lado a lado", () => {
  const i = PLANOS.findIndex((p) => p.id === "calle");
  let lados = new Set<number>(), espaldas = 0, n = 0;
  for (let tau = INICIO[i] + CRUCE; tau < tauZona(1) - 1; tau += 0.05, n++) {
    const e = estado(tau);
    if (e.ancla) lados.add(Math.sign(e.ancla[0]));
    if (e.frente[2] < -0.8) espaldas++;
  }
  assert.deepEqual([...lados].sort(), [-1, 1], "la telaraña siempre al mismo lado");
  assert.ok(espaldas / n > 0.8, "no va de espaldas a la cámara");
});
