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

// Draw the lengthwise fissures once. Reusing this texture keeps the bark
// attached to its limb when the limb bends or grows.
export function barkPalette(dark: boolean) {
  // Leave the last tile unshaded for boughs with their own curved lighting.
  return Array.from({ length: 9 }, (_, index) => {
    const rng = randomStream(index * 811 + 753);
    const tile = document.createElement("canvas");
    tile.width = 192;
    tile.height = 96;
    const c = tile.getContext("2d")!;
    const shade = c.createLinearGradient(0, 0, 0, 96);
    const tones = dark
      ? ["#91836a", "#544333", "#33291f", "#1c1613", "#100f0e", "#373227"]
      : ["#948269", "#755c44", "#58412f", "#382a20", "#251c16", "#4a382a"];
    [0, 0.13, 0.36, 0.62, 0.9, 1].forEach((v, k) => shade.addColorStop(v, tones[k]));
    c.fillStyle = shade;
    if (index < 8) c.fillRect(0, 0, 192, 96);
    for (let i = 0; i < 320; i++) {
      const x = rng() * 210 - 35,
        y = rng() * 96,
        length = 5 + rng() * 65;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 1; j <= 7; j++) c.lineTo(x + (j * length) / 7, y + Math.sin(j * 0.7 + x) * 2 + rng() * 3);
      c.strokeStyle = i % 3 ? "#0c09064a" : "#dfc39b3d";
      c.lineWidth = 0.6 + rng() * 3;
      c.stroke();
    }
    for (let i = 0; i < 1900; i++) {
      const y = rng() * 96;
      c.fillStyle = rng() > 0.45 ? "#09070159" : y < 20 ? "#b5bd797d" : "#bfaf8640";
      c.fillRect(rng() * 192, y, rng() * 5, rng() * 2);
    }
    return tile;
  });
}

export function wood(
  ctx: Pen,
  bark: HTMLCanvasElement,
  length: number,
  r: number,
  end: number,
  bend: number,
) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(length * 0.38, bend - r * 0.88, length, -end);
  ctx.arc(length, 0, end, -Math.PI / 2, Math.PI / 2);
  ctx.quadraticCurveTo(length * 0.44, bend + r * 0.9, 0, r);
  ctx.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5);
  ctx.clip();
  const half = r + Math.abs(bend) * 0.6;
  ctx.drawImage(bark, -r, -half, length + 2 * r, 2 * half);
}

// A continuous grove in document space. The distant trunks and canopy are
// baked only when the page changes size or switches between day and night.
export function woodland(canvas: HTMLCanvasElement, w: number, h: number, dark: boolean, side: number) {
  const rng = randomStream(4113 + side);
  const scale = Math.min(0.25, 3200 / h);
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const c = canvas.getContext("2d")!;
  c.scale(scale, scale);
  if (side) {
    c.translate(w, 0);
    c.scale(-1, 1);
  }
  const shade = c.createLinearGradient(0, 0, w, 0);
  shade.addColorStop(0, dark ? "#051310" : "#c5cdb8");
  shade.addColorStop(0.53, dark ? "#10211c" : "#eaefde");
  shade.addColorStop(1, dark ? "#040908" : "#f8fbe8");
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
  for (let layer = 0; layer < 3; layer++) {
    const tint = dark ? ["#16433f", "#0a2624", "#030f0d"] : ["#b5cc9f", "#94b182", "#648254"];
    for (let i = 0; i < 7 - layer * 2; i++) {
      const x = rng() * w * (1 - layer * 0.25);
      const width = (0.012 + rng() * 0.053) * w * (layer + 1);
      const sway = rng() * 6;
      const at = (y: number) =>
        x + Math.sin(sway + y / 540) * w * 0.092 + Math.sin(y / 143 + sway) * width * 0.14;
      c.fillStyle = tint[layer];
      c.globalAlpha = 0.24 + rng() * 0.29;
      c.beginPath();
      for (let y = 0; y < h + 36; y += 32) c.lineTo(at(y), y);
      for (let y = h + 32; y >= -32; y -= 32) c.lineTo(at(y) + width * (0.55 + y / h), y);
      c.fill();
      for (let y = rng() * 330; y < h; y += 190 + rng() * 400) {
        const start = at(y) + width * 0.34,
          end = start + (rng() - 0.31) * w * 0.68;
        const up = y - 70 - rng() * 170;
        c.beginPath();
        c.moveTo(start, y + width);
        c.quadraticCurveTo(start + (end - start) * 0.4, y - 100, end, up);
        c.quadraticCurveTo(start + (end - start) * 0.4, y - 120, start, y - width * 0.45);
        c.fill();
        for (let k = 0; k < 42; k++) {
          const v = rng() * tau,
            d = Math.sqrt(rng()) * w * 0.18;
          c.beginPath();
          c.ellipse(
            end + Math.cos(v) * d,
            up + Math.sin(v) * d * 0.54,
            1 + rng() * 9,
            1 + rng() * 4,
            v * 0.2 + rng(),
            0,
            tau,
          );
          c.fill();
        }
      }
    }
    for (let y = 0; y < h; y += 260) {
      const x = w * (0.2 + rng() * 0.7);
      const fog = c.createRadialGradient(x, y, 0, x, y, w * 0.78);
      fog.addColorStop(0, dark ? "#385f4b35" : "#fffde8a5");
      fog.addColorStop(1, dark ? "#34757700" : "#fffde800");
      c.fillStyle = fog;
      c.fillRect(0, y - w, w, w * 2);
    }
  }
  c.globalAlpha = 1;
}
