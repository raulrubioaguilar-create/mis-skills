// La escena de la ciudad: los fotogramas reales de fondo (con su fundido y su empuje entre planos) y,
// delante, el muñeco articulado en 3D. Se carga aparte (import dinámico) y solo pinta cuando se le pide
// con render(p, t): el bucle lo lleva quien lo monta.
import * as THREE from "three";
import { FOV, PLANOS, figura, montaje, type Estado, type Montaje } from "@/lib/pelicula";

const lin = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b);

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
    /** Le coloca según el estado; `kx` estrecha las x en pantallas verticales (el fondo se recorta por los lados). */
    poner(e: Estado, kx: number) {
      raiz.position.set(e.pos[0] * kx, e.pos[1], e.pos[2]);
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
        k.set(e.ancla[0] * kx, e.ancla[1], e.ancla[2]).sub(mano);
        const largo = k.length() * e.hilo;
        hilo.position.copy(mano);
        hilo.quaternion.setFromUnitVectors(arriba, k.normalize());
        hilo.scale.set(1, largo, 1);
      }
    },
  };
}

// ---------- los fotogramas ----------
const EN_VUELO = 6;
const nombre = (plano: number, f: number) => `img/ciudad/${PLANOS[plano].id}/${String(f).padStart(3, "0")}.webp`;

/**
 * Carga los fotogramas poco a poco y por prioridad: primero los de alrededor de donde está el scroll,
 * luego uno de cada cuatro de toda la escena (para poder correr pronto) y al final el resto.
 */
function rollo(alCargar: () => void) {
  const imgs = PLANOS.map((p) => Array<HTMLImageElement | null>(p.n).fill(null));
  const pedido = PLANOS.map((p) => new Uint8Array(p.n));
  let enVuelo = 0, vivo = true;

  const pedir = (i: number, f: number) => {
    if (enVuelo >= EN_VUELO || f < 0 || f >= PLANOS[i].n || pedido[i][f]) return;
    pedido[i][f] = 1;
    enVuelo++;
    const img = new Image();
    img.decoding = "async";
    img.src = nombre(i, f);
    img.decode()
      .then(() => { if (vivo) { imgs[i][f] = img; alCargar(); } })
      .catch(() => { pedido[i][f] = 0; }) // se vuelve a pedir más tarde
      .finally(() => { enVuelo--; });
  };

  return {
    /** Pide lo que más falta hace para el punto actual (llamar en cada fotograma: es barato). */
    bombear(m: Montaje) {
      for (const t of [m.a, m.b]) {
        if (!t) continue;
        const f = Math.round(t.f);
        for (let d = 0; d < 10; d++) { pedir(t.plano, f + d); pedir(t.plano, f - d); }
        if (t.plano + 1 < PLANOS.length) for (let d = 0; d < 4; d++) pedir(t.plano + 1, d);
      }
      for (let paso = 4; paso >= 1; paso = paso === 4 ? 2 : paso - 1)
        for (let i = 0; i < PLANOS.length; i++) for (let f = 0; f < PLANOS[i].n; f += paso) pedir(i, f);
    },
    /** El fotograma cargado más cercano al que toca (si no hay ninguno del plano, null). */
    cerca(i: number, f: number) {
      const n = PLANOS[i].n, c = Math.min(n - 1, Math.max(0, Math.round(f)));
      for (let d = 0; d < n; d++) {
        const x = imgs[i][c - d] ?? imgs[i][c + d];
        if (x) return x;
      }
      return null;
    },
    destroy() { vivo = false; },
  };
}

// ---------- el fondo ----------
const FONDO_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FONDO_FRAG = /* glsl */ `
  uniform sampler2D tA, tB;
  uniform float uMezcla, uZA, uZB, uBorroso, uExp, uSat, uT;
  uniform vec2 uCubre, uRes;
  varying vec2 vUv;
  // a pantalla completa sin deformar (como object-fit: cover) y con zoom hacia el centro;
  // al fundir, un poco de desenfoque radial: la cámara empuja a través del corte
  vec3 muestra(sampler2D t, float z){
    vec2 q = (vUv - 0.5) * uCubre / z + 0.5;
    vec2 d = (q - 0.5) * uBorroso * 0.05;
    vec3 s = vec3(0.0);
    for (int i = 0; i < 6; i++) s += texture2D(t, q - d * float(i) / 5.0).rgb;
    return s / 6.0;
  }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){
    vec3 c = muestra(tA, uZA);
    if (uMezcla > 0.0) c = mix(c, muestra(tB, uZB), uMezcla);
    c *= uExp;
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, uSat);
    vec2 v = (vUv - 0.5) * vec2(1.0, 0.82);
    c *= 1.0 - 0.38 * smoothstep(0.32, 0.78, length(v)); // viñeta
    c += (hash(floor(vUv * uRes) + fract(uT * 7.13) * 91.7) - 0.5) * 0.045; // grano
    gl_FragColor = vec4(c, 1.0);
  }`;

