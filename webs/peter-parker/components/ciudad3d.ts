// La Nueva York en 3D de la escena del barrio: edificios con ventanas por shader, río, puente, coches,
// farolas, el muñeco articulado y la cámara de la ruta. Se carga aparte (import dinámico) y solo pinta
// cuando se le pide con render(p, t): el bucle lo lleva quien lo monta.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { AVENIDAS_M, AVENIDAS_Q, CALLE_M, CALLE_Q, CASA, HUECO, INSTITUTO, PUENTE, RIO, SUELO_ESCALERA, TORRE_ALTA, VENTANA, azar, ciudad } from "@/lib/ciudad";
import { camara, estado, type Toma } from "@/lib/ruta";

const SOL = new THREE.Vector3(-0.85, 0.0, -0.5).normalize(); // el sol recién puesto, detrás de Midtown: a su espalda al cruzar
const LUZ = new THREE.Vector3(-0.85, 0.22, -0.5).normalize(); // la luz que aún queda, más alta
const NIEBLA = new THREE.Color().setRGB(0.065, 0.045, 0.095);
const DENSIDAD = 0.00045;
const lin = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b);

const HASH = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`;

/** ShaderMaterial con niebla de la escena. */
function material(vertex: string, fragment: string, uniforms: Record<string, THREE.IUniform> = {}, extra: THREE.ShaderMaterialParameters = {}) {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, uniforms]),
    vertexShader: vertex,
    fragmentShader: fragment,
    fog: true,
    ...extra,
  });
}

// ---------- cielo ----------
function cielo() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSol: { value: SOL }, uHorizonte: { value: NIEBLA } },
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform vec3 uSol; uniform vec3 uHorizonte;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y, s = max(dot(d, uSol), 0.0);
        vec3 c = mix(uHorizonte, vec3(0.07, 0.055, 0.17), smoothstep(0.0, 0.22, h));
        c = mix(c, vec3(0.012, 0.016, 0.06), smoothstep(0.18, 0.75, h));
        float bajo = 1.0 - smoothstep(-0.02, 0.35, h);
        c += vec3(1.1, 0.38, 0.16) * pow(s, 5.0) * 0.55 * bajo + vec3(1.2, 0.55, 0.25) * pow(s, 40.0) * 0.5 * bajo;
        c = mix(c, uHorizonte * 0.7, smoothstep(0.0, -0.08, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(7000, 32, 16), m);
  cielo.frustumCulled = false;
  return cielo;
}

// ---------- edificios: una caja instanciada por cuerpo, ventanas en el shader ----------
function edificios() {
  const { cajas } = ciudad();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const datos = new Float32Array(cajas.length * 4);
  const mat = material(
    /* glsl */ `
      attribute vec4 aDatos; varying vec3 vPos; flat varying vec3 vN; flat varying vec4 vDatos;
      #include <fog_pars_vertex>
      void main(){
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vPos = wp.xyz; vN = normal; vDatos = aDatos;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    /* glsl */ `
      uniform vec3 uSol; uniform vec3 uColSol; uniform vec3 uCielo; uniform vec3 uSuelo; uniform vec4 uHueco; uniform float uHuecoZ;
      // flat: interpolado, el dato cambia un pelo por píxel y el ruido sale a motas
      varying vec3 vPos; flat varying vec3 vN; flat varying vec4 vDatos;
      #include <fog_pars_fragment>
      ${HASH}
      void main(){
        vec3 n = normalize(vN);
        // su ventana es un hueco de verdad: la cámara entra por ella
        if (abs(vPos.z - uHuecoZ) < 0.05 && abs(vPos.x - uHueco.x) < uHueco.z && abs(vPos.y - uHueco.y) < uHueco.w) discard;
        float sem = vDatos.x, zona = vDatos.y;
        float t = fract(sem * 7.13);
        vec3 muro = zona < 0.5
          ? (t < 0.35 ? vec3(0.2, 0.18, 0.16) : t < 0.7 ? vec3(0.11, 0.1, 0.1) : vec3(0.04, 0.05, 0.07))
          : (t < 0.5 ? vec3(0.24, 0.085, 0.055) : t < 0.8 ? vec3(0.27, 0.16, 0.1) : vec3(0.24, 0.22, 0.2));
        muro *= 0.85 + 0.3 * fract(sem * 13.7);
        vec3 alb = muro, emi = vec3(0.0);
        if (n.y > 0.5) alb = muro * 0.5; // azotea
        else {
          vec2 uv = abs(n.x) > 0.5 ? vec2(vPos.z, vPos.y) : vec2(vPos.x, vPos.y);
          float piso = zona < 0.5 ? 3.8 : 3.2;
          float paso = zona < 0.5 ? (fract(sem * 3.7) < 0.3 ? 1.6 : 3.0) : 2.8;
          vec2 c = uv / vec2(paso, piso);
          vec2 id = floor(c), f = fract(c), fw = max(fwidth(c), vec2(1e-4));
          vec2 v = smoothstep(vec2(0.24, 0.3) - fw, vec2(0.24, 0.3) + fw, f) * (1.0 - smoothstep(vec2(0.76, 0.82) - fw, vec2(0.76, 0.82) + fw, f));
          float ven = v.x * v.y;
          // entradas enteras: si cambian un pelo entre píxeles, el ruido sale a motas
          float enc = step(0.7, hash(id + floor(sem * 97.0) + floor(n.xz * 1.5 + 0.5) * vec2(17.0, 31.0)));
          vec3 calida = mix(vec3(1.0, 0.6, 0.3), vec3(0.72, 0.82, 1.0), step(0.86, hash(id + 7.7)));
          vec3 luz = calida * (0.22 + 0.5 * hash(id + 3.3)) * enc;
          vec3 vidrio = vec3(0.02, 0.025, 0.04) + uCielo * 0.12;
          // de lejos, la media: si no, las ventanas centellean
          float lejos = smoothstep(0.07, 0.28, max(fw.x, fw.y));
          alb = mix(mix(muro, vidrio, ven), mix(muro, vidrio, 0.27), lejos);
          emi = mix(luz * ven, vec3(1.0, 0.68, 0.38) * 0.05 * (0.3 + 1.4 * fract(sem * 5.7)), lejos);
          // tiendas a pie de calle
          if (vDatos.z < 0.5 && vPos.y < 4.0) {
            float k = hash(vec2(floor(uv.x / 6.0), sem * 31.0));
            float banda = smoothstep(0.6, 0.9, vPos.y) * (1.0 - smoothstep(3.1, 3.4, vPos.y));
            vec3 tienda = k < 0.5 ? vec3(1.2, 0.75, 0.4) : k < 0.75 ? vec3(0.5, 0.9, 1.2) : vec3(1.3, 0.35, 0.3);
            alb = muro * 0.4;
            emi = tienda * banda * step(0.3, k) * 0.9;
          }
        }
        float dif = max(dot(n, uSol), 0.0);
        vec3 amb = mix(uSuelo, uCielo, n.y * 0.5 + 0.5);
        float ao = 0.5 + 0.5 * smoothstep(0.0, 45.0, vPos.y);
        gl_FragColor = vec4(alb * (amb * ao + uColSol * dif) + emi, 1.0);
        #include <fog_fragment>
      }`,
    {
      uSol: { value: LUZ },
      uColSol: { value: lin(0.8, 0.34, 0.16) },
      uCielo: { value: lin(0.1, 0.09, 0.2) },
      uSuelo: { value: lin(0.03, 0.02, 0.03) },
      uHueco: { value: new THREE.Vector4(VENTANA[0], VENTANA[1], HUECO.w / 2, HUECO.h / 2) },
      uHuecoZ: { value: VENTANA[2] },
    },
  );
  const malla = new THREE.InstancedMesh(geo, mat, cajas.length);
  const m4 = new THREE.Matrix4();
  cajas.forEach((c, i) => {
    malla.setMatrixAt(i, m4.makeScale(c.w, c.h, c.d).setPosition(c.x, c.y, c.z));
    datos.set([c.s, c.zona, c.y, 0], i * 4);
  });
  geo.setAttribute("aDatos", new THREE.InstancedBufferAttribute(datos, 4));
  malla.frustumCulled = false;
  return { malla, cajas };
}

