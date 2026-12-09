// Los edificios de verdad (OpenStreetMap): escaparates abajo, la fachada con su foto, cornisa arriba y la azotea con
// su caseta, sus máquinas y, a veces, el depósito de agua de madera. Debajo, aceras y asfalto; en Times Square, pantallas.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Ciudad, Edificio } from "@/lib/ciudad";
import type { V3 } from "@/lib/pelicula";

// [archivo, metros que cubre la foto, ¿cristal?]: unos 3,6 m por planta, como en Manhattan
const FACHADAS: [string, number, boolean][] = [
  ["Facade018A", 17, false], ["Facade019A", 16, true], ["Facade020A", 17, false], ["Facade021A", 78, false], ["Facade022A", 80, false],
  ["Facade024A", 62, false], ["Facade023A", 38, true], ["Facade025A", 62, false], ["Facade006", 30, true], ["Facade014", 110, false], ["Facade001", 30, true],
];
// por altura: abajo los de ladrillo de pocas plantas, arriba torres de oficinas y de cristal
const POR_ALTURA: [number, number[]][] = [[30, [0, 2, 0, 2, 9]], [80, [0, 2, 9, 3, 4, 7]], [160, [3, 4, 9, 7, 5, 6, 8]], [Infinity, [5, 6, 10, 1, 3, 8, 7]]];
const TINTES = [[1, 1, 1], [1.06, 0.97, 0.88], [0.9, 0.92, 0.97], [1.1, 1, 0.92], [0.82, 0.8, 0.78], [0.96, 0.87, 0.8]];
const TINTES_VIDRIO = [[0.85, 0.95, 1.05], [1, 1, 1], [0.8, 0.9, 0.96], [0.95, 0.95, 1]];

