// La cámara: detrás de Spider-Man, sin meterse en los edificios. En una parada se va a la otra acera y le mira colgado.
import * as THREE from "three";
import { derecha, frente, type Ciudad, type Jugador } from "@/lib/ciudad";
import { largo } from "@/lib/pelicula";

export function ponerCamara(cam: THREE.PerspectiveCamera, c: Ciudad, j: Jugador, reducido: boolean) {
  const camPos = new THREE.Vector3(j.pos[0], j.pos[1] + 2, j.pos[2] - 6);
  const mira = new THREE.Vector3(...j.pos);
  const desvio = new THREE.Vector3(0, 2, -6), adelante = new THREE.Vector3(0, 1, 7);
  let camY = j.pos[1] + 2;
  return function seguir(j: Jugador, dt: number, giro: number) {
    // detrás, pegada a él en horizontal; en vertical va un poco tarde para que se note cada caída
    const f = new THREE.Vector3(...frente(j.rumbo));
    const vh = new THREE.Vector3(j.vel[0], 0, j.vel[2]);
    const dir = vh.lengthSq() > 4 ? vh.normalize().lerp(f, 0.4).normalize() : f;
    const p = new THREE.Vector3(...j.pos);
    const lado = new THREE.Vector3(...derecha(j.rumbo)).multiplyScalar(-j.lado);
    const quiere = j.parado
      ? lado.clone().multiplyScalar(24).addScaledVector(dir, 5).add(new THREE.Vector3(0, -8, 0)) // desde la otra acera, mirándole colgado
      : new THREE.Vector3().addScaledVector(dir, -6.5).add(new THREE.Vector3(0, 2.2, 0));
    desvio.lerp(quiere, 1 - Math.exp(-dt * (j.parado ? 1.5 : 3.5)));
    camY += (p.y + desvio.y - camY) * (1 - Math.exp(-dt * 3.2));
    camPos.set(p.x + desvio.x, camY, p.z + desvio.z);
    // que no se meta dentro de un edificio: se acerca a él hasta salir
    for (let n = 0; n < 6 && c.alturaEn(camPos.x, camPos.z, camPos.y) > camPos.y; n++) camPos.lerp(p, 0.3);
    if (camPos.y < 1.5) camPos.y = 1.5;
    adelante.lerp(j.parado ? new THREE.Vector3(0, -6, 0) : new THREE.Vector3().addScaledVector(dir, 7).add(new THREE.Vector3(0, 1, 0)), 1 - Math.exp(-dt * 5));
    mira.copy(p).add(adelante);
    cam.position.copy(camPos);
    cam.lookAt(mira);
    // abre el ángulo con la velocidad y se inclina hacia el giro (no con «reducir movimiento»)
    const fov = j.parado ? 58 : reducido ? 64 : 64 + Math.max(0, largo(j.vel) - 15) * 0.45;
    cam.fov += (fov - cam.fov) * (1 - Math.exp(-dt * 3));
    if (!reducido) cam.rotation.z -= giro * 0.08;
    cam.updateProjectionMatrix();
  };
}
