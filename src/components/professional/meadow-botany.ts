import { randomStream, tau } from "./grove-botany";

type Pen = CanvasRenderingContext2D;
function sprite(size: number, paint: (c: Pen) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.translate(size / 2, size / 2);
  paint(c);
  return canvas;
}

// Project petals around a tilted receptacle. The near lip can obscure the
// stamens, while far petals show their darker basal markings.
function flower(kind: number, seed: number, dark: boolean) {
  const rng = randomStream(8291 + seed * 147 + kind * 51);
  const poppy = kind === 0,
    daisy = kind === 1;
  const tilt = [0.22, 0.68, 0.4, 0.85, 0.31, 0.54, 0.74, 0.46][seed];
  const facing = Math.sqrt(1 - tilt * tilt);
  const bowl = poppy ? 0.13 + facing * 0.62 : 0.09 + rng() * 0.24;
  const count = poppy ? 4 : daisy ? 16 + Math.floor(rng() * 9) : 14;
  const start = rng() * tau;
  const petals = Array.from({ length: count }, (_, i) => {
    const angle = start + ((i + (rng() - 0.5) * 0.15) * tau) / count;
    return {
      a: angle,
      depth: Math.sin(angle),
      length: 0.82 + rng() * 0.17,
      curl: rng() - 0.5,
      fold: rng() * tau,
    };
  }).sort((a, b) => a.depth - b.depth);
  const img = sprite(216, (c) => {
    c.translate(0, 25);
    function ray({ a, depth, length, curl, fold }: (typeof petals)[number]) {
      const near = depth > 0;
      const wide = poppy ? 1.19 : daisy ? 0.135 : 0.24;
      const span = (poppy ? 0.9 : 1) * length;
      const radius = span * Math.sqrt(1 - bowl * bowl * 0.41);
      const project = (u: number, v: number) => {
        const angle = a + wide * u * (1.05 - 0.17 * v) + curl * 0.21 * v;
        const rim = poppy
          ? 0.024 * Math.sin(10 * u + fold) + 0.013 * Math.sin(24 * u + fold)
          : daisy
            ? -0.06 * Math.abs(u)
            : -0.1 * Math.abs(Math.sin(u * 7.8));
        const d = v * (radius * (1 - 0.13 * Math.pow(u, 4)) + rim * v * v);
        const z =
          span *
          (bowl * v * (0.65 + 0.35 * v) +
            v * v * (curl * 0.24 + 0.04 * u * u + 0.024 * Math.sin(u * 8 + fold)));
        return [Math.cos(angle) * d * 94, (Math.sin(angle) * d * tilt - z * facing) * 94] as const;
      };
      c.save();
      c.beginPath();
      c.moveTo(0, 0);
      for (let i = 1; i <= 10; i++) c.lineTo(...project(-1, i / 10));
      for (let i = 1; i <= 52; i++) c.lineTo(...project(i / 26 - 1, 1));
      for (let i = 9; i >= 0; i--) c.lineTo(...project(1, i / 10));
      c.closePath();
      c.clip();
      const [x, y] = project(0, 1);
      const g = c.createLinearGradient(0, 0, x, y);
      const colors = poppy
        ? near
          ? ["#621020", "#ad1621", "#de3224", "#f56643"]
          : ["#281521", "#871126", seed % 3 ? "#e32920" : "#cb1929", dark ? "#ff9167" : "#ff784d"]
        : daisy
          ? ["#79643d", "#b9ae8e", "#f5eed8", "#fffef5"]
          : ["#31204d", "#423389", "#637fcc", "#b0c6fb"];
      colors.forEach((color, i) => g.addColorStop([0, 0.24, 0.69, 1][i], color));
      c.fillStyle = g;
      c.fillRect(-108, -133, 216, 216);
      // Narrow curved ridges catch light along the length of each petal.
      const n = poppy ? 92 : 12;
      for (let j = 0; j < n; j++) {
        const u = (j * 2) / n - 1;
        const lit = Math.sin(u * 11 + fold) + 0.53 * Math.sin(u * 23 + fold) + rng() * 0.6;
        c.strokeStyle = lit > 0.4 ? "#ffefc727" : "#400b2b20";
        c.lineWidth = 0.7 + rng() * 1.5;
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(...project(u, 0.46), ...project(u, 1));
        c.stroke();
      }
      c.restore();
    }
    // For an open flower the center sits above the whole ring of petals.
    const visibleLip = poppy && tilt < 0.58;
    for (const petal of petals) if (!visibleLip || petal.depth <= 0) ray(petal);
    c.save();
    c.translate(0, -facing * (poppy ? 28 : 10));
    c.scale(1, 0.44 + 0.56 * tilt);
    for (let i = 0; i < 290; i++) {
      const a = i * 2.39996,
        d = Math.sqrt(1 - i / 290) * (daisy ? 21 : 24);
      const x = d * Math.cos(a),
        y = d * Math.sin(a);
      if (!daisy && d > 16) {
        c.strokeStyle = poppy ? "#361625" : "#bcb6ee";
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(x * 0.46, y * 0.46);
        c.lineTo(x, y);
        c.stroke();
      }
      c.fillStyle = daisy
        ? `hsl(${39 - y * 0.6} 89% ${57 + rng() * 16 - d - y * 0.61}%)`
        : poppy
          ? d < 9
            ? "#99a057"
            : rng() < 0.86
              ? "#281726"
              : "#865438"
          : rng() < 0.67
            ? "#302254"
            : "#cfc6ff";
      c.beginPath();
      c.arc(x, y, 1.1 + rng() * 1.9, 0, tau);
      c.fill();
    }
    c.restore();
    if (visibleLip) for (const petal of petals) if (petal.depth > 0) ray(petal);
  });
  return sprite(80, (c) => {
    c.imageSmoothingQuality = "high";
    c.drawImage(img, -40, -40, 80, 80);
  });
}

