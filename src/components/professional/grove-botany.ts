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

// The same silhouette drives the bark, the forks and the buttress roots.
// Work in document coordinates so each trunk continues through every section.
export function trunk(side: number, height: number, radius: number, dark: boolean) {
  const rng = randomStream(side ? 5397 : 2351);
  const phase = side * 4.78;
  const profile = (y: number) => {
    const root = Math.max(0, 1 - (height - y) / (radius * 2.2));
    return (
      radius *
      (0.64 +
        (0.37 * y) / height +
        0.52 * (noise(18, y / 440 + phase) - 0.5) +
        0.14 * (noise(42, y / 155 + phase) - 0.5) +
        0.068 * (noise(73, y / 43 + phase) - 0.5) +
        1.74 * root ** 2.7)
    );
  };
  const canvas = document.createElement("canvas");
  const ratio = Math.min(devicePixelRatio, 1.4, 7900 / height);
  canvas.width = Math.ceil(radius * 3.25 * ratio);
  canvas.height = Math.ceil(height * ratio);
  const c = canvas.getContext("2d")!;

  const values = Float32Array.from({ length: 8192 }, () => rng());
  function noise(x: number, y: number) {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    const u = x - ix,
      v = y - iy;
    const a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    const k = ix + iy * 197;
    return (
      (values[k & 8191] * (1 - a) + values[(k + 1) & 8191] * a) * (1 - b) +
      (values[(k + 197) & 8191] * (1 - a) + values[(k + 198) & 8191] * a) * b
    );
  }
  function paint(
    forks: { top: number; origin: number; limbs: { angle: number; r: number; length: number }[] }[],
  ) {
    const pixels = c.createImageData(canvas.width, canvas.height);
    const joints = forks.map(({ top, origin, limbs }) => {
      const { angle, r, length } = limbs[0];
      return { top, origin, r, length, cos: Math.cos(angle), sin: Math.sin(angle) };
    });
    // Keep just the preceding row of the height map for surface normals.
    const previous = new Float32Array(canvas.width);
    const scars = Array.from({ length: Math.ceil(height / 550) }, (_, i) => ({
      x: 0.26 + 0.5 * rng(),
      y: 550 * (i + 0.25 + 0.5 * rng()),
      r: Math.min(radius * 0.16, 6 + 10 * rng()),
    }));
    for (let row = 0; row < canvas.height; row++) {
      const y = row / ratio;
      const width = profile(y);
      const flare = Math.max(0, 1 - (height - y) / (radius * 1.85)) ** 1.6;
      const scar = scars[Math.floor(y / 550)];
      const edge =
        width + Math.min(5, radius * 0.07) * (noise(6, y * 0.087) + noise(4, y * 0.39) * 0.47 - 0.735);
      const light = 0.84 + 0.32 * noise(27, y * 0.006);
      const fork = joints.find((f) => Math.abs(y - f.top) < f.length + 4 * f.r);
      const limit = fork ? Math.max(edge, fork.origin + fork.length + fork.r) : edge;
      let left = 0;
      for (let col = 0; col < Math.min(canvas.width, limit * ratio); col++) {
        const x = col / ratio;
        // Union the two wood volumes before sampling the grain. The rounded
        // crotch and underside share a surface normal with the trunk.
        let distance = edge - x,
          bend = 0,
          collarLight = 1,
          alpha = 1;
        if (fork) {
          const { top, origin, r, length, cos, sin } = fork;
          const along = (x - origin) * cos + (y - top) * sin;
          const across = (y - top) * cos - (x - origin) * sin;
          const limb =
            r * (1 - 0.18 * Math.max(0, along / length)) -
            Math.hypot(across, Math.min(0, along) + Math.max(0, along - length));
          const blend =
            r * (2.18 + 0.55 * Math.tanh(across / r)) * Math.max(0.1, 1 - 0.74 * Math.max(0, along / length));
          const overlap = Math.max(0, 1 - Math.abs(distance - limb) / blend);
          const weight = Math.min(1, Math.max(0, 0.5 + (0.5 * (limb - distance)) / blend));
          distance = Math.max(distance, limb) + overlap * overlap * blend * 0.25;
          // Carry the warped grain a little way into the trunk at the crotch.
          const collar = Math.max(0, 1 - Math.hypot((x - origin) * 0.75, y - top) / (r * 2.85));
          bend = Math.max(0, distance - (edge - x)) + r * 0.58 * collar * collar;
          collarLight = 1 - weight * (0.17 + 0.53 * Math.tanh(across / r)) + 0.19 * overlap;
          const fade = Math.min(1, Math.max(0, (along / length - 0.37) / 0.55));
          // Keep the exposed underside opaque. Crossfade only inside the moving limb.
          const inside = Math.min(1, Math.max(0, (limb / r + 0.06) * 4));
          alpha = 1 - fade * fade * (3 - 2 * fade) * weight * inside;
          if (along > length * 0.8) alpha *= Math.max(0, 1 - (along / length - 0.8) * 5 * weight);
        }
        if (distance <= 0 || alpha <= 0) continue;
        // Project the surface onto a curved trunk. Let ridges spread around
        // the roots and fold toward a branch rather than crossing the fork.
        const u = Math.min(1, x / width);
        const surface = Math.max(0, Math.min(1, (x - bend) / width));
        const wrap = radius * (0.61 * surface + 0.39 * (1 - Math.sqrt(1 - surface * surface)));
        // Spread the ribs of the trunk into buttress roots and shade the hollows.
        const hollow = flare
          ? Math.sin((u * 3.35 + 0.32 * noise(u * 6, y * 0.009) + side * 0.37) * Math.PI) ** 2
          : 0;
        const base =
          0.59 * wrap + 0.41 * (x - bend) - 0.27 * width + flare * radius * (0.085 * hollow - 0.28 * u);
        // Let grain part around old growth scars, then merge again below.
        const rough = noise(x * 0.54, y * 0.47);
        const fleck = rng();
        const sx = (x - width * scar.x) / scar.r;
        const sy = ((y - scar.y) / scar.r) * 0.7;
        const d = sx * sx + sy * sy;
        const knot = d < 5 ? Math.sqrt(d) + 0.14 * rough : 3;
        const ridge =
          base -
          (scar.r * 1.45 * sx * Math.max(0, 1 - d / 60)) / (1 + d) +
          11 * noise(base * 0.021, y * 0.009) +
          3.7 * noise(base * 0.079, y * 0.023) +
          1.45 * noise(base * 0.19, y * 0.091) +
          0.68 * rough;
        const vertical = y + 7 * noise(base * 0.07, y * 0.032) + 2 * rough;
        // Break the long furrows into fibres of different lengths. Only
        // weathered patches split deeply enough to expose dark inner bark.
        const age = noise(base * 0.044, y * 0.019);
        const flute = noise(ridge * 0.062, vertical * 0.009);
        const fibre = noise(ridge * 0.21, vertical * 0.043);
        const chips = noise(ridge * 0.4, vertical * 0.12);
        const fissure = Math.max(0, 1 - Math.abs(flute + 0.27 * fibre + 0.14 * chips - 0.69) * 9);
        const split = Math.max(0, 0.46 - fibre + 0.18 * (rough - 0.5));
        const splinter = Math.max(0, 1 - Math.abs(fibre + 0.32 * chips + 0.11 * rough - 0.69) * 9);
        const depth =
          fissure * (0.15 + 0.81 * age) + split * (0.67 + chips) + splinter * (0.19 + 0.44 * flute);
        const lip = Math.max(0, 1 - Math.abs(knot - 0.79) * 4);
        const pit = Math.max(0, 1 - knot * 1.55);
        const relief =
          0.58 * flute + 0.31 * fibre + 0.18 * chips + 0.1 * rough - 0.54 * depth + 0.35 * lip - 0.56 * pit;
        const dx = col ? (relief - left) * ratio : 0;
        const dy = row ? (previous[col] - relief) * ratio : 0;
        previous[col] = left = relief;
        const sun =
          (1 + flare * (0.37 - 1.25 * hollow)) *
          (0.27 + 0.66 * Math.sin(u ** 1.52 * 2.76) + 0.07 * u) *
          light *
          collarLight;
        const diffuse = Math.min(1.54, Math.max(0.27, 0.84 + dx * 1.23 + dy * 0.88));
        const tone =
          (dark ? 83 : 112) *
          sun *
          diffuse *
          (0.84 + 0.37 * flute) *
          (0.87 + 0.26 * fleck) *
          Math.max(0.18, 1 - 0.68 * depth - 0.7 * pit);
        // Cool grey lichen grows in speckled colonies between the moss.
        const patch =
          noise(x * 0.026, y * 0.016) +
          0.44 * noise(x * 0.12, y * 0.096) +
          0.28 * rough +
          0.19 * fleck +
          0.23 * flare;
        const moss = Math.min(0.8, Math.max(0, (patch - 1.17) * 3.8));
        const green = moss * (tone * 0.89 + 15);
        const lichen =
          Math.max(0, noise(x * 0.089, y * 0.073) + 0.54 * age + rough * 0.48 + fleck * 0.37 - 1.62) *
          sun *
          142;
        const i = (row * canvas.width + col) * 4;
        pixels.data[i] = tone * (1.07 - moss) + green * 0.68 + lichen + 5;
        pixels.data[i + 1] = tone * 0.92 * (1 - moss) + green + lichen * 1.14 + 6;
        pixels.data[i + 2] = tone * 0.78 * (1 - moss) + green * 0.48 + lichen * 0.98 + 8;
        pixels.data[i + 3] = 255 * alpha * Math.min(1, distance * ratio);
      }
    }
    c.putImageData(pixels, 0, 0);
  }
  return { canvas, ratio, profile, paint };
}

