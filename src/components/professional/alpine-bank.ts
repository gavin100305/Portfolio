import { randomStream, tau } from "./grove-botany";
import { windTravel } from "./artwork-snow";

type Pen = CanvasRenderingContext2D;

// The lee of the bank stays low under the links. Longer swells near the
// sides catch the light; smaller ripples run diagonally down their faces.
export function snowBank(width: number, dark: boolean, ice: HTMLCanvasElement) {
  const rand = randomStream(421);
  const narrow = width < 820;
  const height = narrow ? 138 : 212;
  const canvas = document.createElement("canvas");
  const scale = Math.min(devicePixelRatio, 1.5);
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const c = canvas.getContext("2d")!;
  const pixels = c.createImageData(canvas.width, canvas.height);
  const crest = new Float32Array(canvas.width);
  const base = narrow ? 32 : 39;
  for (let i = 0; i < canvas.width; i++) {
    const x = i / scale,
      t = x / width;
    const side = Math.pow(Math.abs(2 * t - 1), narrow ? 4 : 3.6);
    const swell = side * (height * 0.58 + 18 * Math.sin(x * 0.015 + 0.8) + 9 * Math.sin(x * 0.036));
    const drift =
      base + swell + 6 * Math.sin(t * 13) + 3 * Math.sin(x * 0.033) + 1.9 * Math.sin(x * 0.054 + 0.7);
    const y = height - drift;
    crest[i] = y;
    const ridges = [
      y,
      y + drift * (0.26 + 0.14 * Math.sin(t * 17)) + 0.8 * Math.cos(x * 0.044),
      y + drift * (0.58 + 0.13 * Math.cos(t * 19 + 0.6)),
    ];
    for (let j = Math.floor(y * scale); j < canvas.height; j++) {
      const v = j / scale;
      const layer = v > ridges[2] ? 2 : v > ridges[1] ? 1 : 0;
      const depth = v - ridges[layer];
      const slope = depth / (drift * 0.28);
      const wind = x * 0.027 + v * 0.19 + 1.3 * Math.sin(x * 0.013 + v * 0.05);
      const grain = rand();
      const rim = Math.exp(-depth * 0.56);
      const glow = Math.exp(-slope * 2.8);
      const light =
        0.26 +
        0.33 * glow +
        0.23 * rim +
        0.12 * Math.sin(wind * 0.33 + layer * 2) +
        0.047 * Math.cos(wind) +
        0.024 * Math.sin(wind * 3.6) +
        0.1 * grain +
        0.16 * (grain > 0.987 ? 1 : 0);
      const k = (j * canvas.width + i) * 4;
      pixels.data[k] = dark ? 15 + 139 * light : 165 + 110 * light;
      pixels.data[k + 1] = dark ? 35 + 146 * light : 194 + 76 * light;
      pixels.data[k + 2] = dark ? 56 + 151 * light : 216 + 49 * light;
      pixels.data[k + 3] = 255 * Math.min(1, (v - y) * scale + 1);
    }
  }
  c.putImageData(pixels, 0, 0);
  // Frost roots sit at the crest, with their tips just above the snow.
  const clusters = Array.from({ length: Math.ceil(width / 38) }, (_, i) => {
    const x = (i + rand()) * 38;
    const edge = Math.abs((2 * x) / width - 1);
    return {
      x,
      y: crest[Math.min(crest.length - 1, Math.floor(x * scale))] + 4,
      direction: rand() > 0.5 ? 1 : -1,
      size: (0.4 + rand() * 0.6) * (28 + 64 * edge ** 2),
      delay: rand() * 0.54,
    };
  });
  const powder = Array.from({ length: Math.ceil(width * 0.31) }, () => ({
    x: rand() * width,
    phase: rand(),
    radius: 0.35 + rand() ** 3 * 1.06,
    drift: rand(),
  }));
  return (ctx: Pen, bottom: number, time: number, removed: number) => {
    ctx.save();
    ctx.translate(0, bottom - height);
    const entered = Math.max(0, Math.min(1, (height - removed) / height));
    for (const p of clusters) {
      const grow = Math.max(0, Math.min(1, (entered - p.delay) * 2.3));
      if (!grow) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.direction, -1);
      ctx.globalAlpha = dark ? 0.7 : 0.8;
      ctx.drawImage(ice, -p.size * 0.2, 0, p.size, p.size * grow);
      ctx.restore();
    }
    ctx.drawImage(canvas, 0, 0, width, height);
    ctx.fillStyle = dark ? "#dcf1ff" : "#7ca4bb";
    for (const p of powder) {
      const t = (p.phase + time * (0.23 + p.drift * 0.25)) % 1;
      const x = (p.x + windTravel(time) * 1.4 + t * (12 + p.drift * 60)) % width;
      const lift = Math.sin(t * Math.PI);
      const y = crest[Math.floor(x * scale)] - lift * (2 + 24 * p.drift ** 2);
      ctx.globalAlpha = lift * 0.65;
      ctx.beginPath();
      ctx.ellipse(x, y, p.radius * 1.42, p.radius * 0.71, -0.18, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  };
}
