// Local coordinates run from the stem to the tip. The leaf blade is painted
// once per variety so its veins turn with it, even after it falls.
type Pen = CanvasRenderingContext2D;
export const tau = Math.PI * 2;
export function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function leafPalette(dark: boolean) {
  return Array.from({ length: 18 }, (_, i) => {
    const random = randomStream(8171 + i * 7351);
    const plate = document.createElement("canvas");
    plate.width = 180;
    plate.height = 120;
    const c = plate.getContext("2d")!;
    c.translate(17, 60);
    const hue = 105 + random() * 33;
    const exposure = (dark ? -3 : -1) + random() * 4;
    const color = (brightness: number, shift = 0) => `hsl(${hue + shift} 44% ${brightness + exposure}%)`;
    const bow = (random() - 0.5) * 35;
    const tip = (random() - 0.42) * 40;
    const girth = 34 + random() * 11;
    const mid = (u: number) => bow * Math.sin(Math.PI * u) + tip * u * u;
    const width = (u: number) => girth * Math.sin(Math.PI * u ** 0.88) ** 0.8 * (1 - 0.15 * u);
    // The two halves curl independently around a curved midrib.
    for (const side of [-1, 1]) {
      const curl = 0.74 + random() * 0.36;
      const edge = (u: number) => mid(u) + side * width(u) * curl * (1 + 0.061 * Math.sin(14 * u + i));
      c.save();
      c.beginPath();
      for (let k = 0; k <= 120; k++) {
        const u = k / 120;
        c.lineTo(152 * u, edge(u) + side * (k % 4 === 0 ? -1.7 : random() * 0.45));
      }
      for (let k = 60; k >= 0; k--) c.lineTo((152 * k) / 60, mid(k / 60) - side * 0.55);
      c.closePath();
      c.clip();
      const lit = side < 0;
      const fill = c.createRadialGradient(77, mid(0.5) + side * 12, 2, 72, mid(0.5), 85);
      fill.addColorStop(0, color(lit ? 19 : 13, -4));
      fill.addColorStop(0.58, color(lit ? 14 : 10, 2));
      fill.addColorStop(1, color(6, 14));
      c.fillStyle = fill;
      c.fillRect(-2, -60, 163, 120);
      // Soft ridges between lateral veins catch broken highlights.
      for (let k = 0; k < 9; k++) {
        const u = 0.035 + k * 0.104 + random() * 0.033;
        const to = u + (0.18 + random() * 0.15) * (1 - u);
        c.beginPath();
        c.moveTo(u * 152, mid(u));
        c.bezierCurveTo(
          u * 152 + 7,
          mid(u) + side * 3,
          to * 152 - 9,
          edge(to) - side * 5,
          to * 152,
          edge(to),
        );
        c.lineWidth = 4;
        c.strokeStyle = "#02120933";
        c.stroke();
        c.lineWidth = 1.45;
        c.strokeStyle = lit ? "#97b67940" : "#76995233";
        c.stroke();
      }
      for (let k = 0; k < 520; k++) {
        c.fillStyle = random() > 0.5 ? "#def4ac1a" : "#00180724";
        c.fillRect(random() * 152, random() * 100 - 50, random() * 3, random() * 1.6);
      }
      if (lit) {
        const sheen = c.createLinearGradient(36, -32, 60, 13);
        sheen.addColorStop(0, "#91c7a600");
        sheen.addColorStop(0.46, "#90d7bd1c");
        sheen.addColorStop(0.68, "#beefda00");
        c.fillStyle = sheen;
        c.fillRect(0, -60, 154, 120);
      }
      c.beginPath();
      for (let k = 0; k <= 60; k++) c.lineTo((152 * k) / 60, edge(k / 60));
      c.strokeStyle = lit ? "#99bd7073" : "#60884340";
      c.lineWidth = 2.2;
      c.stroke();
      c.restore();
    }
    c.beginPath();
    c.moveTo(-17, 0);
    for (let j = 0; j <= 60; j++) c.lineTo((152 * j) / 60, mid(j / 60));
    const vein = c.createLinearGradient(-17, 0, 152, 0);
    vein.addColorStop(0, "#76552f");
    vein.addColorStop(0.24, "#719250aa");
    vein.addColorStop(1, "#61814c30");
    c.strokeStyle = vein;
    c.lineWidth = 2.15;
    c.stroke();
    return plate;
  });
}

export function blade(
  ctx: Pen,
  plate: HTMLCanvasElement,
  x: number,
  y: number,
  angle: number,
  length: number,
  fold: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, fold);
  ctx.drawImage(plate, -0.8, -length / 3, length, (length * 2) / 3);
  ctx.restore();
}