// los bajos: escaparates con luz, rótulos y toldos (dibujados aquí, 8 tiendas de 6 m)
const TIENDAS = [["DELI", "#1f5c3a", "#f4e9c8", 1], ["PIZZA", "#b3261e", "#fff3d6", 0], ["COFFEE", "#2b2b2b", "#e8c07a", 1], ["BAGELS", "#d9a22b", "#2a1a0a", 0], ["PHARMACY", "#0f5fa8", "#ffffff", 0], ["BAKERY", "#6b2f3a", "#fbe7d0", 1], ["DINER", "#c0392b", "#ffffff", 1], ["FLOWERS", "#2f6d5a", "#ffffff", 0]] as const;
function lienzoTiendas(luz: boolean, aniso: number) {
  const cv = document.createElement("canvas");
  cv.width = 2048; cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = luz ? "#000" : "#3a332e"; g.fillRect(0, 0, 2048, 256);
  TIENDAS.forEach(([nombre, fondo, letra, toldo], k) => {
    const x = k * 256;
    if (!luz) {
      g.fillStyle = ["#4a403a", "#5b5049", "#3d3936", "#6a5a4c"][k % 4]; g.fillRect(x, 0, 256, 256); // la piedra de los bajos
      g.fillStyle = "#26211e"; g.fillRect(x, 238, 256, 18); // zócalo
    }
    // escaparate y puerta, con la luz cálida de dentro
    const vent = g.createLinearGradient(0, 96, 0, 236);
    vent.addColorStop(0, luz ? "#8a6a3a" : "#ffdca0"); vent.addColorStop(1, luz ? "#3a2a14" : "#a87a48");
    g.fillStyle = vent; g.fillRect(x + 14, 96, 150, 140); g.fillRect(x + 176, 100, 64, 136);
    if (!luz) {
      g.fillStyle = "rgba(60,40,25,.55)"; // estantes y gente al trasluz
      for (let s = 0; s < 3; s++) g.fillRect(x + 18, 140 + s * 32, 142, 5);
      g.beginPath(); g.ellipse(x + 60 + (k % 3) * 30, 175, 11, 30, 0, 0, 7); g.fill();
      g.fillStyle = "#1d1a18"; g.fillRect(x + 12, 94, 154, 4); g.fillRect(x + 87, 96, 3, 140); g.fillRect(x + 174, 98, 68, 3); g.fillRect(x + 205, 100, 3, 136);
      g.fillStyle = "#9a8d80"; g.fillRect(x, 0, 10, 256); g.fillRect(x + 246, 0, 10, 256); // pilastras
    }
    // rótulo
    g.fillStyle = luz ? "#000" : fondo; g.fillRect(x + 12, 34, 232, 48);
    g.fillStyle = letra; g.font = "800 34px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(nombre, x + 128, 59, 220);
    if (toldo && !luz) {
      // toldo a rayas
      for (let r = 0; r < 12; r++) {
        g.fillStyle = r % 2 ? "#f2ede4" : fondo;
        g.beginPath(); g.moveTo(x + 12 + r * 19.3, 84); g.lineTo(x + 12 + (r + 1) * 19.3, 84); g.lineTo(x + 6 + (r + 1) * 20.3, 118); g.lineTo(x + 6 + r * 20.3, 118); g.fill();
      }
      g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x + 6, 118, 244, 10);
    }
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

const TIENDA = FACHADAS.length, PIEDRA = TIENDA + 1, ANCHO_TIENDAS = 48, BAJOS = 5;
const TROZO = 400; // la ciudad va en trozos para que no se dibuje lo que queda fuera de la cámara
type Bolsa = { pos: number[]; nor: number[]; uv: number[]; col: number[] };
/** Un cuadrilátero: 4 esquinas [x,y,z,u,v,luz] en el orden que lo deja mirando hacia la normal n. */
function quad(b: Bolsa, v: number[][], n: V3, tinte: number[]) {
  for (const k of [0, 1, 2, 0, 2, 3]) {
    const [x, y, z, uu, vv, cc] = v[k];
    b.pos.push(x, y, z); b.nor.push(n[0], n[1], n[2]); b.uv.push(uu, vv); b.col.push(cc * tinte[0], cc * tinte[1], cc * tinte[2]);
  }
}
/** Una moldura corrida a lo largo de una pared: frente, techo y (si es cornisa) la cara de abajo. */
function saliente(b: Bolsa, ax: number, az: number, bx: number, bz: number, nx: number, nz: number, ya: number, yb: number, sal: number, tinte: number[], abajo: boolean) {
  const ox = nx * sal, oz = nz * sal, c = [tinte[0] * 0.95, tinte[1] * 0.93, tinte[2] * 0.9];
  quad(b, [[bx + ox, ya, bz + oz, 0, 0, 1], [ax + ox, ya, az + oz, 0, 0, 1], [ax + ox, yb, az + oz, 0, 0, 1], [bx + ox, yb, bz + oz, 0, 0, 1]], [nx, 0, nz], c);
  quad(b, [[bx, yb, bz, 0, 0, 1.05], [ax, yb, az, 0, 0, 1.05], [ax + ox, yb, az + oz, 0, 0, 1.05], [bx + ox, yb, bz + oz, 0, 0, 1.05]], [0, 1, 0], c);
  if (abajo) quad(b, [[ax, ya, az, 0, 0, 0.6], [bx, ya, bz, 0, 0, 0.6], [bx + ox, ya, bz + oz, 0, 0, 0.6], [ax + ox, ya, az + oz, 0, 0, 0.6]], [0, -1, 0], c);
}
const hashE = (e: Edificio) => Math.abs(Math.floor(e.p[0] * 73.13 + e.p[1] * 19.71 + e.h * 7.3));

export function ponerEdificios(escena: THREE.Scene, C: Ciudad, textura: (url: string) => THREE.Texture, aniso: number) {
  // el cristal refleja el cielo del atardecer; la piedra y el ladrillo, mate
  const materiales: THREE.Material[] = FACHADAS.map(([f, , vidrio]) =>
    new THREE.MeshStandardMaterial({ map: textura(`ciudad/tex/${f}.webp`), vertexColors: true, roughness: vidrio ? 0.16 : 0.74, metalness: vidrio ? 0.65 : 0.04, envMapIntensity: vidrio ? 1.6 : 0.9 }),
  );
  materiales[TIENDA] = new THREE.MeshStandardMaterial({ map: lienzoTiendas(false, aniso), emissiveMap: lienzoTiendas(true, aniso), emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.6 });
  materiales[PIEDRA] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, color: 0xb9ab9a });

  const bolsas = new Map<string, Bolsa>();
  const bolsa = (k: string) => bolsas.get(k) ?? bolsas.set(k, { pos: [], nor: [], uv: [], col: [] }).get(k)!;
  /** Lado que da a la calle a esa altura (no pegado a otro edificio). */
  const daALaCalle = (mx: number, mz: number, nx: number, nz: number, y: number) => C.alturaEn(mx + nx * 1.5, mz + nz * 1.5, y) <= y;
  function edificio(e: Edificio, clave: string) {
    const p = e.p, n = p.length / 2, hs = hashE(e);
    const lista = POR_ALTURA.find(([h]) => e.h < h)![1], tex = lista[hs % lista.length];
    const [, tam, vidrio] = FACHADAS[tex];
    const tinte = (vidrio ? TINTES_VIDRIO : TINTES)[(hs >> 3) % (vidrio ? TINTES_VIDRIO : TINTES).length];
    const bajos = e.hmin === 0 && e.h > 9, cornisa = !vidrio && e.h < 200 && e.h > 10;
    const fachada = bolsa(`${clave},${tex}`), tienda = bolsa(`${clave},${TIENDA}`), piedra = bolsa(`${clave},${PIEDRA}`);
    const y0 = bajos ? BAJOS : e.hmin;
    const cortes = e.h - y0 > 30 ? [y0, y0 + 16, e.h] : [y0, e.h];
    const luz = (y: number) => (bajos ? Math.min(1.05, 0.72 + (y - y0) * 0.02) : 1); // abajo llega menos luz
    let u = ((p[0] * 0.37 + p[1] * 0.11) % 1 + 1) % 1, s = (hs % 8) * 6;
    for (let i = 0; i < n; i++) {
      const ax = p[2 * i], az = p[2 * i + 1], bx = p[(2 * i + 2) % p.length], bz = p[(2 * i + 3) % p.length];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 0.05) continue;
      const nx = (bz - az) / L, nz = -(bx - ax) / L, w = L / tam, nor: V3 = [nx, 0, nz];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      // de fuera se ve b a la izquierda y a a la derecha: así las caras miran hacia fuera
      for (let c = 0; c < cortes.length - 1; c++) {
        const ya = cortes[c], yb = cortes[c + 1];
        quad(fachada, [[bx, ya, bz, u + w, (ya - y0) / tam, luz(ya)], [ax, ya, az, u, (ya - y0) / tam, luz(ya)], [ax, yb, az, u, (yb - y0) / tam, luz(yb)], [bx, yb, bz, u + w, (yb - y0) / tam, luz(yb)]], nor, tinte);
      }
      const fuera = L > 2 && daALaCalle(mx, mz, nx, nz, e.h - 1);
      if (bajos && daALaCalle(mx, mz, nx, nz, 3)) {
        const t0 = -s / ANCHO_TIENDAS, t1 = -(s + L) / ANCHO_TIENDAS; // b queda a la izquierda: así los rótulos se leen bien
        quad(tienda, [[bx, 0, bz, t1, 0, 1], [ax, 0, az, t0, 0, 1], [ax, BAJOS, az, t0, 1, 1], [bx, BAJOS, bz, t1, 1, 1]], nor, [1, 1, 1]);
        // la moldura que separa los bajos de los pisos
        if (L > 2) saliente(piedra, ax, az, bx, bz, nx, nz, BAJOS - 0.05, BAJOS + 0.45, 0.28, tinte, false);
      }
      if (cornisa && fuera) saliente(piedra, ax, az, bx, bz, nx, nz, e.h - 1.1, e.h + 0.3, 0.6, tinte, true);
      u += w; s += L;
    }
  }

  const tejados: THREE.BufferGeometry[] = [];
  const tanques: THREE.BufferGeometry[] = [];
  const maquinas: THREE.BufferGeometry[] = [];
  for (const e of C.edificios) {
    const cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2, hs = hashE(e);
    edificio(e, `${Math.floor(cx / TROZO)},${Math.floor(cz / TROZO)}`);
    const contorno: THREE.Vector2[] = [];
    for (let i = 0; i < e.p.length; i += 2) contorno.push(new THREE.Vector2(e.p[i], e.p[i + 1]));
    const pos: number[] = [];
    for (const t of THREE.ShapeUtils.triangulateShape(contorno, [])) for (const k of t) pos.push(contorno[k].x, e.h, contorno[k].y);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    tejados.push(g);
    // sobre la azotea: la caseta de ascensores y las máquinas del aire (solo si cae dentro de este tejado)
    const ancho = e.x1 - e.x0, fondo = e.z1 - e.z0;
    if (ancho * fondo > 400 && e.h > 35 && C.alturaEn(cx, cz) <= e.h + 0.5 && C.alturaEn(cx, cz) >= e.h - 0.5) {
      const cw = Math.min(ancho * 0.3, 14), cd = Math.min(fondo * 0.3, 14), ch = 3.5 + (hs % 3);
      maquinas.push(new THREE.BoxGeometry(cw, ch, cd).translate(cx - ancho * 0.08, e.h + ch / 2, cz + fondo * 0.06));
      for (let m = 0; m < 2 + (hs % 3); m++) {
        const mx = cx + ((((hs >> m) % 7) - 3) / 7) * ancho * 0.5, mz = cz + ((((hs >> (m + 2)) % 7) - 3) / 7) * fondo * 0.5;
        if (C.alturaEn(mx, mz) > e.h + 0.5 || C.alturaEn(mx, mz) < e.h - 0.5) continue;
        maquinas.push(new THREE.BoxGeometry(2.2, 1.4, 1.6).translate(mx, e.h + 0.7, mz));
      }
    }
    if (e.tanque) {
      // el depósito de agua de madera de las azoteas de Nueva York
      const tx = cx + ancho * 0.15, tz = cz - fondo * 0.1;
      tanques.push(new THREE.CylinderGeometry(2.2, 2.2, 4.5, 12).translate(tx, e.h + 4.4, tz).toNonIndexed());
      tanques.push(new THREE.ConeGeometry(2.5, 2, 12).translate(tx, e.h + 7.6, tz).toNonIndexed());
      for (const [ox, oz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) tanques.push(new THREE.BoxGeometry(0.3, 2.4, 0.3).translate(tx + ox, e.h + 1.4, tz + oz).toNonIndexed());
    }
  }
  for (const [k, b] of bolsas) {
    if (!b.pos.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(b.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
    g.computeBoundingSphere();
    const tipo = +k.split(",")[2];
    const m = new THREE.Mesh(g, materiales[tipo]);
    m.castShadow = tipo !== TIENDA;
    m.receiveShadow = true;
    escena.add(m);
  }
  const tejado = new THREE.Mesh(mergeGeometries(tejados), new THREE.MeshStandardMaterial({ color: 0x77706a, roughness: 0.95, side: THREE.DoubleSide }));
  tejado.receiveShadow = true;
  const tanque = new THREE.Mesh(mergeGeometries(tanques), new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.9 }));
  // shortcut: las máquinas de la azotea no chocan (la física solo ve el tejado), si molesta se añaden a ciudad()
  const maquina = new THREE.Mesh(mergeGeometries(maquinas), new THREE.MeshStandardMaterial({ color: 0x8d8a86, roughness: 0.8, metalness: 0.2 }));
  tanque.castShadow = maquina.castShadow = maquina.receiveShadow = true;
  escena.add(tejado, tanque, maquina);

  // suelo: aceras de hormigón y, encima, el asfalto de cada calle con su ancho
  const asfalto = textura("ciudad/tex/asfalto.webp");
  const acera = textura("ciudad/tex/acera.webp");
  acera.repeat.set(1200, 1200);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: acera, roughness: 0.95, color: 0x9a8f86 }));
  base.receiveShadow = true;
  const vias: number[] = [], viasUv: number[] = [];
  for (const [ancho, pts] of C.calles) {
    const carriles = ancho > 15 ? 2 : 1, y = ancho > 15 ? 0.05 : 0.03;
    let v = 0;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3], L = Math.hypot(bx - ax, bz - az);
      if (L < 0.1) continue;
      const ox = ((bz - az) / L) * (ancho / 2), oz = (-(bx - ax) / L) * (ancho / 2);
      // un poco más larga por cada punta para tapar las juntas
      const ex = ((bx - ax) / L) * 1.5, ez = ((bz - az) / L) * 1.5;
      const q = [[ax - ex + ox, az - ez + oz, 0, v], [ax - ex - ox, az - ez - oz, carriles, v], [bx + ex - ox, bz + ez - oz, carriles, v + L / 7.5], [bx + ex + ox, bz + ez + oz, 0, v + L / 7.5]];
      for (const k of [0, 1, 2, 0, 2, 3]) { vias.push(q[k][0], y, q[k][1]); viasUv.push(q[k][2], q[k][3]); }
      v += L / 7.5;
    }
  }
  const gVias = new THREE.BufferGeometry();
  gVias.setAttribute("position", new THREE.Float32BufferAttribute(vias, 3));
  gVias.setAttribute("uv", new THREE.Float32BufferAttribute(viasUv, 2));
  gVias.computeVertexNormals();
  const suelo = new THREE.Mesh(gVias, new THREE.MeshStandardMaterial({ map: asfalto, roughness: 0.9, color: 0xb8b0a8, polygonOffset: true, polygonOffsetFactor: -2 }));
  suelo.receiveShadow = true;
  escena.add(base, suelo);

  // Times Square: pantallas que brillan en las fachadas de la plaza
  const atlas = document.createElement("canvas");
  atlas.width = 1024; atlas.height = 512;
  const ca = atlas.getContext("2d")!;
  const ANUNCIOS = [["#ff2d55", "#ffcc00", "ESTRENO"], ["#0a84ff", "#5ef2ff", "NUEVA YORK"], ["#ff9f0a", "#ff375f", "HOY"], ["#30d158", "#e8ff5a", "FOTOS"], ["#bf5af2", "#ff6bd6", "BROADWAY"], ["#ffd60a", "#ff453a", "24 H"], ["#64d2ff", "#0040dd", "SHOW"], ["#ff453a", "#1c1c1e", "TEATRO"]];
  ANUNCIOS.forEach(([a, b, txt], k) => {
    const x = (k % 4) * 256, y = Math.floor(k / 4) * 256;
    const gr = ca.createLinearGradient(x, y, x + 256, y + 256);
    gr.addColorStop(0, a); gr.addColorStop(1, b);
    ca.fillStyle = gr; ca.fillRect(x, y, 256, 256);
    ca.fillStyle = "rgba(255,255,255,.18)";
    for (let c = 0; c < 6; c++) { ca.beginPath(); ca.arc(x + 30 + c * 40, y + 200 - (c % 3) * 40, 18 + c * 3, 0, 7); ca.fill(); }
    ca.fillStyle = "#fff"; ca.font = "900 46px system-ui, sans-serif"; ca.textAlign = "center";
    ca.fillText(txt, x + 128, y + 128, 236);
  });
  const pantallaTex = new THREE.CanvasTexture(atlas);
  pantallaTex.colorSpace = THREE.SRGBColorSpace;
  const pantallas: number[] = [], pantallasUv: number[] = [];
  const [TSX, TSZ] = [C.ruta[0][0] + 40, C.ruta[0][2] + 170]; // el centro de la plaza, entre la 7ª y Broadway
  let nAnuncio = 0;
  for (const e of C.edificios) {
    if (e.hmin > 0 || e.h < 25) continue;
    const p = e.p;
    for (let i = 0; i < p.length; i += 2) {
      const ax = p[i], az = p[i + 1], bx = p[(i + 2) % p.length], bz = p[(i + 3) % p.length];
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az);
      if (L < 7 || Math.hypot((mx - TSX) * 1.4, (mz - TSZ) * 0.5) > 140) continue;
      const nx = (bz - az) / L, nz = -(bx - ax) / L;
      if (C.alturaEn(mx + nx * 6, mz + nz * 6, 10) > 0) continue; // solo las que dan a la calle
      for (let piso = 0; piso < 4; piso++) {
        const y0 = 6 + piso * 15 + (nAnuncio % 3) * 1.5, y1 = y0 + 12 + (nAnuncio % 4) * 1.5;
        if (y1 > e.h - 3) break;
        const k = nAnuncio++ % ANUNCIOS.length, u0 = (k % 4) / 4, v0 = 1 - Math.floor(k / 4) / 2;
        const s = 0.1 + Math.min(0.35, 4 / L), ox = nx * 0.35, oz = nz * 0.35;
        const x0 = ax + (bx - ax) * s + ox, z0 = az + (bz - az) * s + oz, x1 = bx - (bx - ax) * s + ox, z1 = bz - (bz - az) * s + oz;
        const q = [[x1, y0, z1, u0, v0 - 0.5], [x0, y0, z0, u0 + 0.25, v0 - 0.5], [x0, y1, z0, u0 + 0.25, v0], [x1, y1, z1, u0, v0]];
        for (const t of [0, 1, 2, 0, 2, 3]) { pantallas.push(q[t][0], q[t][1], q[t][2]); pantallasUv.push(q[t][3], q[t][4]); }
      }
    }
  }
  const gPant = new THREE.BufferGeometry();
  gPant.setAttribute("position", new THREE.Float32BufferAttribute(pantallas, 3));
  gPant.setAttribute("uv", new THREE.Float32BufferAttribute(pantallasUv, 2));
  escena.add(new THREE.Mesh(gPant, new THREE.MeshBasicMaterial({ map: pantallaTex, color: 0xffffff })));
}
