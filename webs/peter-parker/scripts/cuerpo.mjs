// Prepara el cuerpo del muñeco (components/cuerpo-datos.ts) a partir del X Bot de Mixamo que trae three.js
// en sus ejemplos (ver CREDITOS.md): sin animaciones ni coordenadas de textura (el traje se pinta en el
// shader de components/muneco.ts) y cuantizado. Va dentro del código (un .glb en base64) y sin meshopt:
// la app de Claude en el iPhone no dejaba cargarlo como archivo aparte descomprimido con WebAssembly.
// Uso, una vez: npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
//               node scripts/cuerpo.mjs [Xbot.glb | un glTF ya preparado, aunque venga con meshopt]
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, quantize } from "@gltf-transform/functions";
import { MeshoptDecoder } from "meshoptimizer";
import { writeFileSync } from "node:fs";

const URL_XBOT = "https://raw.githubusercontent.com/mrdoob/three.js/r170/examples/models/gltf/Xbot.glb";
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const doc = process.argv[2] ? await io.read(process.argv[2]) : await io.readBinary(new Uint8Array(await (await fetch(URL_XBOT)).arrayBuffer()));
const root = doc.getRoot();
for (const a of root.listAnimations()) a.dispose();
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) p.setAttribute("TEXCOORD_0", null);
for (const e of root.listExtensionsUsed()) if (e.extensionName === "EXT_meshopt_compression") e.dispose();
await doc.transform(prune({ keepLeaves: true }), dedup(), quantize());
const glb = await io.writeBinary(doc);
writeFileSync(
  new URL("../components/cuerpo-datos.ts", import.meta.url),
  `// Generado por scripts/cuerpo.mjs: el cuerpo del muñeco (.glb en base64). No editar a mano.\nexport default "${Buffer.from(glb).toString("base64")}";\n`,
);
console.log(`components/cuerpo-datos.ts listo (${(glb.byteLength / 1e6).toFixed(2)} MB de modelo)`);
