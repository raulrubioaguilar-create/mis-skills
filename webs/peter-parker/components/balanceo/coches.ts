// El tráfico dibujado: taxis amarillos (berlina y furgoneta), SUV negros, coches de calle y autobuses, con su silueta
// de verdad (perfil lateral extruido, pasos de rueda, cristales, ruedas y luces). Dónde va cada uno: lib/trafico.ts.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { avanzar, donde, repartir, type Coche } from "@/lib/trafico";
import type { V3 } from "@/lib/pelicula";

type Perfil = { L: number; w: number; cuerpo: number[]; cristal: number[]; techo: number[]; ruedas: [number, number, number]; faro: number; taxi?: boolean };
// x hacia delante desde la trasera, y hacia arriba; metros
const arco = (c: number, r: number, y0: number) => [-1, -0.92, -0.7, -0.38, 0, 0.38, 0.7, 0.92, 1].flatMap((s) => [c + s * r, Math.max(y0, y0 + Math.sqrt(1 - s * s) * (r + 0.02) - 0.03)]);
const BERLINA: Perfil = {
  L: 4.85, w: 1.74, faro: 0.72, ruedas: [0.33, 1.05, 3.85],
  cuerpo: [0.08, 0.3, ...arco(1.05, 0.42, 0.3), ...arco(3.85, 0.42, 0.3), 4.8, 0.32, 4.9, 0.5, 4.88, 0.72, 4.6, 0.86, 3.6, 0.97, 1.2, 0.99, 0.35, 0.96, 0.05, 0.86, 0, 0.55],
  cristal: [1.12, 0.96, 3.62, 0.96, 2.95, 1.42, 1.62, 1.44], techo: [1.6, 1.39, 2.97, 1.37, 2.92, 1.47, 1.66, 1.49],
};
const SUV: Perfil = {
  L: 5.6, w: 1.92, faro: 0.95, ruedas: [0.4, 1.25, 4.45],
  cuerpo: [0.1, 0.38, ...arco(1.25, 0.5, 0.38), ...arco(4.45, 0.5, 0.38), 5.55, 0.42, 5.62, 0.7, 5.6, 1.05, 5.3, 1.15, 4.2, 1.2, 0.6, 1.22, 0.05, 1.18, 0, 0.7],
  cristal: [0.15, 1.19, 4.25, 1.19, 3.55, 1.82, 0.2, 1.85], techo: [0.15, 1.8, 3.6, 1.78, 3.55, 1.9, 0.2, 1.93],
};
const FURGONETA: Perfil = {
  L: 4.4, w: 1.62, faro: 0.78, ruedas: [0.32, 0.95, 3.65],
  cuerpo: [0.08, 0.32, ...arco(0.95, 0.4, 0.32), ...arco(3.65, 0.4, 0.32), 4.38, 0.36, 4.42, 0.62, 4.35, 0.88, 4.0, 0.98, 3.5, 1.02, 0.1, 1.02, 0, 0.6],
  cristal: [0.05, 1.0, 3.55, 1.0, 2.85, 1.75, 0.1, 1.78], techo: [0.08, 1.74, 2.9, 1.72, 2.86, 1.84, 0.1, 1.86],
};
const AUTOBUS: Perfil = {
  L: 12.2, w: 2.45, faro: 0.8, ruedas: [0.5, 2.3, 9.3],
  cuerpo: [0.05, 0.35, ...arco(2.3, 0.56, 0.35), ...arco(9.3, 0.56, 0.35), 12.15, 0.35, 12.2, 1.2, 0, 1.2],
  cristal: [0.05, 1.19, 12.18, 1.19, 12.1, 2.55, 0.1, 2.55], techo: [0, 2.5, 12.2, 2.5, 12.1, 3.05, 0.1, 3.05],
};

