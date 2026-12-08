// El muñeco: un maniquí 3D con esqueleto (X Bot de Mixamo, ver CREDITOS.md) con proporciones de chaval
// atlético y un traje pintado en el shader: rojo y azul, ojos grandes blancos con borde negro, una red
// fina oscura y el emblema propio (un diafragma de cámara plateado). Sin araña ni el dibujo de telaraña.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import CUERPO from "./cuerpo-datos";
import type { Estado, Pose } from "@/lib/pelicula";

const lin = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b);
const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 1 dentro de [b, c], 0 fuera de [a, d], con rampas suaves. */
const tramo = (x: number, a: number, b: number, c: number, d: number) => suave(a, b, x) * (1 - suave(c, d, x));

/**
 * Proporciones (en la postura de reposo, en cm: y arriba, x a su izquierda, z delante): caderas más
 * estrechas, cintura menos marcada, pecho, hombros, brazos y cuello más anchos.
 */
function ajustar(geo: THREE.BufferGeometry) {
  const p = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    let { x, y, z } = v;
    const ax = Math.abs(x);
    const brazo = ax > 17 && Math.abs(y - 143.5) < 12;
    if (!brazo) {
      x *= 1 - 0.12 * tramo(y, 70, 86, 98, 108); // caderas
      const cx = Math.sign(x) * 7.2; // muslos más finos alrededor de su eje
      const m = tramo(y, 45, 60, 86, 98);
      x = cx + (x - cx) * (1 - 0.1 * m);
      z = 0.5 + (z - 0.5) * (1 - 0.06 * m);
      x *= 1 + 0.07 * tramo(y, 102, 110, 118, 124); // cintura
      const pecho = tramo(y, 114, 124, 140, 150);
      x *= 1 + 0.1 * pecho;
      if (z > 0) z *= 1 + 0.12 * pecho;
      const cuello = tramo(y, 144, 149, 154, 158);
      x *= 1 + 0.15 * cuello;
      z *= 1 + 0.1 * cuello;
    } else {
      const ay = y - 143.5, az = z + 4.5;
      const k = 1 + 0.14 * tramo(ax, 14, 18, 34, 44) + 0.06 * tramo(ax, 40, 46, 58, 66); // bíceps y antebrazo
      y = 143.5 + ay * k;
      z = -4.5 + az * k;
      if (ax < 24) x *= 1.05; // hombros
    }
    p.setXYZ(i, x, y, z);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
}

/**
 * El modelo viene cuantizado (enteros normalizados; la escala va escondida en el esqueleto): se calcula
 * dónde cae cada vértice en reposo, en el espacio del esqueleto (cm), y se vuelve a enlazar con eso. Así el
 * traje y los ajustes miden en cm. Llamar con el modelo entero en reposo y sus matrices al día.
 */
