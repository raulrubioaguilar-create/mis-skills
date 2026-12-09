// Prueba la web exportada (out/) en un iPhone 13 emulado: la ciudad 3D, sus paradas y las partes que se abren.
// Uso: npm run export && NODE_PATH=<donde esté playwright> node scripts/prueba-ciudad.mjs [carpeta para las capturas]
import { createRequire } from "node:module";
import { readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { tmpdir } from "node:os";

const { chromium, devices } = createRequire(import.meta.url)("playwright");
const OUT = new URL("../out/", import.meta.url).pathname;
const CAPTURAS = process.argv[2] ?? tmpdir();
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".glb": "model/gltf-binary", ".mp4": "video/mp4" };
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const PARADAS = ["Mis fotos", "Con y sin máscara", "Mis trajes", "Hasta mañana"];

let nCaptura = 0, fallos = 0;
const paso = async (nombre, fn) => {
  try {
    await fn();
    console.log("ok  ", nombre);
  } catch (e) {
    fallos++;
    console.log("FALLA", nombre, "→", e.message.split("\n")[0]);
  }
};
const exige = (cond, msj) => { if (!cond) throw new Error(msj); };

async function abrir({ args = GL, sinDatos = false } = {}) {
  const nav = await chromium.launch({ args });
  const pag = await (await nav.newContext({ ...devices["iPhone 13"] })).newPage();
  const errores = [];
  pag.on("pageerror", (e) => errores.push("pageerror: " + e.message));
  pag.on("console", (m) => { if (m.type() === "error") errores.push("consola: " + m.text()); });
  await pag.route("http://pp.local/**", (r) => {
    let ruta = decodeURIComponent(new URL(r.request().url()).pathname).replace(/^\//, "");
    if (sinDatos && ruta === "ciudad/datos.json") return r.abort();
    if (!ruta || ruta.endsWith("/")) ruta += "index.html";
    try {
      const f = join(OUT, ruta);
      if (statSync(f).isDirectory()) throw new Error();
      r.fulfill({ status: 200, contentType: TIPOS[extname(ruta)] ?? "application/octet-stream", body: readFileSync(f) });
    } catch { r.fulfill({ status: 404, body: "no" }); }
  });
  await pag.goto("http://pp.local/index.html?prueba");
  return { nav, pag, errores };
}
const foto = (pag) => pag.screenshot({ path: join(CAPTURAS, `prueba-ciudad-${++nCaptura}.png`) });
const estado = (pag) => pag.evaluate(() => window.__ciudad.estado());
const topCiudad = (pag) => pag.evaluate(() => document.getElementById("edificio").getBoundingClientRect().top);
const ciudadVisible = (pag) => pag.evaluate(() => document.getElementById("edificio").offsetParent !== null);
const tarjeta = (pag, titulo) => pag.locator(`[role=group][aria-label="Has llegado: ${titulo}"]`);
const llegar = async (pag, k) => {
  await pag.evaluate((k) => window.__ciudad.cerca(k), k);
  await pag.waitForFunction(() => window.__ciudad.estado().parado, null, { timeout: 90000 });
};
const abrirIndiceY = async (pag, titulo) => {
  await pag.getByRole("button", { name: "Índice" }).click();
  await pag.locator("dialog.indice").getByRole("button", { name: titulo }).click();
};

// ---------- con WebGL ----------
const { nav, pag, errores } = await abrir();
await paso("1. carga sin errores", async () => {
  await pag.waitForFunction(() => window.__ciudad, null, { timeout: 120000 });
  await pag.waitForTimeout(1500);
  exige(!errores.length, errores.join(" | "));
});

await paso("2. a medio ver, la ciudad se encaja sola", async () => {
  await pag.evaluate(() => {
    const top = document.getElementById("edificio").getBoundingClientRect().top + scrollY;
    scrollTo(0, top - innerHeight * 0.5);
  });
  await pag.waitForFunction(() => Math.abs(document.getElementById("edificio").getBoundingClientRect().top) <= 2, null, { timeout: 2000 });
  await foto(pag);
});

await paso("3. el dedo maneja", async () => {
  exige(!(await estado(pag)).parado, "ya estaba colgado en una parada");
  const cdp = await pag.context().newCDPSession(pag);
  const { width, height } = pag.viewportSize();
  const x = width / 2, y = height / 2;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + i * 10, y }] });
    await pag.waitForTimeout(30);
  }
  const e = await estado(pag);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  exige(e.tela === true, `tela = ${e.tela}`);
});

await paso("4. llega a «Mis fotos» y entra", async () => {
  await llegar(pag, 0);
  const t = tarjeta(pag, "Mis fotos");
  await t.waitFor({ state: "visible", timeout: 3000 });
  const texto = await t.innerText();
  exige(texto.toLowerCase().includes("times square"), "falta el lugar: " + texto); // en mayúsculas por CSS
  exige(await t.getByRole("button", { name: "Entrar" }).isVisible(), "sin «Entrar»");
  exige(await t.getByRole("button", { name: "Seguir" }).isVisible(), "sin «Seguir»");
  await foto(pag);
  await t.getByRole("button", { name: "Entrar" }).click();
  await pag.waitForSelector("#escritorio", { timeout: 5000 });
  exige(!(await ciudadVisible(pag)), "la ciudad sigue ocupando sitio");
  await pag.waitForTimeout(1000); // ya ha bajado a la parte
  const tapada = await pag.evaluate(() => [...document.querySelectorAll("#escritorio .escena-velo")].some((v) => Number(getComputedStyle(v).opacity) > 0.5));
  exige(!tapada, "la parte se abre tapada por un velo de color");
});

