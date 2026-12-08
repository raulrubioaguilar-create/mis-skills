// La página privada de Claude sirve los archivos bajo una ruta propia:
// las rutas absolutas "/_next/..." de Next fallarían, así que las hacemos relativas.
import { readdir, readFile, rename, writeFile } from "node:fs/promises";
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
  // y la carpeta pasa a llamarse "n": el servidor reserva los nombres que empiezan por "_"
  let r = s.replaceAll('"/_next/', '"./n/').replaceAll("'/_next/", "'./n/");
  // la página de Claude pide la etiqueta claude:search justo detrás del <title>
  const meta = r.match(/<meta name="claude:search"[^>]*>/)?.[0];
  if (f.endsWith(".html") && meta) r = r.replace(meta, "").replace("</title>", "</title>" + meta);
  if (r !== s) { await writeFile(f, r); n++; }
}
await rename(join(out, "_next"), join(out, "n"));
console.log(`relativize: ${n} archivos`);
