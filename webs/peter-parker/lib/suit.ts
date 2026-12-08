import { smooth } from "./timeline.ts";

/** Posición de la cara en la foto, en coordenadas 0–1 de la imagen. Se ajusta a mano por foto. */
export type Cara = {
  cx: number; cy: number;
  ojoI: { x: number; y: number }; ojoD: { x: number; y: number };
  pecho: { x: number; y: number };
  /** el cráneo sin el pelo, como lo apretaría una máscara: centro, rx en fracción del ancho y ry del alto */
  cabeza: { x: number; y: number; rx: number; ry: number };
};

/** Un campo de números a resolución reducida: cada celda resume f×f píxeles. */
export type Campo = { d: Float32Array; w: number; h: number; f: number };

/** Promedia la foto en celdas f×f: [alfa, piel, luz·piel, oscuro, luz·oscuro]. */
export function celdas(px: Uint8ClampedArray, w: number, h: number, f: number): Campo[] {
  const cw = Math.ceil(w / f);
  const ch = Math.ceil(h / f);
  const s = Array.from({ length: 5 }, () => new Float32Array(cw * ch));
  const n = new Float32Array(cw * ch);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const k = ((y / f) | 0) * cw + ((x / f) | 0);
      const r = px[p] / 255, g = px[p + 1] / 255, b = px[p + 2] / 255, a = px[p + 3] / 255;
      const l = 0.3 * r + 0.59 * g + 0.11 * b;
      const piel = r > 0.3 && r > g && g > b * 0.85 && r - b > 0.08 ? a : 0;
      // dientes y blanco de los ojos no cuentan como nada: bajo la tela no se verían
      const oscuro = piel ? 0 : l < 0.45 ? a : 0;
      s[0][k] += a; s[1][k] += piel; s[2][k] += l * piel; s[3][k] += oscuro; s[4][k] += l * oscuro;
      n[k]++;
    }
  }
  return s.map((d) => {
    for (let k = 0; k < d.length; k++) d[k] /= n[k];
    return { d, w: cw, h: ch, f };
  });
}

/** Tres pasadas de caja separables (casi un gaussiano) de radio r celdas; el borde repite su valor. */
export function desenfocar(c: Campo, radio: number): Campo {
  const r = Math.max(1, Math.round(radio));
  let a = Float32Array.from(c.d);
  let b = new Float32Array(a.length);
  const pasada = (largo: number, paso: number, lineas: number, salto: number) => {
    for (let l = 0; l < lineas; l++) {
      const o = l * salto;
      let s = 0;
      for (let i = -r; i <= r; i++) s += a[o + Math.min(largo - 1, Math.max(0, i)) * paso];
      for (let i = 0; i < largo; i++) {
        b[o + i * paso] = s / (2 * r + 1);
        s += a[o + Math.min(largo - 1, i + r + 1) * paso] - a[o + Math.max(0, i - r) * paso];
      }
    }
    [a, b] = [b, a];
  };
  for (let k = 0; k < 3; k++) {
    pasada(c.w, 1, c.h, c.w);
    pasada(c.h, c.w, c.w, 1);
  }
  return { ...c, d: a };
}

/** Valor bilineal del campo en un píxel de la imagen completa. */
export function muestra(c: Campo, x: number, y: number): number {
  const fx = Math.min(c.w - 1.001, Math.max(0, x / c.f - 0.5));
  const fy = Math.min(c.h - 1.001, Math.max(0, y / c.f - 0.5));
  const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, k = y0 * c.w + x0, d = c.d;
  return (d[k] * (1 - tx) + d[k + 1] * tx) * (1 - ty) + (d[k + c.w] * (1 - tx) + d[k + c.w + 1] * tx) * ty;
}

const BRILLO = [200, 215, 255];
const NEGRO = [22, 14, 18];
const ruido = (x: number, y: number) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) % 1024 / 1024;
/** distancia en píxeles a la línea entera más cercana de una coordenada v que cambia fw por píxel */
const enPx = (v: number, fw: number) => Math.abs(v - Math.round(v)) / Math.max(1e-4, fw);
/** perfil de una costura a distancia d: la cinta (lomo) y el surco que deja a cada lado */
const cinta = (d: number, w: number) => 1 - smooth((d - w) / 1.2);
const surco = (d: number, w: number) => Math.exp(-(((d - w * 2.4) / (w * 0.9)) ** 2));

