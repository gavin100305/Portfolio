import { condensation } from "./frost-condensation";
import { randomStream } from "./grove-botany";

type Pen = CanvasRenderingContext2D;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const frames = 180;

// A corner has a density field and a separate arrival time for each facet.
// Shade once, then expose only newly frozen pixels as the front advances.
export function* frostPane(width: number, height: number, seed: number, edgeOnly = false) {
  const rand = randomStream(seed);
  const ratio = Math.min(devicePixelRatio, 1.65);
  const w = Math.ceil(width * ratio),
    h = Math.ceil(height * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const ice = ctx.createImageData(w, h);
  const density = new Float32Array(w * h);
  const arrival = new Uint8Array(w * h);
  const color = new Uint32Array(w * h);
  const nightColor = new Uint32Array(w * h);
  const visible = new Uint32Array(ice.data.buffer);
  const scale = edgeOnly ? ratio : Math.min(w / 310, h / 350);
  const phase = rand() * 6;
  function deposit(i: number, value: number, light: number, t: number, facet = false) {
    if (value <= density[i]) return;
    density[i] = value;
    const a = Math.floor(255 * clamp(value));
    const l = clamp(light);
    const alpha = a << 24;
    const day = facet ? 1 - l : l;
    color[i] = alpha | ((144 + 104 * day) << 16) | ((96 + 132 * day) << 8) | (49 + 143 * day);
    nightColor[i] = alpha | ((162 + 93 * l) << 16) | ((109 + 145 * l) << 8) | (70 + 181 * l);
    arrival[i] = Math.min(frames - 1, Math.floor(frames * clamp(t)));
  }
  // Rime along the glass seal. Keep an uneven transition to clear glass.
  for (let y = 0; y < h; y++) {
    if (y % 40 === 0) yield;
    const v = y / scale;
    const spread = 28 + 68 * Math.exp(-v / 86) + 12 * Math.sin(phase + v * 0.064) + 7 * Math.sin(v * 0.17);
    for (let x = 0; x < w; x++) {
      const u = x / scale;
      const d = edgeOnly
        ? v / (10 + 19 * ((2 * x) / w - 1) ** 2 + 3 * Math.sin(u * 0.028 + phase) + 1.7 * Math.cos(u * 0.12))
        : Math.min(u / spread, v / (13 + 24 * Math.exp(-u / 125) + 5 * Math.cos(u * 0.098 + phase)));
      if (d > 3.4) continue;
      const noise = rand();
      const depth = Math.exp(-d * 1.53);
      deposit(
        y * w + x,
        depth * (0.35 + noise * 0.23) + Math.max(0, noise - 0.91) * depth * 3,
        0.34 + rand() * 0.38,
        0.03 + d * 0.18 + (edgeOnly ? 0.12 * rand() : (u + v) * 0.00072) + rand() * 0.09,
      );
    }
  }
  // Each nucleation site has its own lattice orientation. Needles advance
  // until they meet another crystal, leaving small pockets of clear glass.
  const domain = new Uint16Array(w * h);
  const lattice = Math.PI / 3;
  const growth = randomStream(seed + 314);
  type Tip = {
    x: number;
    y: number;
    a: number;
    length: number;
    start: number;
    speed: number;
    rank: number;
    id: number;
  };
  const tips: Tip[] = [];
  // Smaller, broken patches continue down the colder sides of tall windows.
  const sideSites = Math.max(0, Math.floor((h / scale - 330) / 11));
  // The lowest seal gathers ice along its entire width. Leave shallower
  // patches under the footer text and let the corners grow into the side ice.
  if (edgeOnly) {
    for (let id = 1; id <= width / 4; id++) {
      const x = growth() * width;
      const edge = Math.abs((2 * x) / width - 1);
      const size = height * (0.23 + 0.65 * edge ** 2) * (0.33 + growth() ** 2);
      const direction = Math.PI / 2 + (growth() - 0.5) * lattice;
      for (let arm = -1; arm <= 1; arm++)
        tips.push({
          x,
          y: growth() * 7,
          a: direction + arm * lattice,
          length: size * (arm ? 0.62 : 1),
          start: 0.06 + growth() * 0.16,
          speed: 0.58 / Math.max(32, size),
          rank: 0,
          id,
        });
    }
  }
  for (let n = 1; !edgeOnly && n <= 96 + sideSites; n++) {
    const side = n > 96;
    const fromTop = !side && n % 3 === 0;
    const d = growth() ** 1.35;
    const x = fromTop ? d * 270 : growth() * 10,
      y = fromTop ? growth() * 12 : side ? 288 + d * (h / scale - 288) : d * 390;
    const a = (fromTop ? Math.PI / 2 : 0) + (growth() - 0.5) * lattice;
    const reach = side
      ? 23 + growth() ** 2 * 94
      : (0.28 + 0.76 * growth() ** 2) * (fromTop ? 120 : 178) * (1 - d * 0.75);
    for (let k = -1; k <= 1; k++) {
      tips.push({
        x,
        y,
        a: a + k * lattice,
        length: reach * (k === 0 ? 1 : 0.74),
        start: (side ? 0.22 : 0.06) + d * 0.23 + growth() * 0.09,
        speed: 0.61 / Math.max(70, reach),
        rank: 0,
        id: n,
      });
    }
  }
  for (let n = 0; n < tips.length; n++) {
    if (n % 96 === 0) yield;
    const tip = tips[n];
    const { a, length, start, speed, rank, id } = tip;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    const sheen = growth() * 0.48 + 0.35;
    const r = (rank === 0 ? 0.92 : rank === 1 ? 0.69 : 0.48) * (0.58 + growth() * 0.98);
    let next = growth() * 3 + 1;
    let blocked = 0;
    for (let s = 0; s < length; s += 0.76 / scale) {
      const x = (tip.x + s * dx) * scale,
        y = (tip.y + s * dy) * scale;
      const ix = Math.floor(x),
        iy = Math.floor(y);
      if (ix < 0 || iy < 0 || ix >= w || iy >= h) break;
      const index = iy * w + ix;
      if (domain[index] && domain[index] !== id) {
        if (++blocked > 3) break;
      } else domain[index] = id;
      const age = start + speed * s;
      const radius = Math.max(0.58, r * scale * (1 - (0.47 * s) / length));
      const range = Math.ceil(radius);
      for (let v = -range; v <= range; v++)
        for (let u = -range; u <= range; u++) {
          if (ix + u < 0 || ix + u >= w || iy + v < 0 || iy + v >= h) continue;
          const px = ix + u + 0.5 - x,
            py = iy + v + 0.5 - y;
          const dist = px * px + py * py;
          const amount = clamp(1 - dist / (radius * radius + 0.48));
          if (!amount) continue;
          const glint = sheen + (py * dx - px * dy) * 0.25;
          deposit(index + v * w + u, amount * (0.27 + rand() * 0.51), glint, age, true);
        }
      if (s < next || rank >= 3) continue;
      next = s + 0.56 + growth() * (rank ? 1.9 : 2.9);
      const sign = growth() < 0.5 ? -1 : 1;
      const extent = Math.min(length - s + 3, length * (0.052 + 0.41 * growth() ** 2));
      if (extent > 1.1)
        tips.push({
          x: x / scale,
          y: y / scale,
          a: a + sign * lattice + (growth() - 0.5) * 0.046,
          length: extent,
          start: age,
          speed,
          rank: rank + 1,
          id,
        });
    }
  }
  // Surround clusters of needles with granular rime. A local average
  // estimates how much ice has joined up without filling clear spaces.
  const sum = new Float32Array(w * h);
  const onset = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    if (y % 64 === 0) yield;
    let row = 0,
      when = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const mass = domain[i] ? 1 : 0;
      row += mass;
      when += mass * arrival[i];
      sum[i] = row + (y ? sum[i - w] : 0);
      onset[i] = when + (y ? onset[i - w] : 0);
    }
  }
  function area(field: Float32Array, x: number, y: number, r: number) {
    const l = Math.max(0, x - r),
      t = Math.max(0, y - r) * w;
    const right = Math.min(w - 1, x + r),
      bottom = Math.min(h - 1, y + r) * w;
    return field[bottom + right] - field[t + right] - field[bottom + l] + field[t + l];
  }
  const span = Math.round(6 * scale) + 2;
  for (let y = 0; y < h; y++) {
    if (y % 36 === 0) yield;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const count = area(sum, x, y, span);
      if (!count) continue;
      const compact = area(sum, x, y, 3) / 36;
      const base = clamp(count / (span * span * 0.68));
      const grit = rand();
      const opacity =
        (0.18 * base + 0.45 * compact) * (0.49 + grit * 0.85) + Math.max(0, grit - 0.94) * base * 5;
      const t = area(onset, x, y, span) / count / frames;
      deposit(i, opacity, 0.29 + rand() * 0.5, t + 0.035 + rand() * 0.1);
    }
  }
  // Soften the inner limits without a rectangular seam.
  const ends = new Uint32Array(frames + 1);
  for (let i = 0; i < color.length; i++) {
    if (i % 65536 === 0) yield;
    if (!color[i]) continue;
    const edge = (edgeOnly ? 1 : clamp((1 - (i % w) / w) * 5)) * clamp((1 - i / color.length) * 4);
    color[i] = (color[i] & 0xffffff) | (((color[i] >>> 24) * edge) << 24);
    nightColor[i] = (nightColor[i] & 0xffffff) | (color[i] & 0xff000000);
    if (color[i] >>> 24) ends[arrival[i] + 1]++;
  }
  for (let i = 1; i <= frames; i++) ends[i] += ends[i - 1];
  const order = new Uint32Array(ends[frames]);
  const cursor = ends.slice();
  for (let i = 0; i < color.length; i++) if (color[i] >>> 24) order[cursor[arrival[i]]++] = i;
  const water = condensation(w, h, ratio, seed);
  let last = 0,
    night = false;
  return {
    texture() {
      // A crystal sample independent of the current reveal and finger trails.
      const tile = document.createElement("canvas");
      tile.width = w;
      tile.height = h;
      const pen = tile.getContext("2d")!;
      const sample = pen.createImageData(w, h);
      new Uint32Array(sample.data.buffer).set(nightColor);
      pen.putImageData(sample, 0, 0);
      pen.globalCompositeOperation = "destination-in";
      for (const [x, y] of [
        [w, 0],
        [0, h],
      ]) {
        const mask = pen.createLinearGradient(0, 0, x, y);
        mask.addColorStop(0, "#0000");
        mask.addColorStop(0.12, "#000");
        mask.addColorStop(0.8, "#000");
        mask.addColorStop(1, "#0000");
        pen.fillStyle = mask;
        pen.fillRect(0, 0, w, h);
      }
      return tile;
    },
    contains(x: number, y: number, r: number) {
      return x >= -r && x < width + r && y >= -r && y < height + r;
    },
    hit(x: number, y: number) {
      if (x < 0 || y < 0 || x >= width || y >= height) return false;
      return visible[Math.floor(y * ratio) * w + Math.floor(x * ratio)] >>> 24 > 12;
    },
    wipe(x: number, y: number, r: number, time: number, angle: number) {
      water.wipe(x, y, r, time, angle, visible);
    },
    draw(c: Pen, progress: number, time: number, dark: boolean, flipX: number, flipY: number) {
      const end = ends[Math.floor(clamp(progress) * frames)];
      if (night !== dark) {
        last = 0;
        night = dark;
      }
      const original = night ? nightColor : color;
      const growing = end > last;
      while (last < end) {
        const i = order[last++];
        visible[i] = original[i];
      }
      if (water.freeze(time, visible, original, arrival) || growing) ctx.putImageData(ice, 0, 0);
      c.drawImage(canvas, 0, 0, width, height);
      water.beads(c, time, dark, flipX, flipY);
    },
  };
}
export type FrostPane = ReturnType<typeof frostPane> extends Generator<unknown, infer Pane> ? Pane : never;
