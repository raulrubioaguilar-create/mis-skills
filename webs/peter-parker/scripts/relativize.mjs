// La página privada de Claude sirve los archivos bajo una ruta propia:
// las rutas absolutas "/_next/..." de Next fallarían, así que las hacemos relativas.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const out = new URL("../out/", import.meta.url).pathname;
async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(html|js|css|txt)$/.test(e.name)) yield p;
  }
}
let n = 0;
for await (const f of walk(out)) {
  const s = await readFile(f, "utf8");
  // HTML/TXT en la raíz: "./_next/"; JS: ruta pública de webpack relativa al documento.
  const r = s.replaceAll('"/_next/', '"./_next/').replaceAll("'/_next/", "'./_next/");
  if (r !== s) { await writeFile(f, r); n++; }
}
console.log(`relativize: ${n} archivos`);