// ---------- suelo y agua ----------
function suelo() {
  const g = new THREE.Group();
  const tierra = material(
    /* glsl */ `varying vec3 vPos;
      #include <fog_pars_vertex>
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vPos = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    /* glsl */ `varying vec3 vPos;
      #include <fog_pars_fragment>
      void main(){
        vec2 q = mod(vPos.xz, 25.0) - 12.5;
        float charco = exp(-dot(q, q) / 30.0);
        float fw = fwidth(vPos.x) / 25.0;
        charco = mix(charco, 0.12, smoothstep(0.08, 0.35, fw));
        gl_FragColor = vec4(vec3(0.012, 0.011, 0.015) + vec3(0.55, 0.3, 0.1) * charco * 0.4, 1.0);
        #include <fog_fragment>
      }`,
  );
  const plano = (x0: number, x1: number, z0: number, z1: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), tierra);
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
    g.add(m);
  };
  plano(-760, RIO.x0 + 2, -1600, 980); // Manhattan
  plano(RIO.x1 - 2, 3400, -980, 980); // Queens

  const agua = new THREE.Mesh(
    new THREE.PlaneGeometry(14000, 14000),
    material(
      /* glsl */ `varying vec3 vPos;
        #include <fog_pars_vertex>
        void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vPos = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
        }`,
      /* glsl */ `varying vec3 vPos; uniform vec3 uSol; uniform vec3 uHorizonte; uniform float uT;
        #include <fog_pars_fragment>
        void main(){
          vec3 v = normalize(vPos - cameraPosition);
          vec3 n = normalize(vec3(0.04 * sin(vPos.x * 0.11 + uT * 0.9) + 0.03 * sin(vPos.z * 0.23 - uT * 1.3), 1.0, 0.04 * cos(vPos.z * 0.09 + uT * 0.7)));
          vec3 r = reflect(v, n);
          float fres = pow(1.0 - max(dot(-v, n), 0.0), 4.0);
          vec3 cielo = mix(uHorizonte, vec3(0.04, 0.04, 0.12), smoothstep(0.0, 0.4, r.y));
          float sol = pow(max(dot(r, uSol), 0.0), 60.0);
          gl_FragColor = vec4(vec3(0.006, 0.01, 0.02) + cielo * (0.15 + 0.6 * fres) + vec3(1.6, 0.6, 0.25) * sol * 0.8, 1.0);
          #include <fog_fragment>
        }`,
      { uSol: { value: SOL }, uHorizonte: { value: NIEBLA }, uT: { value: 0 } },
    ),
  );
  agua.rotation.x = -Math.PI / 2;
  agua.position.y = -1.5;
  g.add(agua);
  return { g, agua };
}

// ---------- el puente ----------
function cableY(x: number) {
  const [t0, t1] = PUENTE.torres;
  const mid = (t0 + t1) / 2, top = PUENTE.alto, bajo = PUENTE.y + 8;
  if (x >= t0 && x <= t1) return bajo + (top - bajo) * ((x - mid) / ((t1 - t0) / 2)) ** 2;
  // vanos laterales: del anclaje (a 30 m) a lo alto de la torre, con algo de comba
  const [a, b] = x < t0 ? [PUENTE.x0, t0] : [PUENTE.x1, t1];
  const u = (x - a) / (b - a);
  return 30 + (top - 30) * u - 10 * Math.sin(Math.PI * u);
}

function puente(luces: Luces) {
  const g = new THREE.Group();
  const acero = new THREE.MeshStandardMaterial({ color: lin(0.11, 0.105, 0.115), roughness: 0.75, metalness: 0.2 });
  const caja = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), acero);
    m.position.set(x, y, z);
    g.add(m);
  };
  const { x0, x1, y, medio, alto } = PUENTE;
  caja(x1 - x0, 3, medio * 2, (x0 + x1) / 2, y - 1.5, 0); // tablero
  for (const tx of PUENTE.torres) {
    for (const s of [-1, 1]) caja(5, alto + 1.5, 5, tx, (alto - 1.5) / 2, s * medio);
    caja(5, 4, medio * 2 + 5, tx, alto - 2, 0); // viga de arriba: de aquí se cuelga
    caja(4, 3, medio * 2 + 5, tx, y - 6, 0); // y la de debajo del tablero
    for (const s of [-1, 1]) luces.add(tx, alto + 1, s * medio, [2.6, 0.15, 0.08], 2.2, 0.7);
  }
  // cables maestros, péndolas y el collar de luces
  const pend: number[] = [];
  for (const s of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let x = x0; x <= x1; x += 5) pts.push(new THREE.Vector3(x, cableY(x), s * medio));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.45, 6), acero));
    for (let x = x0 + 10; x < x1; x += 10) {
      const cy = cableY(x);
      if (cy > y + 1) pend.push(x, y, s * medio, x, cy, s * medio);
      luces.add(x, cy + 0.6, s * medio, [2.2, 1.9, 1.5], 0.9, -1);
    }
    for (let x = x0; x <= x1; x += 15) luces.add(x, y + 1, s * (medio - 0.5), [2.0, 1.4, 0.7], 0.7, -1);
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(pend, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: lin(0.2, 0.19, 0.2) })));
  return g;
}

// ---------- luces puntuales (farolas, balizas, puente) y coches, como puntos que brillan ----------
type Luces = { add: (x: number, y: number, z: number, col: [number, number, number], tam: number, parpadeo: number) => void; malla: () => THREE.Points };

const PUNTO_FRAG = /* glsl */ `varying vec3 vCol; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.08, length(q)); gl_FragColor = vec4(vCol * a, 1.0); }`;
const aditivo = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;

function luces(escala: THREE.IUniform<number>, tiempo: THREE.IUniform<number>): Luces {
  const pos: number[] = [], col: number[] = [], extra: number[] = [];
  return {
    add: (x, y, z, c, tam, parpadeo) => { pos.push(x, y, z); col.push(...c); extra.push(tam, parpadeo); },
    malla: () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute("aExtra", new THREE.Float32BufferAttribute(extra, 2));
      const p = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { uEscala: escala, uT: tiempo, uDens: { value: DENSIDAD } },
        vertexShader: /* glsl */ `
          attribute vec3 aCol; attribute vec2 aExtra; uniform float uEscala; uniform float uT; uniform float uDens; varying vec3 vCol;
          void main(){
            vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            float d = -mv.z;
            float on = aExtra.y < 0.0 ? 1.0 : 0.25 + 0.75 * step(0.55, fract(uT * 0.7 + aExtra.y));
            vCol = aCol * on * exp(-uDens * uDens * d * d);
            gl_PointSize = clamp(aExtra.x * uEscala / d, 1.2, 40.0);
          }`,
        fragmentShader: PUNTO_FRAG,
        ...aditivo,
      }));
      p.frustumCulled = false;
      return p;
    },
  };
}

function coches(escala: THREE.IUniform<number>, tiempo: THREE.IUniform<number>) {
  const r = azar(11);
  const o: number[] = [], d: number[] = [], m: number[] = [];
  const carril = (x: number, y: number, z: number, dx: number, dz: number, largo: number, cada: number) => {
    for (let i = 0; i < largo / cada; i++) {
      o.push(x, y, z);
      d.push(dx, 0, dz);
      m.push(largo, 8 + r() * 8, r() * largo);
    }
  };
  // circulan por la derecha: cada vía con un carril en cada sentido
  for (const x of AVENIDAS_M) { carril(x + 4, 0.7, -1520, 0, 1, 2420, 38); carril(x - 4, 0.7, 900, 0, -1, 2420, 38); }
  for (const x of AVENIDAS_Q) { carril(x + 3, 0.7, -900, 0, 1, 1800, 60); carril(x - 3, 0.7, 900, 0, -1, 1800, 60); }
  for (let z = -640; z <= 640; z += 160) { if (z) { carril(-700, 0.7, z + 3, 1, 0, 1255, 55); carril(555, 0.7, z - 3, -1, 0, 1255, 55); } }
  for (let z = -810; z <= 810; z += 180) { if (z) { carril(960, 0.7, z + 3, 1, 0, 1560, 70); carril(2520, 0.7, z - 3, -1, 0, 1560, 70); } }
  carril(-700, 0.7, 5, 1, 0, 1220, 26); carril(520, 0.7, -5, -1, 0, 1220, 26); // la calle de la ruta
  carril(960, 0.7, 4, 1, 0, 1560, 40); carril(2520, 0.7, -4, -1, 0, 1560, 40);
  carril(PUENTE.x0, PUENTE.y + 0.7, 5, 1, 0, PUENTE.x1 - PUENTE.x0, 18); carril(PUENTE.x1, PUENTE.y + 0.7, -5, -1, 0, PUENTE.x1 - PUENTE.x0, 18);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(o, 3));
  g.setAttribute("aDir", new THREE.Float32BufferAttribute(d, 3));
  g.setAttribute("aMov", new THREE.Float32BufferAttribute(m, 3));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uEscala: escala, uT: tiempo, uDens: { value: DENSIDAD } },
    vertexShader: /* glsl */ `
      attribute vec3 aDir; attribute vec3 aMov; uniform float uEscala; uniform float uT; uniform float uDens; varying vec3 vCol;
      void main(){
        vec3 p = position + aDir * mod(aMov.z + aMov.y * uT, aMov.x);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        // si se aleja de la cámara se le ven las luces de freno; si viene, los faros
        vCol = (dot(aDir, normalize(p - cameraPosition)) > 0.0 ? vec3(2.4, 0.12, 0.06) : vec3(2.2, 2.0, 1.7)) * exp(-uDens * uDens * d * d);
        gl_PointSize = clamp(1.3 * uEscala / d, 1.2, 26.0);
      }`,
    fragmentShader: PUNTO_FRAG,
    ...aditivo,
  }));
  p.frustumCulled = false;
  return p;
}

// ---------- detalles de la historia: depósitos, aguja, instituto, su casa ----------
function detalles(lz: Luces) {
  const g = new THREE.Group();
  const madera = new THREE.MeshStandardMaterial({ color: lin(0.16, 0.085, 0.045), roughness: 0.9 });
  const hierro = new THREE.MeshStandardMaterial({ color: lin(0.07, 0.065, 0.07), roughness: 0.6, metalness: 0.3 });

  const { tanques } = ciudad();
  const cuerpo = new THREE.CylinderGeometry(1, 1, 1, 14);
  cuerpo.translate(0, 0.5, 0);
  const techo = new THREE.ConeGeometry(1.08, 0.55, 14);
  techo.translate(0, 0.27, 0);
  const tq = new THREE.InstancedMesh(cuerpo, madera, tanques.length);
  const tt = new THREE.InstancedMesh(techo, madera, tanques.length);
  const m4 = new THREE.Matrix4();
  tanques.forEach((t, i) => {
    const alto = t.r * 2.1;
    tq.setMatrixAt(i, m4.makeScale(t.r, alto, t.r).setPosition(t.x, t.y + 2.5, t.z));
    tt.setMatrixAt(i, m4.makeScale(t.r, t.r, t.r).setPosition(t.x, t.y + 2.5 + alto, t.z));
  });
  g.add(tq, tt);

  // la aguja de la torre de Midtown, con su baliza
  const remate = TORRE_ALTA[1];
  const aguja = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.3, 58, 8), hierro);
  aguja.position.set(remate.x, remate.y + remate.h + 29, remate.z);
  g.add(aguja);
  lz.add(remate.x, remate.y + remate.h + 59, remate.z, [3, 0.2, 0.1], 3, 0.1);

  // el letrero del instituto, en la fachada que da a la calle
  const cv = document.createElement("canvas");
  cv.width = 1024; cv.height = 112;
  const c = cv.getContext("2d")!;
  c.fillStyle = "#fff4e0";
  c.font = "700 74px Georgia, 'Times New Roman', serif";
  c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText("INSTITUTO DE CIENCIAS", 512, 60);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const letrero = new THREE.Mesh(new THREE.PlaneGeometry(34, 3.7), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: lin(1.5, 1.4, 1.25) }));
  letrero.position.set(INSTITUTO.x, INSTITUTO.h - 4.5, INSTITUTO.z - INSTITUTO.d / 2 - 0.06);
  letrero.rotation.y = Math.PI;
  g.add(letrero);

  // su casa: el cuarto detrás del hueco y la escalera de incendios
  const fz = CASA.z + CASA.d / 2; // fachada sur
  const cuarto = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 4.4), new THREE.MeshStandardMaterial({ color: lin(0.06, 0.055, 0.05), roughness: 0.9, side: THREE.BackSide }));
  cuarto.position.set(VENTANA[0], SUELO_ESCALERA + 1.6, fz - 2.2);
  g.add(cuarto);
  const flexo = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: lin(1.4, 0.85, 0.4) }));
  flexo.position.set(VENTANA[0] - 1.4, SUELO_ESCALERA + 1.05, fz - 3.3); // en un rincón: no le tapa al entrar
  const lampara = new THREE.PointLight(lin(1, 0.6, 0.3), 4, 7, 1.5);
  lampara.position.copy(flexo.position);
  g.add(flexo, lampara);
  const calida = new THREE.PointLight(lin(1, 0.6, 0.3), 6, 9, 1.6); // y la luz que sale a la escalera
  calida.position.set(VENTANA[0], VENTANA[1] + 0.3, fz + 0.6);
  g.add(calida);
  const barra = (w: number, h: number, d: number, x: number, y: number, z: number, rz = 0) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hierro);
    b.position.set(x, y, z);
    b.rotation.z = rz;
    g.add(b);
  };
  for (let k = 0; k < 4; k++) {
    const y = SUELO_ESCALERA - 3.2 * k;
    barra(6.4, 0.07, 1.3, VENTANA[0], y, fz + 0.65);
    barra(6.4, 0.05, 0.05, VENTANA[0], y + 1, fz + 1.3);
    for (let x = -3.1; x <= 3.1; x += 0.5) barra(0.025, 1, 0.025, VENTANA[0] + x, y + 0.5, fz + 1.3);
    if (k < 3) barra(4.2, 0.08, 0.6, VENTANA[0] - 0.8, y - 1.6, fz + 0.4, -0.85); // tramo de escalera
  }

  // farolas en la calle de la ruta y balizas en lo alto de los rascacielos
  for (let x = -700; x < PUENTE.x0; x += 30) for (const s of [-1, 1]) lz.add(x, 7, s * (CALLE_M - 2), [2.0, 1.2, 0.5], 1.1, -1);
  for (let x = PUENTE.x1 + 10; x < 2520; x += 30) for (const s of [-1, 1]) lz.add(x, 6, s * (CALLE_Q - 1.5), [2.0, 1.2, 0.5], 1.0, -1);
  return g;
}

// ---------- el muñeco ----------
const TRAJE_FRAG = /* glsl */ `
  const vec3 ROJO = vec3(0.48, 0.012, 0.018);
  const vec3 AZUL = vec3(0.016, 0.042, 0.23);
  const vec3 NEGRO = vec3(0.006, 0.004, 0.005);
  float malla(vec2 s){
    vec2 ab = vec2(s.x + s.y, s.x - s.y) / 0.05;
    vec2 d = abs(ab - floor(ab + 0.5));
    vec2 fw = max(fwidth(ab), vec2(1e-4));
    vec2 l = 1.0 - smoothstep(0.05 - fw, 0.05 + fw, d);
    return mix(max(l.x, l.y), 0.2, smoothstep(0.25, 0.55, max(fw.x, fw.y)));
  }
  vec3 traje(){
    vec3 c = ROJO; float rojo = 1.0; vec2 sup = vec2(0.0); float ojo = 0.0;
    vec3 L = vLocal;
    float th = atan(L.x, L.z);
    if (uParte == 0) { // cabeza: entera roja, ojos grandes blancos con borde negro
      vec3 q = normalize(L);
      float ph = atan(q.x, q.z), el = asin(clamp(q.y, -1.0, 1.0));
      sup = vec2(ph * 0.11, el * 0.125);
      vec2 e = vec2((abs(ph) - 0.5) / 0.4, (el - 0.1) / 0.27);
      float an = -0.5;
      e = mat2(cos(an), sin(an), -sin(an), cos(an)) * e;
      e.y *= e.y < 0.0 ? 1.4 : 1.0;
      float r = length(e), fw = max(fwidth(r), 1e-4);
      float borde = 1.0 - smoothstep(1.0 - fw, 1.0 + fw, r);
      float blanco = 1.0 - smoothstep(0.84 - fw, 0.84 + fw, r);
      c = mix(c, NEGRO, borde);
      c = mix(c, vec3(0.8, 0.82, 0.86) * (0.85 + 0.15 * (1.0 - r)), blanco);
      rojo = 1.0 - borde; ojo = blanco;
    } else if (uParte == 1) { // tronco: centro rojo, costados azules, cinturón rojo, cadera azul
      sup = vec2(th * 0.15, L.y);
      float umbral = mix(0.42, 0.82, smoothstep(0.16, 0.46, L.y));
      float az = smoothstep(umbral - 0.03, umbral + 0.03, abs(sin(th))) * (1.0 - smoothstep(0.47, 0.51, L.y));
      az = max(az, 1.0 - smoothstep(0.07, 0.085, L.y));
      az *= 1.0 - smoothstep(0.08, 0.09, L.y) * (1.0 - smoothstep(0.125, 0.135, L.y));
      c = mix(ROJO, AZUL, az); rojo = 1.0 - az;
    } else if (uParte == 2) { // brazo: azul con el hombro y una franja delantera rojos
      sup = vec2(th * 0.045, L.y);
      float az = smoothstep(0.04, 0.07, -L.y) * smoothstep(0.85, 1.05, abs(th));
      c = mix(ROJO, AZUL, az); rojo = 1.0 - az;
    } else if (uParte == 3) { // antebrazo: azul arriba, guante rojo
      sup = vec2(th * 0.04, L.y);
      float az = 1.0 - smoothstep(0.11, 0.13, -L.y + 0.02 * cos(th));
      c = mix(ROJO, AZUL, az); rojo = 1.0 - az;
    } else if (uParte == 4) { // muslo: azul
      sup = vec2(th * 0.07, L.y); c = AZUL; rojo = 0.0;
    } else if (uParte == 5) { // pierna: azul con la bota roja en pico
      sup = vec2(th * 0.05, L.y);
      float az = 1.0 - smoothstep(0.19, 0.21, -L.y + 0.06 * cos(th));
      c = mix(ROJO, AZUL, az); rojo = 1.0 - az;
    } else { // manos y pies
      sup = vec2(th * 0.04, L.y);
    }
    float m = malla(sup) * rojo * (1.0 - ojo);
    return mix(c, NEGRO, m * 0.85);
  }`;

const PARTES = { cabeza: 0, tronco: 1, brazo: 2, antebrazo: 3, muslo: 4, pierna: 5, extremo: 6 } as const;

function traje(parte: number) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uParte = { value: parte };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLocal;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocal = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vLocal;\nuniform int uParte;\n${TRAJE_FRAG}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = traje();");
  };
  m.customProgramCacheKey = () => "traje";
  return m;
}

/** Hueso con perfil de torno: [fracción del largo, radio], de arriba (la articulación) abajo. */
function hueso(largo: number, perfil: [number, number][]) {
  const pts = perfil.map(([t, r]) => new THREE.Vector2(r, -t * largo)).reverse();
  return new THREE.LatheGeometry(pts, 16);
}

function muneco() {
  const raiz = new THREE.Group();
  const cuerpo = new THREE.Group();
  raiz.add(cuerpo);
  raiz.scale.setScalar(0.96);
  const mats = Object.fromEntries(Object.entries(PARTES).map(([k, v]) => [k, traje(v)])) as unknown as Record<keyof typeof PARTES, THREE.Material>;

  const tronco = new THREE.Mesh(
    new THREE.LatheGeometry(
      [[0, -0.07], [0.1, -0.05], [0.15, 0.03], [0.145, 0.12], [0.128, 0.22], [0.142, 0.32], [0.172, 0.42], [0.188, 0.5], [0.16, 0.56], [0.075, 0.6], [0.06, 0.66], [0, 0.69]].map(([r, y]) => new THREE.Vector2(r, y)),
      20,
    ),
    mats.tronco,
  );
  tronco.scale.z = 0.62;
  cuerpo.add(tronco);

  // el emblema: un diafragma de cámara plateado, propio (sin araña)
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
  const emb = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), new THREE.MeshStandardMaterial({ alphaMap: new THREE.CanvasTexture(cv), transparent: true, color: lin(0.75, 0.77, 0.8), emissive: lin(0.12, 0.12, 0.13), metalness: 0.4, roughness: 0.3 }));
  emb.position.set(0, 0.43, 0.112);
  emb.rotation.x = -0.12;
  cuerpo.add(emb);

  const cuello = new THREE.Group();
  cuello.position.y = 0.64;
  cuerpo.add(cuello);
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mats.cabeza);
  cabeza.scale.set(0.105, 0.13, 0.118);
  cabeza.position.set(0, 0.12, 0.01);
  cuello.add(cabeza);

  // cada articulación lleva una bola del mismo tejido: así no se ven huecos al doblar
  const bola = new THREE.SphereGeometry(1, 14, 10);
  const articulacion = (padre: THREE.Object3D, x: number, y: number, r: number, mat: THREE.Material) => {
    const j = new THREE.Group();
    j.position.set(x, y, 0);
    const b = new THREE.Mesh(bola, mat);
    b.scale.setScalar(r);
    j.add(b);
    padre.add(j);
    return j;
  };
  const brazo = (lado: 1 | -1) => {
    const hombro = articulacion(cuerpo, lado * 0.19, 0.52, 0.058, mats.brazo);
    hombro.rotation.z = lado * 0.12;
    hombro.add(new THREE.Mesh(hueso(0.29, [[0, 0], [0.04, 0.055], [0.25, 0.052], [0.8, 0.04], [0.96, 0.036], [1, 0]]), mats.brazo));
    const codo = articulacion(hombro, 0, -0.29, 0.038, mats.antebrazo);
    codo.add(new THREE.Mesh(hueso(0.26, [[0, 0], [0.04, 0.038], [0.3, 0.043], [0.9, 0.03], [1, 0]]), mats.antebrazo));
    const mano = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mats.extremo);
    mano.scale.set(0.03, 0.06, 0.045);
    mano.position.y = -0.3;
    codo.add(mano);
    return { hombro, codo, mano };
  };
  const pierna = (lado: 1 | -1) => {
    const cadera = articulacion(cuerpo, lado * 0.09, 0, 0.074, mats.muslo);
    cadera.rotation.z = lado * 0.05;
    cadera.add(new THREE.Mesh(hueso(0.44, [[0, 0], [0.03, 0.075], [0.3, 0.078], [0.8, 0.058], [0.97, 0.05], [1, 0]]), mats.muslo));
    const rodilla = articulacion(cadera, 0, -0.44, 0.05, mats.pierna);
    rodilla.add(new THREE.Mesh(hueso(0.43, [[0, 0], [0.03, 0.05], [0.3, 0.055], [0.85, 0.036], [1, 0]]), mats.pierna));
    const pie = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.17, 4, 10), mats.extremo);
    pie.rotation.x = Math.PI / 2;
    pie.position.set(0, -0.45, 0.06);
    rodilla.add(pie);
    return { cadera, rodilla };
  };
  const L = brazo(1), R = brazo(-1); // +X local es la izquierda del muñeco (mira a +Z)
  const PL = pierna(1), PR = pierna(-1);
  raiz.traverse((o) => { o.frustumCulled = false; });

  const hilo = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 5, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: lin(1.5, 1.5, 1.6) }));
  hilo.frustumCulled = false;

  const base = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), arriba = new THREE.Vector3(0, 1, 0);
  const mano = new THREE.Vector3(), k = new THREE.Vector3();
  return {
    raiz,
    hilo,
    poner(p: number) {
      const e = estado(p);
      raiz.position.set(...e.pos);
      y.set(...e.arriba).normalize();
      z.set(...e.frente);
      z.addScaledVector(y, -z.dot(y)).normalize();
      x.crossVectors(y, z);
      raiz.quaternion.setFromRotationMatrix(base.makeBasis(x, y, z));
      const q = e.pose;
      cuerpo.rotation.x = e.giro + q.lean;
      cuello.rotation.x = q.head;
      L.hombro.rotation.x = -q.shL; L.codo.rotation.x = -q.elL;
      R.hombro.rotation.x = -q.shR; R.codo.rotation.x = -q.elR;
      PL.cadera.rotation.x = -q.hipL; PL.rodilla.rotation.x = q.knL * -1;
      PR.cadera.rotation.x = -q.hipR; PR.rodilla.rotation.x = q.knR * -1;
      hilo.visible = !!e.ancla && e.hilo > 0.01;
      if (e.ancla) {
        raiz.updateMatrixWorld(true);
        (e.lado < 0 ? L : R).mano.getWorldPosition(mano);
        k.set(...e.ancla).sub(mano);
        const largo = k.length() * e.hilo;
        hilo.position.copy(mano);
        hilo.quaternion.setFromUnitVectors(arriba, k.normalize());
        hilo.scale.set(1, largo, 1);
      }
      return e;
    },
  };
}

// ---------- montaje ----------
export function montar(canvas: HTMLCanvasElement) {
  const tactil = matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, tactil ? 1 : 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const escena = new THREE.Scene();
  escena.fog = new THREE.FogExp2(NIEBLA, DENSIDAD);
  const cam = new THREE.PerspectiveCamera(58, 1, 0.05, 9000);
  const escala = { value: 500 }, tiempo = { value: 0 };

  escena.add(new THREE.HemisphereLight(lin(0.35, 0.3, 0.6), lin(0.06, 0.04, 0.05), 1.3));
  const sol = new THREE.DirectionalLight(lin(1, 0.55, 0.3), 2.2); // contraluz del atardecer
  sol.position.copy(LUZ).multiplyScalar(100);
  const relleno = new THREE.DirectionalLight(lin(0.5, 0.6, 1), 1.1); // la ciudad le ilumina de cara
  escena.add(sol, relleno, relleno.target);

  const lz = luces(escala, tiempo);
  const { malla: casas, cajas } = edificios();
  for (const c of cajas) if (c.y + c.h > 190 && c.w * c.d < 900) lz.add(c.x, c.y + c.h + 1, c.z, [2.6, 0.15, 0.08], 2.2, (c.s * 7) % 1);
  const { g: tierra, agua } = suelo();
  const fig = muneco();
  escena.add(cielo(), casas, tierra, puente(lz), detalles(lz), coches(escala, tiempo), fig.raiz, fig.hilo);
  escena.add(lz.malla());

  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: tactil ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(escena, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.7, 0.5, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let fov = 58;
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    cam.aspect = w / h;
    fov = 0; // obliga a recalcular
  };
  resize();

  const mira = new THREE.Vector3();
  return {
    render(p: number, t: number, fija?: Toma) {
      tiempo.value = t;
      (agua.material as THREE.ShaderMaterial).uniforms.uT.value = t;
      fig.poner(p);
      const toma = fija ?? camara(p);
      cam.position.set(...toma.pos);
      cam.lookAt(mira.set(...toma.mira));
      // en vertical, más campo para que quepa la calle
      const f = Math.min(toma.fov * (cam.aspect < 1 ? 1 + (1 - cam.aspect) * 0.55 : 1), 92);
      if (f !== fov) {
        fov = cam.fov = f;
        cam.updateProjectionMatrix();
        escala.value = (canvas.clientHeight * renderer.getPixelRatio()) / (2 * Math.tan((f * Math.PI) / 360));
      }
      relleno.position.copy(cam.position);
      relleno.target.position.copy(fig.raiz.position);
      composer.render();
    },
    resize,
    destroy() {
      composer.dispose();
      rt.dispose();
      renderer.dispose();
      escena.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose());
      });
    },
  };
}
export type Ciudad3D = ReturnType<typeof montar>;