function frond(seed: number, dark: boolean) {
  const rng = randomStream(7000 + seed);
  return sprite(112, (c) => {
    c.translate(-54, 0);
    const arc = (t: number) => t * t * (seed % 2 ? 28 : -27);
    c.strokeStyle = dark ? "#8f9d62" : "#778849";
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(55, 0, 108, arc(1));
    c.stroke();
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1,
        t = (i + 2) / 22;
      c.save();
      c.translate(108 * t, arc(t));
      c.rotate(Math.atan2(2 * t * arc(1), 108) + side * (0.46 + rng() * 0.49));
      c.scale(0.48 + Math.sin(t * 3.14) * 0.51, side);
      c.fillStyle = side > 0 ? "#4d693d" : dark ? "#819655" : "#829452";
      c.fill(new Path2D("M0 0 Q8 -3 11 -6 L10 -2 L20 -5 L17 -2 Q24 -2 31 1 Q19 4 12 2 L13 5 Z"));
      c.restore();
    }
  });
}

export function meadowPalette(dark: boolean) {
  const flowers = [0, 1, 2].map((kind) => Array.from({ length: 8 }, (_, i) => flower(kind, i, dark)));
  const petals = [0, 1, 2].map((kind) =>
    sprite(128, (c) => {
      const light = c.createLinearGradient(0, 45, 0, -45);
      if (kind) c.scale(0.34, 1);
      light.addColorStop(0, ["#87131a", "#b3a178", "#464188"][kind]);
      light.addColorStop(1, ["#ec5232", "#fff7de", "#869eee"][kind]);
      c.fillStyle = light;
      c.fill(new Path2D("M -8 45 Q-66 -23 -42 -34 Q-15 -48 0 -39 Q46 -55 50 -17 Q33 31 -8 45"));
    }),
  );
  // Lobed poppy foliage, shorter toothed daisy leaves and narrow chicory leaves.
  const leaves = [
    "M0 0 Q24 -1 42 -13 L35 -4 L61 -13 L53 -4 Q78 -9 100 9 Q81 5 66 9 L69 5 L49 9 L52 4 L27 6 L32 2 Z",
    "M0 0 Q18 0 43 -6 L45 -4 L63 -8 L63 -6 Q84 -6 100 10 Q74 12 55 6 L55 8 Q28 1 0 0",
    "M0 0 Q47 -19 100 9 Q56 3 42 5 Z",
  ].map((d, index) =>
    sprite(96, (c) => {
      c.translate(-46, 0);
      c.scale(0.92, 1);
      const blade = new Path2D(d);
      const shade = c.createLinearGradient(0, -10, 0, 9);
      shade.addColorStop(0, dark ? "#97ad63" : "#889650");
      shade.addColorStop(0.55, index === 2 ? "#557453" : "#627b3e");
      shade.addColorStop(1, "#2a4528");
      c.fillStyle = shade;
      c.fill(blade);
      c.clip(blade);
      c.strokeStyle = "#d5da8b88";
      c.stroke(new Path2D("M0 0 Q56 -5 100 9"));
    }),
  );
  return {
    flowers,
    petals,
    leaves,
    fronds: Array.from({ length: 4 }, (_, i) => frond(i, dark)),
  };
}