function aReposo(sm: THREE.SkinnedMesh) {
  const g = sm.geometry;
  const pos = g.attributes.position, nor = g.attributes.normal;
  const fp = new Float32Array(pos.count * 3), fn = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  sm.skeleton.update();
  for (let i = 0; i < pos.count; i++) {
    sm.getVertexPosition(i, v).toArray(fp, i * 3);
    v.set(nor.getX(i), nor.getY(i), nor.getZ(i)).normalize().toArray(fn, i * 3); // la escala es uniforme: la normal no cambia
  }
  g.setAttribute("position", new THREE.BufferAttribute(fp, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(fn, 3));
  sm.skeleton.calculateInverses();
  sm.bind(sm.skeleton, sm.matrixWorld.clone());
}

// el traje, en coordenadas de reposo (cm): vB es la posición y vN la normal antes de mover los huesos
const TRAJE = /* glsl */ `
  varying vec3 vB; varying vec3 vN;
  const vec3 ROJO = vec3(0.5, 0.014, 0.02);
  const vec3 AZUL = vec3(0.018, 0.045, 0.24);
  const vec3 NEGRO = vec3(0.006, 0.004, 0.005);
  float linea(vec2 s, float celda){
    vec2 ab = vec2(s.x + s.y, s.x - s.y) / celda;
    vec2 d = abs(ab - floor(ab + 0.5));
    vec2 fw = max(fwidth(ab), vec2(1e-4));
    vec2 l = 1.0 - smoothstep(0.045 - fw, 0.045 + fw, d);
    return mix(max(l.x, l.y), 0.15, smoothstep(0.25, 0.55, max(fw.x, fw.y)));
  }
  float ss(float a, float b, float x){ return smoothstep(a, b, x); }
  // la red se proyecta en plano desde el lado al que mira la tela: rombos iguales, sin centro del que
  // salgan radios (eso sería el dibujo de telaraña)
  vec2 plana(vec3 p, vec3 n){
    vec3 a = abs(n);
    if (a.y > a.x && a.y > a.z) return p.xz;
    return a.z >= a.x ? p.xy : p.zy;
  }
  vec4 traje(){
    vec3 p = vB; float ax = abs(p.x);
    float rojo = 0.0; vec2 sup = vec2(0.0); float ojo = 0.0, borde = 0.0;
    bool brazo = ax > 17.0 && abs(p.y - 143.5) < 13.0;
    if (p.y > 149.0 && !brazo) { // cabeza: roja, con dos ojos grandes
      rojo = 1.0;
      sup = plana(p, vN);
      // ojos grandes en forma de gota, inclinados hacia fuera
      vec2 e = vec2((ax - 4.3) / 3.3, (p.y - 167.2) / 3.5);
      float an = -0.6;
      e = mat2(cos(an), sin(an), -sin(an), cos(an)) * e;
      e.y *= e.y < 0.0 ? 1.25 : 0.95;
      e.x *= e.x > 0.0 ? 0.9 : 1.15;
      float r = length(e) + (1.0 - ss(0.05, 0.45, vN.z)) * 3.0; // solo por delante
      float fw = max(fwidth(r), 1e-3);
      borde = 1.0 - ss(1.0 - fw, 1.0 + fw, r);
      ojo = 1.0 - ss(0.76 - fw, 0.76 + fw, r);
    } else if (brazo) { // brazo: rojo por arriba y por delante, azul por debajo; guante rojo
      float ay = p.y - 143.5, az = p.z + 4.5;
      float fi = atan(az, ay); // 0 = arriba
      float arriba = 1.0 - ss(1.05, 1.25, abs(fi - 0.25));
      rojo = max(arriba, ss(62.0, 65.0, ax));
      rojo = max(rojo, 1.0 - ss(21.0, 25.0, ax)); // hombro
      sup = vec2(fi * 5.5, ax);
    } else if (p.y > 92.0) { // tronco: panel rojo que se estrecha a la cintura, costados azules, cinturón
      float ancho = mix(6.8, 12.5, ss(116.0, 138.0, p.y));
      rojo = 1.0 - ss(ancho - 0.6, ancho + 0.6, ax);
      rojo = max(rojo, ss(139.0, 142.0, p.y));
      float cint = ss(96.5, 97.5, p.y) * (1.0 - ss(101.5, 102.5, p.y));
      rojo = max(rojo, cint) * ss(96.5, 97.5, p.y);
      sup = plana(p, vN);
    } else { // piernas azules con la bota roja en pico
      float cx = sign(p.x) * 7.6;
      float alto = 29.0 + 7.0 * max(vN.z, 0.0) - 3.0 * ss(0.0, 1.0, -vN.z);
      rojo = 1.0 - ss(alto - 0.5, alto + 0.5, p.y);
      sup = vec2(atan(p.x - cx, p.z) * 5.0, p.y);
    }
    vec3 c = mix(AZUL, ROJO, rojo);
    float red = linea(sup, 5.0) * rojo * (1.0 - borde);
    c = mix(c, NEGRO, red * 0.9);
    c = mix(c, NEGRO, borde);
    c = mix(c, vec3(0.82, 0.84, 0.88), ojo);
    return vec4(c, ojo);
  }`;

function materialTraje() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0, sheen: 0.8, sheenRoughness: 0.45, sheenColor: lin(0.5, 0.42, 0.45) });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vB; varying vec3 vN;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvB = position; vN = normal;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${TRAJE}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\nvec4 tj = traje(); diffuseColor.rgb = tj.rgb;")
      // los ojos son lentes: brillan un poco más y son más lisos
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.25, tj.a);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.05) * tj.a;");
  };
  m.customProgramCacheKey = () => "traje-v2";
  return m;
}

/** El emblema: un diafragma de cámara plateado, propio. */
function emblema() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d")!;
  c.translate(64, 64);
  c.fillStyle = c.strokeStyle = "#fff";
  for (const [a, l] of [[-0.55, 1], [0.55, 1], [Math.PI - 0.55, 1], [Math.PI + 0.55, 1], [-Math.PI / 2, 0.75], [Math.PI / 2, 1.2]]) {
    c.save(); c.rotate(a); c.beginPath(); c.moveTo(14, 0); c.lineTo(26, -9); c.lineTo(l * 58, 0); c.lineTo(26, 9); c.fill(); c.restore();
  }
  c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 33, 0, Math.PI * 2); c.stroke();
  c.lineWidth = 4;
  for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; c.beginPath(); c.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); c.lineTo(Math.cos(a + 2) * 12, Math.sin(a + 2) * 12); c.stroke(); }
  const mat = new THREE.MeshStandardMaterial({ alphaMap: new THREE.CanvasTexture(cv), transparent: true, color: lin(0.75, 0.77, 0.8), emissive: lin(0.1, 0.1, 0.11), metalness: 0.5, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -4 });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), mat);
}