/** Extruye un perfil lateral a lo ancho y lo deja con el morro hacia +z, centrado. */
function extruir(xy: number[], ancho: number, L: number, bisel: number) {
  const s = new THREE.Shape();
  s.moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) s.lineTo(xy[i], xy[i + 1]);
  const g = new THREE.ExtrudeGeometry(s, { depth: ancho, bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 1 });
  return g.translate(0, 0, -ancho / 2).rotateY(-Math.PI / 2).translate(0, 0, -L / 2);
}
function modelo(p: Perfil) {
  const pintura = mergeGeometries([extruir(p.cuerpo, p.w, p.L, 0.05), extruir(p.techo, p.w - 0.06, p.L, 0.02)]);
  const cristal = extruir(p.cristal, p.w - 0.16, p.L, 0.02);
  const [r, zA, zD] = p.ruedas;
  const ruedas = mergeGeometries([zA, zD].flatMap((z) => [-1, 1].map((lado) => new THREE.CylinderGeometry(r, r, 0.26, 12).rotateZ(Math.PI / 2).translate(lado * (p.w / 2 - 0.02), r, z - p.L / 2))));
  // luces: faros blancos delante, pilotos rojos detrás y, en los taxis, el letrero del techo
  const luz: THREE.BufferGeometry[] = [];
  const color = (g: THREE.BufferGeometry, c: number) => {
    const k = new THREE.Color(c), n = g.attributes.position.count;
    g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [k.r, k.g, k.b][i % 3]), 3));
    return g;
  };
  for (const lado of [-1, 1]) {
    luz.push(color(new THREE.BoxGeometry(0.34, 0.13, 0.06).translate(lado * (p.w / 2 - 0.22), p.faro, p.L / 2 + 0.03), 0xfff3d6));
    luz.push(color(new THREE.BoxGeometry(0.3, 0.12, 0.06).translate(lado * (p.w / 2 - 0.2), p.faro + 0.05, -p.L / 2 - 0.03), 0xff1a10));
  }
  if (p.taxi) {
    const techo = Math.max(...p.techo.filter((_, i) => i % 2));
    luz.push(color(new THREE.BoxGeometry(0.72, 0.26, 0.22).translate(0, techo + 0.14, 0.1), 0xffe9a0));
  }
  return { pintura, cristal, ruedas, luces: mergeGeometries(luz) };
}

// en el orden de los tipos de lib/trafico.ts
const TIPOS = [
  { p: { ...BERLINA, taxi: true }, colores: [0xf6b40e] }, // taxi
  { p: { ...FURGONETA, taxi: true }, colores: [0xf6b40e] }, // taxi furgoneta
  { p: SUV, colores: [0x0b0b0d, 0x15171a] }, // los coches negros de Manhattan
  { p: BERLINA, colores: [0xe8e8e8, 0x9aa0a6, 0x2b2f36, 0x1d2a44, 0x7a1414, 0x3c3c3c] },
  { p: AUTOBUS, colores: [0xf2f2f2] },
];

/** Pone el tráfico en la escena y devuelve la función que lo mueve. */
export function ponerCoches(escena: THREE.Scene, calles: [number, number[], number][], ruta: V3[], tactil: boolean) {
  const coches = repartir(calles, ruta, tactil);
  const pintura = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.45, envMapIntensity: 1.3 });
  const cristal = new THREE.MeshStandardMaterial({ color: 0x10151b, roughness: 0.06, metalness: 0.85, envMapIntensity: 1.6 });
  const goma = new THREE.MeshStandardMaterial({ color: 0x161617, roughness: 0.85 });
  const luces = new THREE.MeshBasicMaterial({ vertexColors: true });
  const grupos = TIPOS.map((t, k) => {
    const lista = coches.filter((c) => c.tipo === k);
    const m = modelo(t.p);
    const partes = [new THREE.InstancedMesh(m.pintura, pintura, lista.length), new THREE.InstancedMesh(m.cristal, cristal, lista.length), new THREE.InstancedMesh(m.ruedas, goma, lista.length), new THREE.InstancedMesh(m.luces, luces, lista.length)];
    partes[0].castShadow = true;
    lista.forEach((_, i) => partes[0].setColorAt(i, new THREE.Color(t.colores[Math.floor(Math.random() * t.colores.length)])));
    for (const p of partes) { p.frustumCulled = false; escena.add(p); }
    return { lista, partes };
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), UNO = new THREE.Vector3(1, 1, 1);
  function colocar(c: Coche, i: number, partes: THREE.InstancedMesh[]) {
    const q = donde(c);
    Q.setFromAxisAngle(Y, Math.atan2(q.dx, q.dz));
    M.compose(P.set(q.x, 0, q.z), Q, UNO);
    for (const p of partes) p.setMatrixAt(i, M);
  }
  for (const g of grupos) g.lista.forEach((c, i) => colocar(c, i, g.partes));
  return function mover(dt: number) {
    for (const g of grupos) {
      let cambia = false;
      g.lista.forEach((c, i) => {
        if (c.aparcado) return;
        avanzar(c, dt);
        colocar(c, i, g.partes);
        cambia = true;
      });
      if (cambia) for (const p of g.partes) p.instanceMatrix.needsUpdate = true;
    }
  };
}
