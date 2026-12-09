// Spider-Man en la ciudad: la pose según el momento del balanceo, las piruetas al soltar la telaraña y las líneas de
// viento cuando va rápido. Con «reducir movimiento», sin viento y sin piruetas que no se pidan.
import * as THREE from "three";
import { cargarMuneco } from "@/components/muneco";
import type { Jugador } from "@/lib/ciudad";
import { frente } from "@/lib/ciudad";
import { POSES, espejo, largo, mixPose, por, pto, res, sum, unit, type Pose, type V3 } from "@/lib/pelicula";

const CAIDA: Pose = { lean: 0.1, head: -0.3, shL: 2.4, elL: 0.6, shR: 2.6, elR: 0.4, hipL: 0.5, knL: -1.4, hipR: 0.2, knR: -0.9 };
const ABIERTO: Pose = { lean: -0.15, head: 0.2, shL: 1.5, elL: 0.2, shR: 1.6, elR: 0.2, hipL: 0.35, knL: -0.4, hipR: -0.25, knR: -0.6 }; // brazos y piernas abiertos
/** Las piruetas al soltar la telaraña: voltereta, tirabuzón, mortal atrás, doble y giro en plancha. */
export const TRUCOS: { eje: "x" | "y" | "z"; vueltas: number; pose: Pose; dur: number }[] = [
  { eje: "x", vueltas: 1, pose: POSES.bola, dur: 0.8 },
  { eje: "z", vueltas: 1, pose: POSES.picado, dur: 0.75 },
  { eje: "x", vueltas: -1, pose: POSES.bola, dur: 0.85 },
  { eje: "x", vueltas: 2, pose: POSES.bola, dur: 1.15 },
  { eje: "y", vueltas: 1, pose: ABIERTO, dur: 0.8 },
];
const suave = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** La pose y hacia dónde apunta la cabeza en cada momento. */
export function objetivo(j: Jugador, t: number): { pose: Pose; arriba: V3 } {
  const vh = Math.hypot(j.vel[0], j.vel[2]);
  const frenteV: V3 = vh > 2 ? [j.vel[0] / vh, 0, j.vel[2] / vh] : frente(j.rumbo);
  let pose: Pose, arriba: V3;
  if (j.parado) {
    pose = mixPose(POSES.colgado, POSES.patada, 0.3 + 0.2 * Math.sin(t * 1.3));
    arriba = j.ancla ? unit(res(j.ancla, j.pos)) : [0, 1, 0];
  } else if (j.ancla) {
    // colgado detrás del ancla, piernas lanzadas en el fondo del arco, tirón hacia delante al subir
    const n = unit(res(j.pos, j.ancla));
    const fase = pto(n, frenteV);
    pose = fase < -0.15 ? mixPose(POSES.colgado, POSES.patada, Math.min(1, (fase + 0.7) / 0.55)) : mixPose(POSES.patada, POSES.tiron, Math.min(1, (fase + 0.15) / 0.5));
    arriba = por(n, -1);
  } else {
    const v = j.vel, vel = largo(v) || 1;
    if (v[1] > 2) {
      pose = mixPose(POSES.tiron, ABIERTO, Math.min(1, v[1] / 16));
      arriba = unit([frenteV[0] * 0.3, 1, frenteV[2] * 0.3]);
    } else {
      // cayendo rápido se tira de cabeza, como un clavadista
      const picado = Math.max(0, Math.min(0.75, (-v[1] - 9) / 16));
      pose = mixPose(mixPose(POSES.patada, CAIDA, Math.min(1, -v[1] / 12)), POSES.picado, picado);
      const recto: V3 = unit([frenteV[0] * -0.15, 1, frenteV[2] * -0.15]);
      arriba = unit(sum(por(recto, 1 - picado), por([v[0] / vel, v[1] / vel, v[2] / vel], picado)));
    }
  }
  return { pose: j.lado < 0 ? espejo(pose) : pose, arriba };
}