export function blossom(
  c: Pen,
  palette: ReturnType<typeof meadowPalette>,
  kind: number,
  r: number,
  phase: number,
  open: number,
) {
  const spread = Math.sin(open * Math.PI * 0.5);
  if (open < 0.73) {
    const green = c.createLinearGradient(-r * 0.27, 0, r * 0.27, 0);
    green.addColorStop(0, "#293923");
    green.addColorStop(0.61, "#879257");
    green.addColorStop(1, "#41542b");
    c.fillStyle = green;
    c.beginPath();
    c.ellipse(0, -r * 0.32, r * 0.24, r * 0.41, -0.16, 0, tau);
    c.fill();
  }
  if (!open) return;
  c.globalAlpha *= Math.min(1, open * 5);
  c.scale(0.32 + 0.68 * spread, 0.55 + 0.45 * spread);
  c.imageSmoothingQuality = "medium";
  const size = r * 2.58;
  c.drawImage(
    palette.flowers[kind][Math.floor(phase * 13) % 8],
    -size * 0.5,
    (-size * 133) / 216,
    size,
    size,
  );
}

// One side of a butterfly, with the forewing overlapping the scalloped hindwing.
export function wing(blue: boolean, dark: boolean) {
  return sprite(256, (c) => {
    c.translate(-108, 0);
    const rng = randomStream(blue ? 386 : 373);
    for (const rear of [true, false]) {
      c.save();
      const path = new Path2D(
        rear
          ? "M3 0 Q92 -43 138 21 C170 49 135 94 114 92 Q105 109 90 101 Q76 118 63 105 Q44 115 34 91 Q16 85 3 0"
          : "M0 8 C8 -32 69 -99 181 -117 Q212 -121 197 -84 C181 -36 154 -4 123 12 Q48 26 0 8",
      );
      c.fillStyle = "#201c19";
      c.fill(path);
      c.clip(path);
      const g = c.createRadialGradient(16, 6, 3, 18, 0, rear ? 111 : 170);
      const tones = blue
        ? ["#252438", "#3472a9", "#78b7e1", "#243557", "#171723"]
        : ["#54260e", dark ? "#b54411" : "#d45012", "#ffad31", "#cd5514", "#201b18"];
      tones.forEach((v, i) => g.addColorStop([0, 0.24, 0.59, 0.8, 1][i], v));
      c.fillStyle = g;
      c.fillRect(0, -128, 220, 256);
      c.strokeStyle = "#201a1a";
      c.lineWidth = rear ? 19 : 25;
      c.stroke(path);
      for (let i = 0; i < 10; i++) {
        const a = rear ? 0.13 + i * 0.134 : -1.15 + i * 0.14;
        const x = Math.cos(a) * 228,
          y = Math.sin(a) * 215;
        c.beginPath();
        c.moveTo(0, 2);
        c.quadraticCurveTo(x * 0.38 + 22, y * 0.28, x, y);
        c.lineWidth = blue ? 1.55 : 3.3;
        c.strokeStyle = blue ? "#151f3880" : "#281b17";
        c.stroke();
      }
      if (!rear) {
        c.fillStyle = blue ? "#c7ebf5" : "#ffd994";
        for (const [x, y, r] of [
          [125, -76, 8],
          [144, -67, 6],
          [155, -56, 5],
          [165, -83, 4],
          [179, -96, 3],
        ]) {
          c.beginPath();
          c.ellipse(x, y, r * 1.5, r, -0.49, 0, tau);
          c.fill();
        }
      } else {
        for (let k = 0; k < 6; k++) {
          const a = 0.32 + k * 0.197;
          const x = 128 * Math.cos(a),
            y = 94 * Math.sin(a);
          c.fillStyle = "#17141a";
          c.beginPath();
          c.ellipse(x, y, 9, 7, a, 0, tau);
          c.fill();
          c.fillStyle = blue ? "#9bcced" : "#ffb554";
          c.beginPath();
          c.arc(x - 1, y - 2, 3.2, 0, tau);
          c.fill();
        }
      }
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(85, -56, 112, -40);
      c.quadraticCurveTo(125, -20, 25, 0);
      c.stroke();
      for (let i = 0; i < 1100; i++) {
        c.fillStyle = rng() > 0.5 ? "#00000024" : "#fff4d526";
        c.fillRect(rng() * 210, rng() * 247 - 122, 1.4, 1.65);
      }
      for (let i = 0; i < 10; i++) {
        const t = i / 10;
        const x = rear ? 43 + t * 99 : 114 + 78 * Math.sin(t * 1.62);
        const y = rear ? 91 + 9 * Math.sin(5 * t) - 58 * t ** 4 : 6 - t * 120;
        c.fillStyle = "#fff3d5";
        c.beginPath();
        c.ellipse(x, y, 2 + rng() * 2, 2 + rng() * 3, t, 0, tau);
        c.fill();
      }
      c.restore();
    }
  });
}