// ---------- posturas: de los ángulos de Pose a los huesos ----------
const X = new THREE.Vector3(1, 0, 0), ABAJO = new THREE.Vector3(0, -1, 0);
const e1 = new THREE.Euler(), m1 = new THREE.Matrix4();
/** Dirección de un hueso que cuelga, girado (ángulo `a` hacia delante) y abierto `abre` hacia fuera. */
function direccion(a: number, abre: number, extra = 0) {
  // como el muñeco de antes: R_x(-a) · R_z(abre) · R_x(-extra) · abajo
  const v = ABAJO.clone().applyAxisAngle(X, -extra);
  v.applyMatrix4(m1.makeRotationFromEuler(e1.set(0, 0, abre)));
  return v.applyAxisAngle(X, -a).normalize();
}

type Pieza = { hueso: THREE.Bone; q0: THREE.Quaternion; dir0: THREE.Vector3 };

/** Monta el muñeco. El modelo viene dentro del código: ni se descarga aparte ni necesita WebAssembly. */
export async function cargarMuneco() {
  const bytes = Uint8Array.from(atob(CUERPO), (c) => c.charCodeAt(0));
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer, "");
  const modelo = gltf.scene;
  const mat = materialTraje();
  modelo.updateMatrixWorld(true);
  modelo.traverse((o) => {
    o.frustumCulled = false;
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = o as THREE.SkinnedMesh;
      aReposo(sm);
      ajustar(sm.geometry);
      sm.material = mat;
    }
  });
  modelo.updateMatrixWorld(true);

  // cada hueso: su giro de reposo (en el espacio del modelo) y hacia dónde apunta
  const huesos: THREE.Bone[] = [];
  modelo.traverse((o) => { if ((o as THREE.Bone).isBone) huesos.push(o as THREE.Bone); });
  const porNombre = (n: string) => huesos.find((h) => h.name.replace("mixamorig:", "").replace("mixamorig", "") === n)!;
  const pieza = (n: string, hijo?: string): Pieza => {
    const hueso = porNombre(n);
    const q0 = hueso.getWorldQuaternion(new THREE.Quaternion());
    const dir0 = new THREE.Vector3();
    if (hijo) dir0.copy(porNombre(hijo).getWorldPosition(new THREE.Vector3())).sub(hueso.getWorldPosition(new THREE.Vector3())).normalize();
    return { hueso, q0, dir0 };
  };
  const q0 = new Map(huesos.map((h) => [h, h.getWorldQuaternion(new THREE.Quaternion())]));
  const armQ = (huesos[0].parent as THREE.Object3D).getWorldQuaternion(new THREE.Quaternion());
  const P = {
    cuello: pieza("Neck"), cabeza: pieza("Head"),
    brazoL: pieza("LeftArm", "LeftForeArm"), antebrazoL: pieza("LeftForeArm", "LeftHand"), manoL: pieza("LeftHand"),
    brazoR: pieza("RightArm", "RightForeArm"), antebrazoR: pieza("RightForeArm", "RightHand"), manoR: pieza("RightHand"),
    musloL: pieza("LeftUpLeg", "LeftLeg"), piernaL: pieza("LeftLeg", "LeftFoot"),
    musloR: pieza("RightUpLeg", "RightLeg"), piernaR: pieza("RightLeg", "RightFoot"),
  };
  // los dedos: puño a medio cerrar, con índice y meñique algo más abiertos (para disparar la telaraña)
  const dedos = huesos
    .map((h) => /(Left|Right)Hand(Index|Middle|Ring|Pinky)(\d)/.exec(h.name))
    .map((m, i) => (m ? { hueso: huesos[i], lado: m[1] === "Left" ? 1 : -1, dedo: m[2], k: +m[3] } : null))
    .filter((d): d is { hueso: THREE.Bone; lado: number; dedo: string; k: number } => !!d && d.k < 4);

  // la cadera en el origen: es el punto que dice Estado.pos
  const caderas = porNombre("Hips").getWorldPosition(new THREE.Vector3());
  modelo.position.copy(caderas).multiplyScalar(-1);

  const raiz = new THREE.Group();
  raiz.add(modelo);

  // el emblema va cosido al pecho: sigue al hueso del pecho
  const pecho = porNombre("Spine2");
  const emb = emblema();
  // a ras de la tela: lo más adelantado del pecho en el centro, a la altura del emblema
  let frente = 0;
  modelo.traverse((o) => {
    const g = (o as THREE.SkinnedMesh).isSkinnedMesh ? (o as THREE.SkinnedMesh).geometry : null;
    const ps = g?.attributes.position;
    if (ps) for (let i = 0; i < ps.count; i++) if (Math.abs(ps.getX(i)) < 2.5 && Math.abs(ps.getY(i) - 137) < 2) frente = Math.max(frente, ps.getZ(i));
  });
  const enPecho = new THREE.Vector3(0, 1.37, frente / 100 + 0.006).sub(caderas); // en el modelo, con la cadera en 0
  pecho.add(emb);
  raiz.updateMatrixWorld(true);
  emb.position.copy(pecho.worldToLocal(enPecho.clone()));
  emb.quaternion.copy(pecho.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, 0, 0)));
  emb.scale.setScalar(1 / pecho.getWorldScale(new THREE.Vector3()).x);

  const hilo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 5, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: lin(1.6, 1.6, 1.7) }));
  hilo.frustumCulled = false;

  const delta = new Map<THREE.Bone, THREE.Quaternion>();
  const mundo = new Map<THREE.Bone, THREE.Quaternion>();
  const q = new THREE.Quaternion(), r = new THREE.Quaternion(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  const giroX = (a: number) => new THREE.Quaternion().setFromAxisAngle(X, a);

  /** Pone los huesos en la postura: cada uno se gira en el espacio del cuerpo respecto a su reposo. */
  function posar(p: Pose) {
    delta.clear();
    delta.set(P.cuello.hueso, giroX(p.head * 0.4));
    delta.set(P.cabeza.hueso, giroX(p.head));
    const extremidad = (a: Pieza, b: Pieza, ang: number, abre: number, doble: number, mano?: Pieza) => {
      t1.copy(direccion(ang, abre));
      t2.copy(direccion(ang, abre, doble));
      const da = new THREE.Quaternion().setFromUnitVectors(a.dir0, t1);
      const db = new THREE.Quaternion().setFromUnitVectors(t1, t2).multiply(da);
      delta.set(a.hueso, da);
      delta.set(b.hueso, db);
      if (mano) delta.set(mano.hueso, db);
      return db;
    };
    const mL = extremidad(P.brazoL, P.antebrazoL, p.shL, 0.16, p.elL, P.manoL);
    const mR = extremidad(P.brazoR, P.antebrazoR, p.shR, -0.16, p.elR, P.manoR);
    extremidad(P.musloL, P.piernaL, p.hipL, 0.05, -p.knL);
    extremidad(P.musloR, P.piernaR, p.hipR, -0.05, -p.knR);
    for (const d of dedos) {
      const cierre = d.dedo === "Middle" || d.dedo === "Ring" ? 0.62 : 0.28;
      const base = d.lado > 0 ? mL : mR;
      delta.set(d.hueso, base.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -d.lado * cierre * d.k)));
    }
    // de padres a hijos: el que no tiene giro propio hereda el de su padre
    mundo.clear();
    for (const h of huesos) {
      const padre = h.parent as THREE.Bone;
      const dP = delta.get(padre);
      if (!delta.has(h) && dP) delta.set(h, dP);
      const d = delta.get(h);
      const qw = d ? q.copy(d).multiply(q0.get(h)!) : q.copy(q0.get(h)!);
      mundo.set(h, qw.clone());
      const qp = (padre as THREE.Bone).isBone ? mundo.get(padre)! : armQ;
      h.quaternion.copy(r.copy(qp).invert().multiply(qw));
    }
  }

  const base = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), arriba = new THREE.Vector3(0, 1, 0);
  const mano = new THREE.Vector3(), k = new THREE.Vector3(), cuerpoQ = new THREE.Quaternion();
  const manoL = porNombre("LeftHandMiddle1"), manoR = porNombre("RightHandMiddle1");
  return {
    raiz,
    hilo,
    /** Le coloca según el estado; `kx` estrecha las x en pantallas verticales (el fondo se recorta por los lados). */
    poner(e: Estado, kx: number) {
      raiz.position.set(e.pos[0] * kx, e.pos[1], e.pos[2]);
      y.set(...e.arriba).normalize();
      z.set(...e.frente);
      z.addScaledVector(y, -z.dot(y)).normalize();
      x.crossVectors(y, z);
      raiz.quaternion.setFromRotationMatrix(base.makeBasis(x, y, z)).multiply(cuerpoQ.setFromAxisAngle(X, e.giro + e.pose.lean));
      posar(e.pose);
      hilo.visible = !!e.ancla && e.hilo > 0.01;
      if (e.ancla) {
        raiz.updateMatrixWorld(true);
        (e.lado < 0 ? manoL : manoR).getWorldPosition(mano);
        k.set(e.ancla[0] * kx, e.ancla[1], e.ancla[2]).sub(mano);
        const largo = k.length() * e.hilo;
        hilo.position.copy(mano);
        hilo.quaternion.setFromUnitVectors(arriba, k.normalize());
        hilo.scale.set(1, largo, 1);
      }
    },
  };
}
export type Muneco = Awaited<ReturnType<typeof cargarMuneco>>;