export async function ponerSpiderman(escena: THREE.Scene, reducido: boolean) {
  const fig = await cargarMuneco();
  fig.raiz.scale.setScalar(1.25);
  fig.hilo.geometry.scale(2.6, 1, 2.6);
  fig.raiz.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
  escena.add(fig.raiz, fig.hilo);

  let truco: { k: number; t: number } | null = null, ultimoTruco = -1;
  // lo que se ve va suavizado: sin saltos de postura al engancharse o soltarse
  const poseVista: Pose = { ...POSES.colgado };
  const arribaVista = new THREE.Vector3(0, 1, 0), frenteVista = new THREE.Vector3(0, 0, 1);
  const qTruco = new THREE.Quaternion(), ejes = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

  // líneas de viento cuando va rápido
  const NVIENTO = 60;
  const viento = Array.from({ length: NVIENTO }, () => new THREE.Vector3(1e5, 0, 0));
  const gViento = new THREE.BufferGeometry();
  gViento.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(NVIENTO * 6), 3));
  const lineas = new THREE.LineSegments(gViento, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  lineas.frustumCulled = false;
  lineas.visible = !reducido;
  escena.add(lineas);

  return {
    /** Al soltar la telaraña: pirueta si se ha pedido o, a veces, sola. Devuelve true si era pedida (sube un poco más). */
    soltar(j: Jugador, auto: boolean, pedida: boolean) {
      if (truco) return false;
      const sola = !reducido && j.vel[1] > 1 && largo(j.vel) > 24 && Math.random() < (auto ? 0.55 : 0.3);
      if (!pedida && !sola) return false;
      let k = Math.floor(Math.random() * TRUCOS.length);
      if (k === ultimoTruco) k = (k + 1) % TRUCOS.length;
      truco = { k, t: 0 };
      ultimoTruco = k;
      return pedida;
    },
    poner(j: Jugador, dt: number, t: number, tela: number) {
      let { pose, arriba } = objetivo(j, t);
      let giro = 0;
      if (truco) {
        const T = TRUCOS[truco.k];
        truco.t += dt;
        const x = Math.min(1, truco.t / T.dur);
        const encoge = Math.sin(Math.PI * x); // se recoge en medio de la vuelta y se abre al acabar
        pose = mixPose(pose, T.pose, Math.min(1, encoge * 1.6));
        arriba = [0, 1, 0];
        if (T.eje === "x") giro = T.vueltas * 2 * Math.PI * suave(x);
        if (x >= 1 || j.ancla) truco = null;
      }
      const k = 1 - Math.exp(-dt * (truco ? 22 : 11));
      for (const n of Object.keys(poseVista) as (keyof Pose)[]) poseVista[n] += (pose[n] - poseVista[n]) * k;
      const vh = Math.hypot(j.vel[0], j.vel[2]);
      const f = vh > 2 ? new THREE.Vector3(j.vel[0] / vh, 0, j.vel[2] / vh) : new THREE.Vector3(...frente(j.rumbo));
      const ka = 1 - Math.exp(-dt * (j.ancla ? 14 : 7));
      arribaVista.lerp(new THREE.Vector3(...arriba), ka).normalize();
      frenteVista.lerp(f, 1 - Math.exp(-dt * 8)).normalize();
      fig.poner({ pos: j.pos, arriba: arribaVista.toArray() as V3, frente: frenteVista.toArray() as V3, giro, pose: poseVista, ancla: j.ancla, hilo: tela, lado: j.lado }, 1);
      if (truco && TRUCOS[truco.k].eje !== "x") {
        const T = TRUCOS[truco.k];
        fig.raiz.quaternion.multiply(qTruco.setFromAxisAngle(ejes[T.eje], T.vueltas * 2 * Math.PI * suave(Math.min(1, truco.t / T.dur))));
      }
    },
    soplar(p: THREE.Vector3, v: THREE.Vector3) {
      if (reducido) return;
      const vel = v.length();
      (lineas.material as THREE.LineBasicMaterial).opacity = Math.max(0, Math.min(0.35, (vel - 24) / 40));
      if (vel < 1) return;
      const dir = v.clone().divideScalar(vel), arr = gViento.attributes.position as THREE.BufferAttribute;
      viento.forEach((w, i) => {
        const rel = w.clone().sub(p);
        if (rel.dot(dir) < -6 || rel.length() > 60) {
          // aparece por delante, alrededor del camino
          const lado = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).cross(dir).normalize();
          w.copy(p).addScaledVector(dir, 18 + Math.random() * 30).addScaledVector(lado, 2.5 + Math.random() * 7);
        }
        const cola = w.clone().addScaledVector(dir, -vel * 0.07);
        arr.setXYZ(2 * i, w.x, w.y, w.z);
        arr.setXYZ(2 * i + 1, cola.x, cola.y, cola.z);
      });
      arr.needsUpdate = true;
    },
  };
}
