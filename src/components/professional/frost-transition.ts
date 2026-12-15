import { randomStream } from "./grove-botany";

export const freezeDuration = 2900;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

// Propagate from the four frozen corners. The same lattice that shades the
// window advances ahead of the mist and lingers after the centre clears.
export function* freezeGlass(width: number, height: number, crystals: HTMLCanvasElement[]) {
  const scale = Math.min(1, Math.sqrt(1050000 / (width * height)));
  const w = Math.ceil(width * scale),
    h = Math.ceil(height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const rand = randomStream(519);
  // Scatter rotations of the real corner ice into the path of the freeze.
  const tile = Math.min(330, Math.max(155, w * 0.24));
  for (let y = 0; y < h + tile * 0.4; y += tile * 0.31) {
    for (let x = 0; x < w + tile * 0.4; x += tile * 0.3) {
      const src = crystals[Math.floor(rand() * crystals.length)];
      ctx.save();
      ctx.translate(x + rand() * tile * 0.25, y + rand() * tile * 0.2);
      ctx.rotate(rand() * Math.PI * 2);
      const size = tile * (0.67 + rand() * 0.64);
      ctx.drawImage(src, -size * 0.18, -size * 0.18, size, size);
      ctx.restore();
    }
    yield;
  }
  const image = ctx.getImageData(0, 0, w, h);
  const data = image.data;
  const arrival = new Uint8Array(w * h);
  const glint = new Uint8ClampedArray(w * h);
  const noise = Float32Array.from({ length: 256 * 256 }, () => rand() - 0.5);
  function field(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = smooth(x - i),
      v = smooth(y - j);
    const a = (j * 256 + i) & 65535;
    return (
      (noise[a] * (1 - u) + noise[(a + 1) & 65535] * u) * (1 - v) +
      (noise[(a + 256) & 65535] * (1 - u) + noise[(a + 257) & 65535] * u) * v
    );
  }
  for (let y = 0; y < h; y++) {
    if (y % 24 === 0) yield;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const grain = data[i * 4 + 3] / 255;
      const u = Math.min(x, w - x) / w,
        v = Math.min(y, h - y) / h;
      const distance = Math.sqrt(u * u + v * v) * 1.414;
      const swirls =
        field(x / 124, y / 124) * 0.21 + field(x / 41, y / 41) * 0.12 + field(x / 11, y / 11) * 0.055;
      arrival[i] = Math.round(255 * clamp(0.08 + distance * 0.85 + swirls - 0.18 * grain));
      glint[i] = Math.min(255, grain * 191 + rand() * 30 + swirls * 125);
    }
  }
  // Shade using a lookup table so there is no per-frame noise generation.
  const alpha = new Uint8ClampedArray(256);
  const edge = new Uint8ClampedArray(256);
  return (c: CanvasRenderingContext2D, t: number, toDark: boolean) => {
    const growth = t < 0.5 ? smooth(t / 0.49) : smooth((1 - t) / 0.51);
    const light = toDark ? 1 - smooth((t - 0.29) / 0.42) : smooth((t - 0.29) / 0.42);
    for (let i = 0; i < 256; i++) {
      const d = growth * 1.38 - i / 255 - 0.18;
      alpha[i] = 255 * smooth((d + 0.06) / 0.25);
      edge[i] = Math.round(45 * Math.max(0, 1 - Math.abs(d - 0.045) * 6));
    }
    const r = 37 + light * 152,
      g = 65 + light * 145,
      b = 91 + light * 134;
    for (let i = 0; i < arrival.length; i++) {
      const j = i * 4,
        a = arrival[i],
        l = glint[i];
      const brightness = l * (0.58 - 0.32 * light) + edge[a];
      data[j] = r + brightness;
      data[j + 1] = g + brightness;
      data[j + 2] = b + brightness;
      data[j + 3] = alpha[a];
    }
    ctx.putImageData(image, 0, 0);
    c.save();
    c.globalAlpha = 1;
    c.drawImage(canvas, 0, 0, width, height);
    c.restore();
  };
}