/**
 * Pinta la otra identidad sobre el retrato como tela de verdad: una máscara roja ceñida al cráneo y a la
 * mandíbula (el pelo que no cabe desaparece), con la luz de la foto y el relieve de nariz y pómulos,
 * ojos grandes de malla blanca, y un traje rojo con costados azules y un símbolo de plata en el pecho.
 */
export function buildSuit(img: HTMLImageElement, cara: Cara, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const foto = ctx.getImageData(0, 0, w, h).data;

  const sep = (cara.ojoD.x - cara.ojoI.x) * w;
  const g = w / 900;
  const hx = cara.cabeza.x * w, hy = cara.cabeza.y * h;
  const rx = cara.cabeza.rx * w, ry = cara.cabeza.ry * h;

  // 1. relieve sin color: la piel se compara con la piel y lo oscuro (pelo, ropa) con lo oscuro,
  //    así la tela hereda nariz, pómulos y pliegues pero no cejas, boca ni el borde del pelo
  const f = Math.max(2, Math.round(sep / 40));
  const base = celdas(foto, w, h, f);
  const [p1, lp1, o1, lo1] = base.slice(1).map((m) => desenfocar(m, (sep * 0.1) / f));
  const [p2, lp2, o2, lo2] = base.slice(1).map((m) => desenfocar(m, (sep * 0.45) / f));
  const borde = desenfocar(base[0], (sep * 0.22) / f);
  const piel = desenfocar(base[1], (sep * 0.06) / f);
  const my0 = ((cara.ojoI.y + cara.ojoD.y) / 2) * h;
  const tope = my0 + sep * 1.4; // bajo la boca ya no hay pelo: de ahí abajo manda el recorte de la foto
  const y0 = my0 + sep * 1.1; // donde empieza el cuello
  const R1 = Math.asin(0.92) / 0.92, D1 = 1 / Math.sqrt(1 - 0.92 * 0.92); // radio y pendiente del envolvente en el borde
  const media = (l: Campo, n: Campo, x: number, y: number) => muestra(l, x, y) / Math.max(1e-3, muestra(n, x, y));

  // 2. de dónde viene la luz: la mejilla más iluminada, y siempre algo desde arriba
  const ey = ((cara.ojoI.y + cara.ojoD.y) / 2) * h + sep * 0.5;
  const li = media(lp2, p2, cara.cx * w - sep * 0.6, ey);
  const ld = media(lp2, p2, cara.cx * w + sep * 0.6, ey);
  const lx = Math.max(-0.5, Math.min(0.5, ((ld - li) / (ld + li + 1e-3)) * 4));
  const ly = -0.45;
  const lz = Math.sqrt(1 - lx * lx - ly * ly);
  const hn = Math.hypot(lx, ly, lz + 1);

  // 3. color de la tela: rojo y costados azules desde las axilas
  ctx.fillStyle = "#b8161f";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(cara.pecho.x * w, cara.pecho.y * h);
  for (const k of [-1, 1]) {
    const P = (x: number, y: number) => [k * x * sep, y * sep] as const;
    ctx.beginPath();
    // costado azul: nace en punta en la axila y se abre hacia la cintura, entre el pecho y el brazo
    ctx.moveTo(...P(1.95, -0.25));
    ctx.bezierCurveTo(...P(1.55, 1.2), ...P(1.1, 3.2), ...P(0.95, 6));
    ctx.lineTo(...P(2.4, 6));
    ctx.bezierCurveTo(...P(2.4, 3), ...P(2.25, 0.8), ...P(1.95, -0.25));
    ctx.closePath();
    ctx.fillStyle = "#213c84";
    ctx.fill();
    ctx.lineWidth = sep * 0.035; // ribete oscuro entre los dos colores
    ctx.strokeStyle = "rgba(12,10,24,.75)";
    ctx.stroke();
  }
  ctx.restore();
  const lienzo = ctx.getImageData(0, 0, w, h);
  const o = lienzo.data;

  // 4. píxel a píxel: silueta, luz, relieve, costuras y tejido
  const paso = sep * 0.42;
  // la cara empuja la tela desde dentro: nariz, cejas, cuencas, pómulos, boca y barbilla
  // [x, y, ancho, alto, altura], en distancias entre ojos desde el punto medio de los ojos
  const mx = ((cara.ojoI.x + cara.ojoD.x) / 2) * w, my = ((cara.ojoI.y + cara.ojoD.y) / 2) * h;
  const bultos = [
    [0, 0.3, 0.1, 0.2, 0.2], [0, 0.56, 0.14, 0.1, 0.14], [0, -0.24, 0.75, 0.1, 0.08],
    [-0.45, 0.45, 0.22, 0.18, 0.07], [0.45, 0.45, 0.22, 0.18, 0.07],
    [-0.5, 0.02, 0.25, 0.14, -0.06], [0.5, 0.02, 0.25, 0.14, -0.06],
    [0, 1.03, 0.32, 0.1, 0.05], [0, 1.3, 0.3, 0.18, 0.08],
  ].map(([bx, by, sx, sy, al]) => ({ x: mx + bx * sep, y: my + by * sep, sx: sx * sep, sy: sy * sep, al: al * sep }));
  const ancho = 0.9 * g;
  const antA = new Float32Array(w), antB = new Float32Array(w), antU = new Float32Array(w);
  for (let y = 0; y < h; y++) {
    let izA = 0, izB = 0, izU = 0;
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const dx = (x - hx) / rx, dy = (y - hy) / ry, q = dx * dx + dy * dy;
      const cab = 1 - smooth((q - 1) / 0.5); // 1 en la cabeza, 0 en el cuerpo

      // coordenadas sobre la tela: en la cabeza, longitud y latitud, para que las costuras la rodeen
      // en la cabeza la tela se comprime hacia el borde, como al rodear una esfera; fuera, el radio sigue
      // creciendo sin plegarse y vuelve poco a poco al paso normal del cuerpo
      const rho = Math.sqrt(q);
      const R = rho <= 1 ? Math.asin(0.92 * rho) / 0.92 : R1 + (rho - 1) + (D1 - 1) * 0.3 * (1 - Math.exp(-(rho - 1) / 0.3));
      const estira = rho > 1e-3 ? R / rho : 1;
      const U = (x - hx) * estira, V = (y - hy) * estira;
      // la retícula usa las coordenadas que envuelven la cabeza: los rombos se curvan con el cráneo
      const a = (U + V) / paso, b = (U - V) / paso, u = U / paso;
      const fa = Math.abs(a - (x ? izA : a)) + Math.abs(a - (y ? antA[x] : a));
      const fb = Math.abs(b - (x ? izB : b)) + Math.abs(b - (y ? antB[x] : b));
      const fu = Math.abs(u - (x ? izU : u)) + Math.abs(u - (y ? antU[x] : u));
      antA[x] = izA = a;
      antB[x] = izB = b;
      antU[x] = izU = u;

      // la máscara ciñe el cráneo y, por debajo de los ojos, la cara, las orejas y el cuello de la foto;
      // el pelo que sobresale queda fuera (transparente). Bajo la barbilla manda el recorte del cuerpo
      const bA = muestra(borde, x, y);
      const craneo = 1 - smooth(((Math.sqrt(q) - 1) * Math.min(rx, ry)) / 1.2 + 0.5);
      // la cara de la foto por debajo de los ojos, sin orejas (una la tapa el pelo y quedaría a medias)
      const lado = sep * (1.02 - 0.17 * Math.min(1, Math.max(0, (y - my) / (tope - my)))); // se estrecha hacia el cuello
      const dentro = 1 - smooth((Math.abs(x - hx) - lado) / 2);
      const rostro = y > my - sep * 0.2 ? smooth((muestra(piel, x, y) - 0.33) / 0.08) * dentro : 0;
      // el cuello entero bajo la mandíbula, aunque esté en sombra, y se abre hacia los hombros sin escalones
      const ancho0 = sep * (0.6 + 0.25 * Math.min(1, Math.max(0, (y - y0) / (tope - y0)))) + Math.max(0, y - tope) * 1.6;
      const cuello = y > y0 ? (1 - smooth((Math.abs(x - hx) - ancho0) / 2)) * foto[p + 3] / 255 : 0;
      const alfa = Math.max(y < tope ? Math.max(craneo, rostro) : 0, cuello);
      if (alfa < 0.004) {
        o[p + 3] = 0;
        continue;
      }

      // luz: esfera en la cabeza, plano que se oscurece hacia los bordes en el cuerpo
      const s = q > 0.97 ? Math.sqrt(0.97 / q) : 1;
      let nx = dx * s, ny = dy * s, nz = Math.sqrt(1 - Math.min(q, 0.97));
      if (cab > 0) {
        let gx = 0, gy = 0;
        for (const t of bultos) {
          const ex = (x - t.x) / t.sx, ev = (y - t.y) / t.sy, e = ex * ex + ev * ev;
          if (e > 9) continue;
          const G = t.al * Math.exp(-e / 2);
          gx -= (G * ex) / t.sx;
          gy -= (G * ev) / t.sy;
        }
        nx -= nz * gx * cab;
        ny -= nz * gy * cab;
        const nl = Math.hypot(nx, ny, nz);
        nx /= nl; ny /= nl; nz /= nl;
      }
      const ndl = Math.max(0, nx * lx + ny * ly + nz * lz);
      let luz = cab * (0.3 + 0.7 * ndl) + (1 - cab) * (0.5 + 0.36 * smooth((bA - 0.5) / 0.45));

      const sp = muestra(p1, x, y), so = muestra(o1, x, y);
      const mp = media(lp2, p2, x, y), mo = media(lo2, o2, x, y);
      const rp = sp > 0.02 ? (muestra(lp1, x, y) / sp - mp) / (mp + 0.15) : 0;
      const ro = so > 0.02 ? (muestra(lo1, x, y) / so - mo) / (mo + 0.15) : 0;
      const rel = (sp * rp + so * ro * (0.08 + 1.1 * (1 - cab))) / Math.max(1e-3, sp + so); // sin rizos bajo la tela
      luz *= 1 + Math.max(-0.7, Math.min(0.7, rel));

      // costuras: una central de la coronilla al pecho y una retícula de rombos por todo el traje
      const dl = Math.min(enPx(a, fa), enPx(b, fb));
      const dc = Math.abs(u) / Math.max(1e-4, fu);
      const lomo = Math.max(cinta(dl, ancho * 0.75), cinta(dc, ancho));
      const hondo = Math.max(surco(dl, ancho * 0.75), surco(dc, ancho));
      // cordón fino y oscuro en relieve sobre el rojo; el azul queda acolchado del mismo tono
      const sobreRojo = smooth((o[p] - o[p + 2] - 40) / 60);
      const negro = 0.8 * Math.max(cinta(dl, ancho * 0.75), cinta(dc, ancho * 0.75)) * sobreRojo;
      const relleno = 0.9 + 0.12 * Math.min(1, dl / (paso * 0.2)); // cada rombo se abomba
      luz *= (1 + 0.2 * lomo) * (1 - 0.32 * hondo) * (cab + (1 - cab) * relleno);

      // licra mate: color por luz, un brillo ancho y suave, algo de contraluz y el punto del tejido
      const tejido = 1 + 0.09 * Math.sin((x * 0.8 + y * 1.6) / g) * Math.sin((x * 1.6 - y * 0.8) / g) + 0.06 * (ruido(x, y) - 0.5);
      const k = (0.12 + luz) * tejido;
      const ndh = Math.max(0, (nx * lx + ny * ly + nz * (lz + 1)) / hn);
      const brillo = cab * (0.16 * ndh ** 8 + 0.08 * (1 - nz) ** 3) + 0.12 * smooth((luz - 0.9) / 0.4);
      for (let j = 0; j < 3; j++) {
        o[p + j] = (o[p + j] + (NEGRO[j] - o[p + j]) * negro) * k + brillo * BRILLO[j];
      }
      o[p + 3] = alfa * 255;
    }
  }
  ctx.putImageData(lienzo, 0, 0);

  // 5. ojos grandes de malla blanca, anchos hasta las sienes, con un filo oscuro fino
  const giro = Math.atan2((cara.ojoD.y - cara.ojoI.y) * h, sep);
  const forma = (k: number) => {
    const P = (x: number, y: number) => [k * x * sep * 1.05, y * sep * 1.05] as const;
    ctx.beginPath();
    ctx.moveTo(...P(0.12, 0.13)); // la punta de dentro baja hacia la nariz
    ctx.bezierCurveTo(...P(0.08, -0.3), ...P(0.6, -0.54), ...P(1.04, -0.25));
    ctx.bezierCurveTo(...P(1.0, 0.1), ...P(0.52, 0.33), ...P(0.12, 0.13));
    ctx.closePath();
  };
  const punto = document.createElement("canvas");
  punto.width = punto.height = 3;
  const pc = punto.getContext("2d")!;
  pc.fillStyle = "rgba(30,36,48,.2)";
  pc.fillRect(0, 0, 1, 1);
  const malla = ctx.createPattern(punto, "repeat")!;
  ctx.save();
  ctx.globalCompositeOperation = "source-atop"; // los ojos no se salen del borde de la cabeza
  ctx.translate(mx, my);
  ctx.rotate(giro);
  for (const k of [-1, 1]) {
    // hundido en la tela: sombra corta alrededor
    ctx.save();
    ctx.shadowColor = "rgba(40,0,0,.6)";
    ctx.shadowBlur = sep * 0.05;
    ctx.shadowOffsetY = sep * 0.02;
    forma(k);
    ctx.fillStyle = "#dde1e6";
    ctx.fill();
    ctx.restore();

    ctx.save();
    forma(k);
    ctx.clip();
    const arriba = ctx.createLinearGradient(0, -sep * 0.48, 0, sep * 0.3);
    arriba.addColorStop(0, "#fbfcfd");
    arriba.addColorStop(0.55, "#e4e8ed");
    arriba.addColorStop(1, "#aeb5bf");
    ctx.fillStyle = arriba;
    ctx.fillRect(-sep * 1.2, -sep, sep * 2.4, sep * 2);
    // el lado que no da la luz y las puntas que se curvan con la cabeza, más apagados
    const lado = ctx.createLinearGradient(-sep, 0, sep, 0);
    lado.addColorStop(0, `rgba(50,60,80,${Math.max(0, lx) * 0.5})`);
    lado.addColorStop(0.5, "rgba(50,60,80,0)");
    lado.addColorStop(1, `rgba(50,60,80,${Math.max(0, -lx) * 0.5})`);
    ctx.fillStyle = lado;
    ctx.fillRect(-sep * 1.2, -sep, sep * 2.4, sep * 2);
    const curva = ctx.createRadialGradient(0, -sep * 0.05, sep * 0.35, 0, -sep * 0.05, sep);
    curva.addColorStop(0, "rgba(60,70,90,0)");
    curva.addColorStop(1, "rgba(60,70,90,.3)");
    ctx.fillStyle = curva;
    ctx.fillRect(-sep * 1.2, -sep, sep * 2.4, sep * 2);
    const rebote = ctx.createLinearGradient(0, 0, 0, sep * 0.3); // el rojo de la tela se refleja abajo
    rebote.addColorStop(0, "rgba(200,30,40,0)");
    rebote.addColorStop(1, "rgba(200,30,40,.18)");
    ctx.fillStyle = rebote;
    ctx.fillRect(-sep * 1.2, -sep, sep * 2.4, sep * 2);
    ctx.fillStyle = malla;
    ctx.fillRect(-sep * 1.2, -sep, sep * 2.4, sep * 2);
    // la tela hace sombra por dentro del borde, más bajo el arco de arriba
    ctx.shadowColor = "rgba(20,0,0,.55)";
    ctx.shadowBlur = sep * 0.05;
    ctx.shadowOffsetY = sep * 0.025;
    ctx.lineWidth = sep * 0.04;
    ctx.strokeStyle = "rgba(20,0,0,.5)";
    forma(k);
    ctx.stroke();
    ctx.shadowColor = "transparent";
    // reflejo blando arriba, hacia la sien
    const reflejo = ctx.createRadialGradient(k * sep * 0.6, -sep * 0.28, 0, k * sep * 0.6, -sep * 0.28, sep * 0.36);
    reflejo.addColorStop(0, "rgba(255,255,255,.7)");
    reflejo.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = reflejo;
    ctx.fillRect(-sep * 1.2, -sep, sep * 2.4, sep * 2);
    ctx.restore();

    forma(k);
    ctx.lineWidth = sep * 0.038;
    ctx.strokeStyle = "#1c0a0c";
    ctx.stroke();
    // la tela monta sobre el filo: un labio con luz por encima, solo por fuera del ojo
    ctx.save();
    ctx.beginPath();
    ctx.rect(-sep * 1.5, -sep * 1.5, sep * 3, sep * 3);
    forma(k);
    ctx.clip("evenodd");
    ctx.translate(0, -sep * 0.03);
    forma(k);
    ctx.lineWidth = sep * 0.025;
    ctx.strokeStyle = "rgba(255,140,130,.35)";
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 6. el símbolo: un diafragma de cámara con destellos largos, en plata con relieve, cosido encima
  const tam = Math.ceil(sep * 3.4);
  const capa = (color: (e: CanvasRenderingContext2D) => string | CanvasGradient) => {
    const lam = document.createElement("canvas");
    lam.width = lam.height = tam;
    const e = lam.getContext("2d")!;
    e.translate(tam / 2, tam / 2);
    e.scale(sep * 1.3, sep * 1.3);
    e.fillStyle = e.strokeStyle = "#fff";
    // destellos de contraluz: cuatro en diagonal y dos en vertical, rombos muy estirados
    for (const [ang, largo] of [[-0.55, 1], [0.55, 1], [Math.PI - 0.55, 1], [Math.PI + 0.55, 1], [-Math.PI / 2, 0.75], [Math.PI / 2, 1.2]]) {
      e.save();
      e.rotate(ang);
      e.beginPath();
      e.moveTo(0.12, 0);
      e.lineTo(0.24, -0.085);
      e.lineTo(largo, 0);
      e.lineTo(0.24, 0.085);
      e.closePath();
      e.fill();
      e.restore();
    }
    // el diafragma: anillo y seis láminas alrededor de un hueco
    e.beginPath();
    e.arc(0, 0, 0.34, 0, Math.PI * 2);
    e.fill();
    e.globalCompositeOperation = "destination-out";
    e.beginPath();
    e.arc(0, 0, 0.27, 0, Math.PI * 2);
    e.fill();
    e.globalCompositeOperation = "source-over";
    e.lineWidth = 0.045;
    e.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      e.moveTo(Math.cos(a) * 0.29, Math.sin(a) * 0.29);
      e.lineTo(Math.cos(a + 2.1) * 0.11, Math.sin(a + 2.1) * 0.11);
    }
    e.stroke();
    e.globalCompositeOperation = "source-in";
    e.fillStyle = color(e);
    e.fillRect(-2, -2, 4, 4);
    return lam;
  };
  const plata = (e: CanvasRenderingContext2D) => {
    const gr = e.createLinearGradient(-0.4, -0.9, 0.4, 1.2);
    gr.addColorStop(0, "#f7f9fb");
    gr.addColorStop(0.35, "#aab2bb");
    gr.addColorStop(0.5, "#eef1f4");
    gr.addColorStop(0.75, "#7b838c");
    gr.addColorStop(1, "#c9cfd6");
    return gr;
  };
  const sx = cara.pecho.x * w - tam / 2, sy = cara.pecho.y * h - tam / 2, bisel = Math.max(1, sep * 0.012);
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.shadowColor = "rgba(30,0,0,.65)";
  ctx.shadowBlur = sep * 0.04;
  ctx.shadowOffsetX = -lx * sep * 0.03;
  ctx.shadowOffsetY = sep * 0.03;
  ctx.drawImage(capa(() => "#1a1418"), sx, sy);
  ctx.shadowColor = "transparent";
  ctx.drawImage(capa(() => "rgba(255,255,255,.85)"), sx - bisel, sy - bisel); // canto con luz arriba
  ctx.drawImage(capa(() => "rgba(20,20,26,.9)"), sx + bisel, sy + bisel); // canto en sombra abajo
  ctx.drawImage(capa(plata), sx, sy);
  ctx.restore();
  return c;
}