export function butterfly(c: Pen, plate: HTMLCanvasElement, size: number, beat: number, bank: number) {
  c.save();
  c.scale(size / 215, size / 215);
  for (const side of [-1, 1]) {
    c.save();
    const angle = 0.13 + beat * 1.16 + side * bank;
    c.globalAlpha *= 0.99 - 0.17 * beat + side * bank * 0.08;
    c.rotate(side * (beat - 0.4) * 0.095);
    c.transform(side * Math.cos(angle), -0.14 * Math.sin(angle), 0, 1, 0, 0);
    c.drawImage(plate, -20, -128);
    c.restore();
  }
  c.strokeStyle = "#292319";
  c.lineWidth = 3;
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, -33);
    c.quadraticCurveTo(side * 5, -64, side * 33, -84);
    c.stroke();
    c.fillStyle = "#312719";
    c.beginPath();
    c.arc(side * 33, -84, 3, 0, tau);
    c.fill();
  }
  for (const side of [-1, 1]) {
    c.strokeStyle = "#31261d";
    c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(0, -16 + i * 8);
      c.lineTo(side * (15 + i * 3), -30 + i * 25);
      c.lineTo(side * (28 + i * 3), -23 + i * 27);
      c.stroke();
    }
  }
  const body = c.createLinearGradient(-10, 0, 10, 0);
  body.addColorStop(0, "#121418");
  body.addColorStop(0.4, "#635947");
  body.addColorStop(1, "#191715");
  c.fillStyle = body;
  c.beginPath();
  c.arc(0, -39, 10, 0, tau);
  c.fill();
  c.beginPath();
  c.ellipse(0, 8, 9, 54, 0, 0, tau);
  c.fill();
  c.fillStyle = "#675438";
  c.beginPath();
  c.ellipse(-2, -17, 5, 18, 0, 0, tau);
  c.fill();
  c.restore();
}
