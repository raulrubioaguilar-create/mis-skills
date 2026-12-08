// El motor de la ciudad: de fondo, los vídeos reales (seis planos que se funden con un empujón de cámara)
// y, delante, el muñeco 3D con su telaraña. El scroll lleva el recorrido y el vídeo le sigue. Se carga
// aparte (import dinámico) y no tiene bucle propio: quien lo monta llama a render(tau, vel, t) en cada fotograma.
import * as THREE from "three";
import { FOV } from "@/lib/pelicula";
import { PLANOS, estado, fondo, ritmo, type Fondo } from "@/lib/vuelo";
import { cargarMuneco } from "./muneco";

const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ASPECTO_VIDEO = 16 / 9;

// ---------- los vídeos ----------

/**
 * Un <video> por plano. Solo se descargan el plano en el que está y el siguiente; mientras un vídeo no
 * tiene imagen se ve su póster (el fotograma de su zona). Si el servidor no deja leerlo a trozos (y no
 * se puede saltar dentro), se baja entero y se reproduce desde la memoria.
 */
function rollo() {
  const enteros: string[] = [];
  const vids = PLANOS.map((p) => {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "none";
    v.disableRemotePlayback = true;
    const url = `video/${p.id}.mp4`;
    let entero = false;
    const bajarEntero = () => {
      if (entero) return;
      entero = true;
      fetch(url)
        .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
        .then((b) => {
          const u = URL.createObjectURL(b);
          enteros.push(u);
          v.src = u;
          v.load();
        })
        .catch(() => {}); // sin vídeo se queda el póster
    };
    v.addEventListener("error", bajarEntero);
    v.addEventListener("loadedmetadata", () => { if (!entero && v.seekable.length === 0) bajarEntero(); });
    return Object.assign(v, { _url: url });
  });
  const pedir = (i: number) => {
    const v = vids[i];
    if (!v || v.preload === "auto") return;
    v.preload = "auto";
    if (!v.src) v.src = v._url;
  };
  // con el ahorro de batería del iPhone (o si el navegador pide un gesto) un vídeo solo arranca si su primer
  // play llega dentro de un toque: cada toque desbloquea los que ya están pedidos
  const desbloquear = () => vids.forEach((v) => {
    if (v.src && !v.dataset.ok) { v.dataset.ok = "1"; v.play().catch(() => { delete v.dataset.ok; }); }
  });
  addEventListener("touchend", desbloquear, { passive: true });
  addEventListener("click", desbloquear);
  const texturas = vids.map((v) => {
    const t = new THREE.VideoTexture(v);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  });
  const carga = new THREE.TextureLoader();
  const posters = PLANOS.map((p) => {
    const t = carga.load(`img/ciudad/${p.id}.webp`);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  });

  /** Lleva el vídeo `i` al segundo `t` a la velocidad `vel`: acelera o frena un poco para no desfasarse. */
  const sincronizar = (i: number, t: number, vel: number) => {
    const v = vids[i];
    // el Safari del iPhone no descarga nada hasta que se le da a play
    if (v.readyState < 1) { if (vel >= 0.05 && v.paused) v.play().catch(() => {}); return; }
    const d = t - v.currentTime;
    if (vel < 0.05) {
      if (!v.paused) v.pause();
      if (Math.abs(d) > 0.05 && !v.seeking) v.currentTime = t;
      return;
    }
    if (Math.abs(d) > 0.8 && !v.seeking) v.currentTime = t; // un salto (otra zona, otro plano)
    const r = limita(vel + d * 1.2, 0.25, 4);
    if (Math.abs(v.playbackRate - r) > 0.03) v.playbackRate = r;
    if (v.paused) v.play().catch(() => {});
  };

  return {
    /** Pone en marcha lo que se ve, pide lo siguiente y para lo demás. Devuelve la textura de cada toma. */
    mover(f: Fondo, vel: number) {
      const usados = [f.a.plano, f.b?.plano].filter((x): x is number => x !== undefined);
      for (const i of usados) { pedir(i); pedir(i + 1); }
      vids.forEach((v, i) => { if (!usados.includes(i) && !v.paused) v.pause(); });
      // `vel` es la del recorrido: cada vídeo va a su ritmo
      for (const t of [f.a, f.b]) if (t) sincronizar(t.plano, t.t, vel * ritmo(t.plano));
      const tex = (i: number) => (vids[i].readyState >= 2 ? texturas[i] : posters[i].image ? posters[i] : null);
      return { a: tex(f.a.plano), b: f.b ? tex(f.b.plano) : null };
    },
    parar() { vids.forEach((v) => v.pause()); },
    destroy() {
      removeEventListener("touchend", desbloquear);
      removeEventListener("click", desbloquear);
      vids.forEach((v) => { v.pause(); v.removeAttribute("src"); v.load(); });
      enteros.forEach((u) => URL.revokeObjectURL(u));
      [...texturas, ...posters].forEach((t) => t.dispose());
    },
  };
}