function fondo() {
  const tex = () => {
    const t = new THREE.Texture();
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: FONDO_VERT,
    fragmentShader: FONDO_FRAG,
    uniforms: {
      tA: { value: tex() }, tB: { value: tex() },
      uMezcla: { value: 0 }, uZA: { value: 1 }, uZB: { value: 1 }, uBorroso: { value: 0 },
      uExp: { value: 1 }, uSat: { value: 1 }, uT: { value: 0 },
      uCubre: { value: new THREE.Vector2(1, 1) }, uRes: { value: new THREE.Vector2(1, 1) },
    },
    depthTest: false,
    depthWrite: false,
  });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  malla.frustumCulled = false;
  malla.renderOrder = -1;
  malla.visible = false; // hasta que llega el primer fotograma se ve el color de la sección
  /** Pone una imagen en una de las dos texturas, solo si ha cambiado. */
  const poner = (u: "tA" | "tB", img: HTMLImageElement | null) => {
    const t = mat.uniforms[u].value as THREE.Texture;
    if (!img || t.image === img) return !!img || !!t.image;
    t.image = img;
    t.needsUpdate = true;
    return true;
  };
  return { malla, mat, poner };
}

// ---------- montaje ----------
export function montar(canvas: HTMLCanvasElement, alCargar: () => void) {
  const tactil = matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, tactil ? 1.25 : 1.5));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog(0x000000, 14, 90); // a lo lejos se funde con la bruma del plano
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);

  const cielo = new THREE.HemisphereLight(0xffffff, 0x000000, 0.75);
  const clave = new THREE.DirectionalLight(0xffffff, 1);
  const relleno = new THREE.DirectionalLight(0xffffff, 0.6);
  relleno.position.set(0.3, 0.4, 1);
  const fig = muneco();
  const bg = fondo();
  escena.add(bg.malla, cielo, clave, relleno, fig.raiz, fig.hilo);
  const fotos = rollo(alCargar);

  let kx = 1;
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const v = 16 / 9;
    bg.mat.uniforms.uCubre.value.set(Math.min(1, cam.aspect / v), Math.min(1, v / cam.aspect));
    bg.mat.uniforms.uRes.value.set(w / 1.6, h / 1.6);
    // en vertical se ve solo el centro del plano: el muñeco se acerca al centro para no salirse
    kx = Math.max(0.3, Math.min(1, cam.aspect / v));
  };
  resize();

  const c = new THREE.Color();
  return {
    render(p: number, t: number) {
      const m = montaje(p);
      fotos.bombear(m);
      const u = bg.mat.uniforms;
      const hayA = bg.poner("tA", fotos.cerca(m.a.plano, m.a.f));
      const hayB = m.b ? bg.poner("tB", fotos.cerca(m.b.plano, m.b.f)) : false;
      bg.malla.visible = hayA || hayB;
      u.uMezcla.value = m.b ? (hayA ? (hayB ? m.mezcla : 0) : 1) : 0;
      u.uZA.value = m.a.zoom;
      u.uZB.value = m.b?.zoom ?? 1;
      u.uBorroso.value = m.borroso;
      u.uExp.value = m.exp;
      u.uSat.value = m.sat;
      u.uT.value = t;

      // la luz del plano: cielo y suelo, la principal (casi siempre a contraluz) y un relleno desde la cámara
      const L = m.luz;
      const arriba = PLANOS[m.b && m.mezcla > 0.5 ? m.b.plano : m.a.plano].arriba;
      cielo.position.set(...arriba);
      cielo.color.setRGB(...L.cielo);
      cielo.groundColor.setRGB(...L.suelo);
      clave.position.set(...L.desde);
      clave.color.setRGB(...L.clave);
      relleno.color.setRGB(...L.relleno);
      (escena.fog as THREE.Fog).color.copy(c.setRGB(...L.cielo).multiplyScalar(0.6));

      fig.poner(figura(p), kx);
      renderer.render(escena, cam);
    },
    resize,
    destroy() {
      fotos.destroy();
      renderer.dispose();
      escena.traverse((o) => {
        const mm = o as THREE.Mesh;
        mm.geometry?.dispose();
        (Array.isArray(mm.material) ? mm.material : mm.material ? [mm.material] : []).forEach((x) => {
          for (const v of Object.values((x as THREE.ShaderMaterial).uniforms ?? {})) (v.value as THREE.Texture)?.isTexture && v.value.dispose();
          x.dispose();
        });
      });
    },
  };
}
export type Pelicula3D = ReturnType<typeof montar>;