await paso("5. con la parte abierta, el espacio no maneja", async () => {
  await pag.keyboard.down("Space");
  await pag.waitForTimeout(150);
  const e = await estado(pag);
  await pag.keyboard.up("Space");
  exige(e.tela === false, "tela con la parte abierta");
});

await paso("6. «Volver a la ciudad» sigue hacia la siguiente", async () => {
  await pag.getByRole("button", { name: /Volver a la ciudad/ }).click();
  await pag.waitForFunction(() => document.getElementById("edificio").offsetParent !== null, null, { timeout: 5000 });
  await pag.waitForFunction(() => { const e = window.__ciudad.estado(); return e.objetivo === 1 && !e.parado; }, null, { timeout: 3000 });
});

await paso("7. el índice, con una parte abierta, lleva balanceándose", async () => {
  await abrirIndiceY(pag, "Mis fotos");
  await llegar(pag, 0);
  await tarjeta(pag, "Mis fotos").getByRole("button", { name: "Entrar" }).click();
  await pag.waitForSelector("#escritorio", { timeout: 5000 });
  await abrirIndiceY(pag, "Mis trajes");
  await pag.waitForSelector("#escritorio", { state: "detached", timeout: 5000 });
  exige(!(await pag.$("#mochila")), "ha saltado a «Mis trajes» sin balancearse");
  exige(await ciudadVisible(pag), "la ciudad no ha vuelto");
  const e = await estado(pag);
  exige(e.objetivo === 2, `objetivo ${e.objetivo}`);
  await llegar(pag, 2);
  await tarjeta(pag, "Mis trajes").waitFor({ state: "visible", timeout: 3000 });
  await foto(pag);
});

await paso("8. «Atrás» dentro de una parte vuelve a la ciudad en esa parada", async () => {
  await tarjeta(pag, "Mis trajes").getByRole("button", { name: "Entrar" }).click();
  await pag.waitForSelector("#mochila", { timeout: 5000 });
  await pag.waitForFunction(() => /Mis trajes/.test(document.querySelector(".chrome-cap")?.textContent ?? ""), null, { timeout: 5000 });
  await pag.getByRole("button", { name: /Atrás|anterior/ }).click();
  await pag.waitForSelector("#mochila", { state: "detached", timeout: 5000 });
  exige(await ciudadVisible(pag), "la ciudad no ha vuelto");
  const e = await estado(pag);
  exige(e.parado && e.objetivo === 2, JSON.stringify(e));
  await tarjeta(pag, "Mis trajes").waitFor({ state: "visible", timeout: 3000 });
});

await paso("9. al girar el móvil, el lienzo se ajusta", async () => {
  await pag.setViewportSize({ width: 844, height: 390 });
  await pag.evaluate(() => document.getElementById("edificio").scrollIntoView());
  await pag.waitForFunction(() => {
    const r = document.querySelector("#edificio canvas").getBoundingClientRect();
    return Math.round(r.width) === 844 && Math.round(r.height) === 390;
  }, null, { timeout: 1000 });
  await pag.waitForTimeout(400);
  await foto(pag);
  await pag.setViewportSize({ width: 390, height: 664 });
});

await paso("10. sin rastro de la tienda ni de «juego»; el índice tiene 6", async () => {
  const texto = await pag.evaluate(() => (document.body.innerText + " " + [...document.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).join(" ")).toLowerCase());
  for (const palabra of ["tienda", "juego"]) exige(!texto.includes(palabra), `aparece «${palabra}»`);
  const n = await pag.locator("dialog.indice li").count();
  exige(n === 6, `el índice tiene ${n}`);
});
if (errores.length) { fallos++; console.log("FALLA errores durante la prueba →", errores.slice(0, 5).join(" | ")); }
await nav.close();

// ---------- sin 3D ----------
for (const [nombre, opciones] of [["sin WebGL", { args: [...GL, "--disable-3d-apis"] }], ["sin datos del mapa", { sinDatos: true }]]) {
  await paso(`11. ${nombre}: póster y cuatro botones`, async () => {
    const { nav, pag, errores } = await abrir(opciones);
    try {
      await pag.waitForLoadState("load");
      await pag.waitForFunction(() => document.documentElement.dataset.intro === "fin", null, { timeout: 5000 }); // el telón rojo de entrada
      await pag.evaluate(() => document.getElementById("edificio").scrollIntoView());
      await pag.waitForSelector(".ciudad3d.sin-3d", { timeout: 10000 });
      exige(await pag.locator(".ciudad3d-poster").isVisible(), "no se ve el póster");
      for (const t of PARADAS) exige(await pag.locator(".ciudad3d-paradas").getByRole("button", { name: t }).isVisible(), `falta «${t}»`);
      await foto(pag);
      await pag.locator(".ciudad3d-paradas").getByRole("button", { name: "Mis trajes" }).click();
      await pag.waitForSelector("#mochila", { timeout: 5000 });
      const graves = errores.filter((e) => e.startsWith("pageerror"));
      exige(!graves.length, graves.join(" | "));
    } finally {
      await nav.close();
    }
  });
}

console.log(fallos ? `${fallos} fallos` : "todo bien");
process.exit(fallos ? 1 : 0);
