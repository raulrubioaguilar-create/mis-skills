// Prepara el cuerpo del muñeco (public/modelos/cuerpo.glb) a partir del X Bot de Mixamo que trae three.js
// en sus ejemplos (ver CREDITOS.md): sin animaciones ni coordenadas de textura (el traje se pinta en el
// shader de components/muneco.ts) y comprimido con meshopt (2,9 MB → 0,8 MB).
// Uso, una vez: npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
//               node scripts/cuerpo.mjs [Xbot.glb]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const URL_XBOT = "https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/Xbot.glb";
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = process.argv[2] ? await io.read(process.argv[2]) : await io.readBinary(new Uint8Array(await (await fetch(URL_XBOT)).arrayBuffer()));
const root = doc.getRoot();
for (const a of root.listAnimations()) a.dispose();
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) p.setAttribute("TEXCOORD_0", null);
await doc.transform(prune({ keepLeaves: true }), dedup(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(new URL("../public/modelos/cuerpo.glb", import.meta.url).pathname, doc);
console.log("public/modelos/cuerpo.glb listo");
