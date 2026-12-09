// Saca el póster de la ciudad 3D (lo que se ve si no hay WebGL) desde el prototipo, a media altura sobre la 7ª Avenida.
// Uso: NODE_PATH=<donde esté playwright> node scripts/poster-ciudad.mjs <carpeta web/ del prototipo>
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join, extname } from "node:path";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";

const { chromium } = createRequire(import.meta.url)("playwright");
const RAIZ = process.argv[2];
if (!RAIZ) throw new Error("falta la carpeta del prototipo");
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".webp": "image/webp" };
const PNG = join(tmpdir(), "poster-ciudad.png");

const navegador = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pag = await navegador.newPage({ viewport: { width: 1600, height: 1000 } });
await pag.route("http://calle.local/**", (r) => {
  const ruta = new URL(r.request().url()).pathname.replace(/^\//, "") || "index.html";
  try { r.fulfill({ status: 200, contentType: TIPOS[extname(ruta)] ?? "application/octet-stream", body: readFileSync(join(RAIZ, ruta)) }); }
  catch { r.fulfill({ status: 404, body: "no" }); }
});
await pag.goto("http://calle.local/index.html");
await pag.waitForFunction(() => document.body.classList.contains("listo"), null, { timeout: 120000 });
await pag.addStyleTag({ content: "#estado, #dist, #ayuda, #credito, .hud { display: none !important; }" });
await pag.evaluate(() => window.__calle.foto([-118, 26, -330, -116, 18, -200]));
await pag.waitForTimeout(2000);
await pag.screenshot({ path: PNG });
await navegador.close();

execFileSync("python3", ["-I", "-c", `from PIL import Image; Image.open("${PNG}").convert("RGB").save("public/ciudad/poster.webp", "WEBP", quality=80)`]);
console.log("public/ciudad/poster.webp");
