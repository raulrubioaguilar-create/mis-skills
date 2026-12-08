import { test } from "node:test";
import assert from "node:assert/strict";
import { CRUCE, EN_CASA, INICIO, PLANOS, TOTAL, ZONAS, enLaZona, estado, fondo, inicial, irA, paso, tauZona, type Juego } from "./juego.ts";
import { dist, enPantalla, type Joint } from "./pelicula.ts";

const DT = 1 / 60;
/** Juega con un ritmo: mantiene `dentro` s, suelta `fuera` s. Devuelve todos los pasos. */
function jugar(j: Juego, segundos: number, dentro = 0.9, fuera = 0.45, cada?: (j: Juego) => void) {
  for (let t = 0; t < segundos; t += DT) {
    j = paso(j, DT, t % (dentro + fuera) < dentro);
    cada?.(j);
  }
  return j;
}
/** Juega hasta parar en la zona `k` (pulsando, sale de la anterior). */
function hastaZona(j: Juego, k: number, max = 120) {
  for (let t = 0; t < max && j.enZona !== k; t += DT) j = paso(j, DT, t % 1.35 < 0.9);
  return j;
}

test("recorrido: los planos van en orden y cada fundido es continuo", () => {
  assert.ok(INICIO.every((t, i) => !i || t > INICIO[i - 1]));
  assert.ok(Math.abs(TOTAL - (PLANOS.reduce((s, p) => s + p.dura, 0) - CRUCE * (PLANOS.length - 1))) < 1e-9);
  for (let i = 1; i < PLANOS.length; i++) {
    const antes = fondo(INICIO[i] - 1e-4), dentro = fondo(INICIO[i] + 1e-4), casi = fondo(INICIO[i] + CRUCE - 1e-4), despues = fondo(INICIO[i] + CRUCE + 1e-4);
    assert.equal(antes.b, null);
    assert.ok(dentro.b && dentro.mezcla < 0.01 && Math.abs(dentro.a.t - antes.a.t) < 0.01, `salto al empezar el fundido ${i}`);
    assert.ok(casi.b && casi.mezcla > 0.99 && Math.abs(casi.b.t - despues.a.t) < 0.01 && Math.abs(casi.b.zoom - despues.a.zoom) < 0.01, `salto al acabar el fundido ${i}`);
    assert.equal(despues.a.plano, i);
  }
  for (let tau = 0; tau <= TOTAL; tau += 0.05) {
    const f = fondo(tau);
    for (const t of [f.a, f.b]) if (t) assert.ok(t.t >= 0 && t.t < PLANOS[t.plano].dura, `fuera del vídeo en ${tau}`);
  }
});

test("quieto, no avanza: el vídeo se para y él se queda colgado", () => {
  let j = jugar(inicial(), 3); // primero se balancea
  assert.ok(j.tau > 1, "balancearse no mueve el vídeo");
  for (let t = 0; t < 6; t += DT) j = paso(j, DT, false);
  assert.equal(j.fase, "colgado");
  assert.ok(j.vel < 0.01, `el vídeo sigue a ${j.vel}`);
  const tau = j.tau;
  for (let t = 0; t < 2; t += DT) j = paso(j, DT, false);
  assert.ok(j.tau - tau < 1e-6);
});

test("nunca se sale de cuadro ni atraviesa la cámara, toque lo que toque", () => {
  for (let semilla of [7, 11, 2024, 99991]) {
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  let j = inicial(), pulsado = false, prev = j.pos;
  for (let t = 0; t < 90; t += DT) {
    if (azar() < 0.04) pulsado = !pulsado;
    j = paso(j, DT, pulsado);
    if (j.fase === "casa") break;
    const [x, y] = enPantalla(j.pos);
    assert.ok(Math.abs(x) < 1.02 && y > -1.05 && y < 1.05, `fuera de cuadro en t=${t.toFixed(2)}: ${j.pos.map((v) => v.toFixed(2))}`);
    assert.ok(j.pos[2] < -4, `demasiado cerca de la cámara en t=${t.toFixed(2)}`);
    assert.ok(dist(prev, j.pos) < 0.5, `salta en t=${t.toFixed(2)}`);
    if (j.ancla) assert.ok(j.ancla[1] - j.pos[1] > 1, `la telaraña no cuelga de arriba en t=${t.toFixed(2)}`);
    assert.ok(j.vel >= 0 && j.vel <= 2.3);
    prev = j.pos;
  }
  }
});

test("la postura no pega saltos al cambiar de fase", () => {
  let j = inicial(), antes = estado(j);
  jugar(j, 25, 0.8, 0.5, (n) => {
    const e = estado(n);
    for (const k of Object.keys(e.pose) as Joint[]) assert.ok(Math.abs(e.pose[k] - antes.pose[k]) < 0.45, `${k} salta en ${n.fase}`);
    antes = e;
    j = n;
  });
});

test("zonas: para en cada una, en orden y en su sitio, y hay que pulsar para seguir", () => {
  let j = inicial();
  const vistas: number[] = [];
  for (let k = 0; k < ZONAS.length - 1; k++) {
    j = hastaZona(j, k);
    assert.equal(j.enZona, k, `no para en ${ZONAS[k].id}`);
    assert.ok(Math.abs(j.tau - tauZona(k)) < 0.05);
    vistas.push(j.enZona!);
    const tau = j.tau;
    for (let t = 0; t < 3; t += DT) j = paso(j, DT, false);
    assert.equal(j.tau, tau, "avanza sin pulsar");
  }
  j = hastaZona(j, ZONAS.length - 1);
  assert.equal(j.enZona, ZONAS.length - 1);
  for (let t = 0; t < 3; t += DT) j = paso(j, DT, false);
  const e = estado(j);
  assert.ok(dist(e.pos, EN_CASA) < 0.01, "no acaba en su cuarto");
  assert.ok(e.frente[2] > 0.99, "no mira a la cámara");
});

test("el piloto le lleva a una zona sin tocar nada, pasando de largo las de en medio", () => {
  let j = irA(inicial(), 2);
  for (let t = 0; t < 90 && j.enZona === null; t += DT) j = paso(j, DT, false);
  assert.equal(j.enZona, 2);
  assert.ok(j.balanceos > 3, "no se ha balanceado");
  j = irA(j, 0); // hacia atrás: corte y piloto
  for (let t = 0; t < 30 && j.enZona === null; t += DT) j = paso(j, DT, false);
  assert.equal(j.enZona, 0);
});

test("con movimiento reducido se llega directo y se ve en cuadro", () => {
  for (let k = 0; k < ZONAS.length; k++) {
    const j = enLaZona(k), [x, y] = enPantalla(estado(j).pos);
    assert.equal(j.enZona, k);
    assert.ok(Math.abs(x) < 0.9 && Math.abs(y) < 0.9);
    assert.equal(fondo(j.tau).a.plano, ZONAS[k].plano);
  }
});
