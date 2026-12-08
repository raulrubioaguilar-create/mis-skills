import { smooth } from "./timeline.ts";

/** Posición de la cara en la foto, en coordenadas 0–1 de la imagen. Se ajusta a mano por foto. */
export type Cara = {
  cx: number; cy: number;
  ojoI: { x: number; y: number }; ojoD: { x: number; y: number };
  pecho: { x: number; y: number };
  /** la cabeza con el pelo como una elipse: centro, rx en fracción del ancho y ry del alto */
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

const ROJO = [214, 48, 40];
const BRILLO = [200, 215, 255];
const ruido = (x: number, y: number) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) % 1024 / 1024;
/** distancia en píxeles a la línea entera más cercana de una coordenada v que cambia fw por píxel */
const enPx = (v: number, fw: number) => Math.abs(v - Math.round(v)) / Math.max(1e-4, fw);
/** perfil de una costura a distancia d: la cinta (lomo) y el surco que deja a cada lado */
const cinta = (d: number, w: number) => 1 - smooth((d - w) / 1.2);
const surco = (d: number, w: number) => Math.exp(-(((d - w * 2.4) / (w * 0.9)) ** 2));

/**
 * Pinta la otra identidad sobre el retrato con un traje de diseño propio, como tela de verdad:
 * la cabeza es una capucha que tapa pelo y rasgos, con la luz de la foto y el relieve de nariz y pómulos;
 * acolchado de ribete rojo que rodea la cabeza, lentes de cristal ahumado y un diafragma en el pecho.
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
  const media = (l: Campo, n: Campo, x: number, y: number) => muestra(l, x, y) / Math.max(1e-3, muestra(n, x, y));

  // 2. de dónde viene la luz: la mejilla más iluminada, y siempre algo desde arriba
  const ey = ((cara.ojoI.y + cara.ojoD.y) / 2) * h + sep * 0.5;
  const li = media(lp2, p2, cara.cx * w - sep * 0.6, ey);
  const ld = media(lp2, p2, cara.cx * w + sep * 0.6, ey);
  const lx = Math.max(-0.5, Math.min(0.5, ((ld - li) / (ld + li + 1e-3)) * 4));
  const ly = -0.45;
  const lz = Math.sqrt(1 - lx * lx - ly * ly);
  const hn = Math.hypot(lx, ly, lz + 1);

  // 3. color propio de la tela: marino, con el diafragma de cámara en el pecho
  ctx.fillStyle = "#1f2a4d";
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(cara.pecho.x * w, cara.pecho.y * h);
  const r = sep * 0.34;
  ctx.strokeStyle = "#d63028";
  ctx.lineWidth = r * 0.16;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = r * 0.1;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2;
    ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r);
    ctx.lineTo(Math.cos(t + 2.1) * r * 0.42, Math.sin(t + 2.1) * r * 0.42);
  }
  ctx.stroke();
  ctx.restore();
  const lienzo = ctx.getImageData(0, 0, w, h);
  const o = lienzo.data;

  // 4. píxel a píxel: silueta, luz, relieve, costuras y tejido
  const paso = sep * 0.62;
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
      let U = x - hx, V = y - hy;
      if (cab > 0) {
        const lat = Math.asin(Math.max(-1, Math.min(1, dy)));
        const lon = Math.asin(Math.max(-1, Math.min(1, dx / Math.max(0.05, Math.cos(lat)))));
        U += (lon * rx - U) * cab;
        V += (lat * ry - V) * cab;
      }
      const a = (x - hx + y - hy) / paso, b = (x - hx - y + hy) / paso, u = U / paso;
      const fa = Math.abs(a - (x ? izA : a)) + Math.abs(a - (y ? antA[x] : a));
      const fb = Math.abs(b - (x ? izB : b)) + Math.abs(b - (y ? antB[x] : b));
      const fu = Math.abs(u - (x ? izU : u)) + Math.abs(u - (y ? antU[x] : u));
      antA[x] = izA = a;
      antB[x] = izB = b;
      antU[x] = izU = u;

      // la cabeza se redondea como una capucha que tapa el pelo; el cuerpo sigue el recorte
      const bA = muestra(borde, x, y);
      const alfa = Math.max(foto[p + 3] / 255, smooth((bA * cab - 0.12) / 0.05));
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
      const rel = (sp * rp + so * ro * (0.3 + 0.9 * (1 - cab))) / Math.max(1e-3, sp + so);
      luz *= 1 + Math.max(-0.7, Math.min(0.7, rel));

      // costuras: la capucha va en tres paños (central y dos laterales); una cinta roja fina baja
      // por la costura central; el cuerpo lleva un acolchado de rombos del mismo marino
      const dl = cab < 0.7 ? Math.min(enPx(a, fa), enPx(b, fb)) : 1e9;
      const dc = Math.abs(u) / Math.max(1e-4, fu);
      const dp = cab > 0.2 ? Math.abs(Math.abs(u) - (1.1 * rx) / paso) / Math.max(1e-4, fu) : 1e9;
      const rib = cinta(dc, ancho * 0.7);
      const lomo = Math.max(cinta(dl, ancho) * (1 - cab), cinta(dc, ancho * 1.6), cinta(dp, ancho * 1.6));
      const hondo = Math.max(surco(dl, ancho) * (1 - cab), surco(dc, ancho * 1.6), surco(dp, ancho * 1.6));
      const relleno = 0.9 + 0.12 * Math.min(1, dl / (paso * 0.2)); // cada rombo se abomba
      luz *= (1 + 0.2 * lomo) * (1 - 0.32 * hondo) * (cab + (1 - cab) * relleno);

      // licra mate: color por luz, un brillo ancho y suave, algo de contraluz y el punto del tejido
      const tejido = 1 + 0.09 * Math.sin((x * 0.8 + y * 1.6) / g) * Math.sin((x * 1.6 - y * 0.8) / g) + 0.06 * (ruido(x, y) - 0.5);
      const k = (0.12 + luz) * tejido;
      const ndh = Math.max(0, (nx * lx + ny * ly + nz * (lz + 1)) / hn);
      const brillo = cab * (0.16 * ndh ** 8 + 0.08 * (1 - nz) ** 3) + 0.12 * smooth((luz - 0.9) / 0.4);
      for (let j = 0; j < 3; j++) {
        const alb = o[p + j] + (ROJO[j] - o[p + j]) * rib;
        o[p + j] = alb * k + brillo * BRILLO[j];
      }
      o[p + 3] = alfa * 255;
    }
  }
  ctx.putImageData(lienzo, 0, 0);

  // 5. una lente por ojo: hundida en la tela, cristal ahumado con el reflejo de una ventana y marco rojo
  const giro = Math.atan2((cara.ojoD.y - cara.ojoI.y) * h, sep);
  const lrx = sep * 0.31, lry = sep * 0.15;
  [cara.ojoI, cara.ojoD].forEach((ojo, k) => {
    ctx.save();
    ctx.translate(ojo.x * w, ojo.y * h);
    ctx.rotate(giro + (k ? -0.1 : 0.1)); // la esquina de fuera, un poco más alta
    const forma = () => {
      ctx.beginPath();
      ctx.roundRect(-lrx, -lry, lrx * 2, lry * 2, [lry * 1.1, lry * 1.1, lry * 0.8, lry * 0.8]);
    };
    ctx.shadowColor = "rgba(0,0,0,.7)";
    ctx.shadowBlur = sep * 0.09;
    ctx.shadowOffsetX = -lx * sep * 0.05;
    ctx.shadowOffsetY = sep * 0.04;
    forma();
    ctx.fillStyle = "#070a14";
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.save();
    forma();
    ctx.clip();
    const cristal = ctx.createLinearGradient(0, -lry, 0, lry);
    cristal.addColorStop(0, "#2b4a6b");
    cristal.addColorStop(0.45, "#101a2e");
    cristal.addColorStop(1, "#05070d");
    ctx.fillStyle = cristal;
    ctx.fillRect(-lrx, -lry, lrx * 2, lry * 2);
    const halo = ctx.createRadialGradient(-lrx * 0.35, -lry * 0.9, 0, -lrx * 0.35, -lry * 0.9, lrx * 0.9);
    halo.addColorStop(0, "rgba(220,235,255,.38)");
    halo.addColorStop(0.5, "rgba(220,235,255,.1)");
    halo.addColorStop(1, "rgba(220,235,255,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(-lrx, -lry, lrx * 2, lry * 2);
    ctx.fillStyle = "rgba(235,245,255,.2)";
    ctx.beginPath();
    ctx.roundRect(-lrx * 0.66, -lry * 0.62, lrx * 0.34, lry * 0.45, lry * 0.12);
    ctx.fill();
    ctx.fillStyle = "rgba(120,170,220,.22)";
    ctx.fillRect(-lrx, lry * 0.62, lrx * 2, lry * 0.4);
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.beginPath();
    ctx.arc(lrx * 0.48, -lry * 0.34, sep * 0.016, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    forma();
    const marco = ctx.createLinearGradient(0, -lry, 0, lry);
    marco.addColorStop(0, "#ef6a5f");
    marco.addColorStop(0.5, "#c8291f");
    marco.addColorStop(1, "#6e120d");
    ctx.lineWidth = sep * 0.055;
    ctx.strokeStyle = marco;
    ctx.stroke();
    ctx.lineWidth = sep * 0.012;
    ctx.strokeStyle = "rgba(255,220,210,.55)";
    ctx.beginPath();
    ctx.moveTo(-lrx * 0.55, -lry - sep * 0.014);
    ctx.lineTo(lrx * 0.45, -lry - sep * 0.014);
    ctx.stroke();
    ctx.restore();
  });
  return c;
}
