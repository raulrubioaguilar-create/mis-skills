/** Posición de la cara en la foto, en coordenadas 0–1 de la imagen. Se ajusta a mano por foto. */
export type Cara = {
  cx: number; cy: number;
  ojoI: { x: number; y: number }; ojoD: { x: number; y: number };
  pecho: { x: number; y: number };
};

/**
 * Pinta la otra identidad sobre el retrato con un traje de diseño propio:
 * tela marino que sigue el relieve de la foto, acolchado de costuras rojas,
 * un visor corrido y un diafragma de cámara en el pecho. Recortado al alfa del recorte.
 */
export function buildSuit(img: HTMLImageElement, cara: Cara, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);

  // 1. tela: la luminancia de la foto sobre marino (a mano: ctx.filter falla en Safari)
  const d = ctx.getImageData(0, 0, w, h);
  const px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    const l = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / 255;
    const k = 0.3 + 1.05 * Math.pow(l, 1.15);
    px[i] = Math.min(255, 24 * k + 26 * l * l);
    px[i + 1] = Math.min(255, 33 * k + 28 * l * l);
    px[i + 2] = Math.min(255, 76 * k + 34 * l * l);
  }
  ctx.putImageData(d, 0, 0);

  const cx = cara.cx * w;
  const cy = cara.cy * h;
  const sep = (cara.ojoD.x - cara.ojoI.x) * w;
  const g = w / 900;

  // 2. acolchado: rombos de costura roja, con una costura central más marcada
  const paso = sep * 0.62;
  ctx.lineCap = "round";
  const rombos = (color: string, ancho: number, dx: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = ancho;
    ctx.beginPath();
    for (let k = -Math.ceil((w + h) / paso); k <= Math.ceil((w + h) / paso); k++) {
      const o = k * paso;
      ctx.moveTo(cx + o - h + dx, cy - h);
      ctx.lineTo(cx + o + h + dx, cy + h);
      ctx.moveTo(cx + o + h + dx, cy - h);
      ctx.lineTo(cx + o - h + dx, cy + h);
    }
    ctx.stroke();
  };
  rombos("rgba(255,255,255,.07)", 2.4 * g, 1.2 * g);
  rombos("rgba(214,48,40,.55)", 1.3 * g, 0);
  ctx.strokeStyle = "rgba(214,48,40,.9)";
  ctx.lineWidth = 2.6 * g;
  ctx.beginPath();
  ctx.moveTo(cx, 0);
  ctx.lineTo(cx, cy + sep * 1.6);
  ctx.stroke();

  // 3. visor corrido de lado a lado, marco negro y cristal claro
  ctx.save();
  ctx.translate((cara.ojoI.x + cara.ojoD.x) * 0.5 * w, (cara.ojoI.y + cara.ojoD.y) * 0.5 * h);
  ctx.rotate(Math.atan2((cara.ojoD.y - cara.ojoI.y) * h, sep));
  const a = sep * 0.98;
  const b = sep * 0.2;
  const visor = () => {
    ctx.beginPath();
    ctx.moveTo(-a, -b * 0.6);
    ctx.quadraticCurveTo(0, -b * 1.5, a, -b * 0.6);
    ctx.quadraticCurveTo(a * 1.06, b * 0.4, a * 0.82, b);
    ctx.quadraticCurveTo(0, b * 0.35, -a * 0.82, b);
    ctx.quadraticCurveTo(-a * 1.06, b * 0.4, -a, -b * 0.6);
    ctx.closePath();
  };
  visor();
  ctx.lineJoin = "round";
  ctx.lineWidth = sep * 0.09;
  ctx.strokeStyle = "#07080c";
  ctx.stroke();
  const gr = ctx.createLinearGradient(0, -b, 0, b);
  gr.addColorStop(0, "#fbf7ef");
  gr.addColorStop(1, "#c9dbe6");
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.95)";
  ctx.lineWidth = sep * 0.025;
  ctx.beginPath();
  ctx.moveTo(-a * 0.6, -b * 0.65);
  ctx.quadraticCurveTo(-a * 0.2, -b * 0.95, a * 0.15, -b * 0.9);
  ctx.stroke();
  ctx.restore();

  // 4. diafragma de cámara en el pecho: el emblema de alguien que vive de sus fotos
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

  // 5. solo sobre la persona
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(img, 0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
  return c;
}