// ---------- el fondo ----------
const FONDO_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FONDO_FRAG = /* glsl */ `
  uniform sampler2D tA, tB;
  uniform float uMezcla, uZA, uZB, uBorroso, uExp, uSat, uT, uGiro, uAspecto;
  uniform vec2 uCubre, uRes;
  varying vec2 vUv;
  // a pantalla completa sin deformar (como object-fit: cover), con zoom hacia el centro y girada un poco
  // con él; con la velocidad y al fundir, desenfoque radial: la cámara empuja hacia delante
  vec3 muestra(sampler2D t, float z){
    vec2 p = (vUv - 0.5) * vec2(uAspecto, 1.0);
    float cg = cos(uGiro), sg = sin(uGiro);
    p = vec2(cg * p.x - sg * p.y, sg * p.x + cg * p.y) / vec2(uAspecto, 1.0);
    vec2 q = p * uCubre / z + 0.5;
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
    c += (hash(floor(vUv * uRes) + fract(uT * 7.13) * 91.7) - 0.5) * 0.035; // grano
    gl_FragColor = vec4(c, 1.0);
  }`;

function lienzoFondo() {
  const mat = new THREE.ShaderMaterial({
    vertexShader: FONDO_VERT,
    fragmentShader: FONDO_FRAG,
    uniforms: {
      tA: { value: null }, tB: { value: null },
      uMezcla: { value: 0 }, uZA: { value: 1 }, uZB: { value: 1 }, uBorroso: { value: 0 },
      uExp: { value: 1 }, uSat: { value: 1 }, uT: { value: 0 }, uGiro: { value: 0 }, uAspecto: { value: 1 },
      uCubre: { value: new THREE.Vector2(1, 1) }, uRes: { value: new THREE.Vector2(1, 1) },
    },
    depthTest: false,
    depthWrite: false,
  });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  malla.frustumCulled = false;
  malla.renderOrder = -1;
  malla.visible = false; // hasta que llega la primera imagen se ve el color de la sección
  return { malla, mat };
}

// ---------- montaje ----------
export async function montar(canvas: HTMLCanvasElement) {
  const tactil = matchMedia("(pointer: coarse)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, tactil ? 1.5 : 1.75));
  renderer.setClearColor(0x0b0d12);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const fig = await cargarMuneco("modelos/cuerpo.json");
  fig.raiz.scale.setScalar(1.2); // algo más grande que de verdad: se le tiene que ver bien a esta distancia
  const escena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);
  const cielo = new THREE.HemisphereLight(0xffffff, 0x000000, 1.3);
  const clave = new THREE.DirectionalLight(0xffffff, 2.2);
  const relleno = new THREE.DirectionalLight(0xffffff, 1.1);
  relleno.position.set(0.3, 0.4, 1);
  const bg = lienzoFondo();
  escena.add(bg.malla, cielo, clave, relleno, fig.raiz, fig.hilo);
  const videos = rollo();

  let kx = 1, cubre: [number, number] = [1, 1];
  const resize = () => {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    cubre = [Math.min(1, cam.aspect / ASPECTO_VIDEO), Math.min(1, ASPECTO_VIDEO / cam.aspect)];
    bg.mat.uniforms.uCubre.value.set(...cubre);
    bg.mat.uniforms.uRes.value.set(w / 1.6, h / 1.6);
    bg.mat.uniforms.uAspecto.value = cam.aspect;
    // en vertical se ve solo el centro del plano: él se acerca al centro para no salirse
    kx = limita(cam.aspect / ASPECTO_VIDEO, 0.3, 1);
  };
  resize();

  return {
    /** Pinta el punto `tau` del recorrido, que avanza a `vel` (s/s); `t` es el reloj (s). `quieto`: sin giro ni desenfoque de cámara. */
    render(tau: number, vel: number, t: number, quieto = false) {
      const f: Fondo = fondo(tau, t);
      if (quieto) f.giro = f.borroso = 0;
      const tex = videos.mover(f, vel);
      const u = bg.mat.uniforms;
      u.tA.value = tex.a ?? tex.b;
      u.tB.value = tex.b ?? tex.a;
      bg.malla.visible = !!(tex.a || tex.b);
      u.uMezcla.value = f.b ? f.mezcla : 0;
      u.uZA.value = f.a.zoom;
      u.uZB.value = f.b?.zoom ?? 1;
      u.uBorroso.value = f.borroso;
      u.uExp.value = f.exp;
      u.uSat.value = f.sat;
      u.uT.value = t;
      u.uGiro.value = f.giro;
      cam.rotation.z = f.giro; // el muñeco gira con el fondo

      // la luz del plano: cielo y suelo, la principal (casi siempre a contraluz) y un relleno desde la cámara
      const L = f.luz;
      cielo.position.set(...PLANOS[f.b && f.mezcla > 0.5 ? f.b.plano : f.a.plano].arriba);
      cielo.color.setRGB(...L.cielo);
      cielo.groundColor.setRGB(...L.suelo);
      clave.position.set(...L.desde);
      clave.color.setRGB(...L.clave);
      relleno.color.setRGB(...L.relleno);

      fig.poner(estado(tau, t), kx);
      renderer.render(escena, cam);
    },
    parar: () => videos.parar(),
    resize,
    destroy() {
      videos.destroy();
      renderer.dispose();
      escena.traverse((o) => {
        const mm = o as THREE.Mesh;
        mm.geometry?.dispose();
        (Array.isArray(mm.material) ? mm.material : mm.material ? [mm.material] : []).forEach((x) => x.dispose());
      });
    },
  };
}
export type Vuelo3D = Awaited<ReturnType<typeof montar>>;
