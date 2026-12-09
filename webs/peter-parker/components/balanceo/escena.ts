// El lienzo de la ciudad: renderer, cielo de atardecer, bruma, el sol con sus sombras y la luz del cielo.
import * as THREE from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";

export function ponerEscena(lienzo: HTMLCanvasElement, tactil: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, tactil ? 1.5 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const escena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(64, 1, 0.3, 1200);

  // cielo de atardecer y su reflejo en el cristal de las torres
  const SOL = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(86), THREE.MathUtils.degToRad(168));
  const cielo = new Sky();
  cielo.scale.setScalar(4000);
  const u = cielo.material.uniforms;
  u.turbidity.value = 7;
  u.rayleigh.value = 2.2;
  u.mieCoefficient.value = 0.006;
  u.mieDirectionalG.value = 0.86;
  u.sunPosition.value.copy(SOL);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const fondoCielo = new THREE.Scene();
  fondoCielo.add(cielo.clone());
  escena.environment = pmrem.fromScene(fondoCielo, 0.02).texture;
  pmrem.dispose();
  escena.add(cielo);
  escena.fog = new THREE.FogExp2(0xc99a7f, 0.0032);

  const sol = new THREE.DirectionalLight(0xffb27a, 3.2);
  sol.castShadow = true;
  sol.shadow.mapSize.set(tactil ? 1024 : 2048, tactil ? 1024 : 2048);
  const sc = sol.shadow.camera;
  sc.left = sc.bottom = -160;
  sc.right = sc.top = 160;
  sc.near = 10;
  sc.far = 700;
  sol.shadow.bias = -0.0006;
  escena.add(sol, sol.target);
  escena.add(new THREE.HemisphereLight(0x9fb4d6, 0x3a2c24, 1.3));

  const carga = new THREE.TextureLoader();
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  /** Una foto que se repite (fachadas de ambientCG, CC0). */
  const textura = (url: string) => {
    const t = carga.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  /** El sol sigue a Spider-Man para que las sombras le rodeen. */
  const seguirSol = (p: THREE.Vector3) => {
    sol.position.copy(p).addScaledVector(SOL, 400);
    sol.target.position.copy(p);
  };
  return { renderer, escena, cam, textura, aniso, seguirSol };
}
export type Escena = ReturnType<typeof ponerEscena>;
