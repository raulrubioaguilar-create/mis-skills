// La ruta: una cinta de flechas rojas en el suelo que marca el camino entero, y la baliza en la próxima parada.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { V3 } from "@/lib/pelicula";

export function ponerRuta(escena: THREE.Scene, ruta: V3[]) {
  const puntos = ruta.map(([x, , z]) => new THREE.Vector3(x, 0, z));
  const lienzo = document.createElement("canvas");
  lienzo.width = 64; lienzo.height = 128;
  const g = lienzo.getContext("2d")!;
  g.fillStyle = "#fff"; g.beginPath(); g.moveTo(32, 10); g.lineTo(60, 52); g.lineTo(44, 52); g.lineTo(44, 64); g.lineTo(20, 64); g.lineTo(20, 52); g.lineTo(4, 52); g.closePath(); g.fill();
  const flechas = new THREE.CanvasTexture(lienzo);
  flechas.wrapT = THREE.RepeatWrapping;
  const cintas: THREE.BufferGeometry[] = [];
  for (let k = 0; k < puntos.length - 1; k++) {
    const a = puntos[k], b = puntos[k + 1], L = a.distanceTo(b);
    const p = new THREE.PlaneGeometry(5, L).rotateX(-Math.PI / 2);
    const uvs = p.attributes.uv as THREE.BufferAttribute;
    for (let n = 0; n < uvs.count; n++) uvs.setY(n, uvs.getY(n) * (L / 9));
    p.rotateY(Math.atan2(-(b.x - a.x), -(b.z - a.z)));
    cintas.push(p.translate((a.x + b.x) / 2, 0.3, (a.z + b.z) / 2));
  }
  escena.add(new THREE.Mesh(mergeGeometries(cintas), new THREE.MeshBasicMaterial({ map: flechas, color: 0xff3b30, transparent: true, opacity: 0.85, depthWrite: false, fog: false })));
  const baliza = new THREE.Mesh(
    new THREE.CylinderGeometry(4, 4, 400, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
  );
  baliza.visible = false;
  escena.add(baliza);
  return {
    /** Las flechas corren por la cinta. */
    animar: (t: number) => { flechas.offset.y = -t * 1.2; },
    /** La baliza en la próxima parada; `null` la esconde. */
    moverBaliza: (p: V3 | null) => {
      baliza.visible = !!p;
      if (p) baliza.position.set(p[0], 200, p[2]);
    },
  };
}