// Small pockets of wood sorrel and fallen leaves settle between the roots.
export function forestFloor(side: number, dark: boolean) {
  const surface = document.createElement("canvas");
  surface.width = 900;
  surface.height = 400;
  const c = surface.getContext("2d")!;
  c.scale(2, 2);
  const rand = randomStream(side ? 1234 : 8288);
  const pockets = side
    ? [
        [20, 53, 76],
        [121, 23, 56],
        [218, 11, 74],
        [314, 5, 41],
      ]
    : [
        [4, 37, 66],
        [88, 33, 54],
        [168, 12, 55],
        [256, 7, 63],
      ];
  // Soft contact shadows taper into the page under the spreading roots.
  for (const [x, h, w] of pockets) {
    c.save();
    c.translate(x, 201);
    c.scale(w * 1.95, h + 26);
    const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    shade.addColorStop(0, dark ? "#020604f2" : "#231c13c4");
    shade.addColorStop(0.53, dark ? "#02060598" : "#37261048");
    shade.addColorStop(1, "#1a170d00");
    c.fillStyle = shade;
    c.fillRect(-1, -1, 2, 1);
    c.restore();
  }
  const litter = dark
    ? ["#4b3622", "#372517", "#68502d", "#25251a"]
    : ["#92663d", "#675136", "#af7a41", "#504530"];
  for (const [x, h, w] of pockets) {
    for (let i = 0; i < 90; i++) {
      const offset = rand() * 2 - 1;
      c.save();
      c.translate(x + offset * w * 1.27, 201 - rand() * h * 0.61 * (1 - offset * offset));
      c.rotate((rand() - 0.5) * 1.27);
      c.scale(3 + rand() * 18, 1 + rand() * 4);
      c.fillStyle = litter[Math.floor(rand() * 4)];
      c.beginPath();
      c.moveTo(-1, 0);
      c.quadraticCurveTo(0, -1.8, 1, 0.18);
      c.quadraticCurveTo(-0.12, 1, -1, 0);
      c.fill();
      c.fillStyle = "#110e0b88";
      c.fill();
      c.restore();
    }
  }
  // A whole stem pivots in the breeze, including all three folded leaflets.
  const stems = [];
  const leaf = document.createElement("canvas");
  leaf.width = 132;
  leaf.height = 252;
  const p = leaf.getContext("2d")!;
  for (const [cx, h, w] of pockets) {
    for (let i = 0; i < Math.ceil(w * 0.55); i++) {
      const offset = rand() * 2 - 1;
      const x = cx + offset * w;
      const size = (0.46 + 0.54 * rand()) * (0.58 + h / 98) * (1 - 0.38 * Math.abs(offset));
      const height = (h + 22) * (0.24 + 0.95 * rand()) * (1 - offset * offset * 0.72);
      const lean = offset * 0.55 + (rand() - 0.5) * 0.76;
      const pixels = Math.ceil((height + 34) * 2);
      p.clearRect(0, 0, leaf.width, leaf.height);
      p.save();
      p.translate(66, pixels);
      p.scale(2, 2);
      const tone = (dark ? 14 : 22) + rand() * 12;
      const hue = 84 + rand() * 42;
      p.strokeStyle = `hsl(${hue} 30% ${tone}%)`;
      p.lineWidth = 0.65 + size * 0.55;
      p.beginPath();
      p.moveTo(0, 0);
      p.quadraticCurveTo(-lean * height * 0.22, -height * 0.65, 0, -height);
      p.stroke();
      p.translate(0, -height);
      p.scale(size, size * (0.42 + rand() * 0.55));
      p.rotate(rand() * 0.98 - 0.49);
      for (const angle of [-2.05, 0, 2.05]) {
        p.save();
        p.rotate(angle + rand() * 0.22);
        p.scale(1, 0.72 + rand() * 0.44);
        for (const sign of [-1, 1]) {
          p.save();
          p.scale(sign, 1);
          p.beginPath();
          p.moveTo(0, 0);
          p.bezierCurveTo(3, -2, 12, -8, 10, -14);
          p.bezierCurveTo(9, -18, 3, -18, 0, -13);
          p.closePath();
          const g = p.createLinearGradient(0, 0, 5, -17);
          g.addColorStop(0, `hsl(${hue + 13} 43% ${tone * 0.38}%)`);
          g.addColorStop(0.62, `hsl(${hue} 47% ${tone * (sign === 1 ? 1 : 0.72)}%)`);
          g.addColorStop(1, `hsl(${hue - 9} 44% ${tone * 1.21}%)`);
          p.fillStyle = g;
          p.fill();
          p.strokeStyle = "#c3d88130";
          p.lineWidth = 0.58;
          p.stroke();
          p.restore();
        }
        p.restore();
      }
      p.restore();
      const phase = rand() * tau;
      // Short stems are sheltered by the roots. Bake them into the floor
      // and reserve per-frame drawing for the tips exposed to the wind.
      if (height < 37 || x < 0) {
        c.save();
        c.translate(x, 203);
        c.rotate(lean);
        c.drawImage(leaf, 0, 0, 132, pixels, -33, -pixels / 2, 66, pixels / 2);
        c.restore();
      } else {
        const tip = document.createElement("canvas");
        tip.width = leaf.width;
        tip.height = pixels;
        tip.getContext("2d")!.drawImage(leaf, 0, 0);
        stems.push({ leaf: tip, x, lean, height, phase });
      }
    }
  }
  stems.sort((a, b) => b.height - a.height);
  return { surface, stems };
}
