import { duneGrains } from "./dune-motion";
import { darkOpeningScene, lightOpeningScene } from "./artwork-scenes";
import type { glyphBatch } from "./glyph-batch";

type Batch = ReturnType<typeof glyphBatch>;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function hash(n: number) {
  const v = Math.sin(n * 12.91 + 2.53) * 38476;
  return v - Math.floor(v);
}

// Interpolated noise gives neighbouring characters the same wind direction.
const noise = Float32Array.from({ length: 4096 }, (_, i) => hash(i));
function field(x: number, y: number) {
  const col = Math.floor(x),
    row = Math.floor(y);
  const i = col + row * 71;
  const a = ease(x - col),
    b = ease(y - row);
  return mix(
    mix(noise[i & 4095], noise[(i + 1) & 4095], a),
    mix(noise[(i + 71) & 4095], noise[(i + 72) & 4095], a),
    b,
  );
}

// Preserve the original glyphs and gradients at device resolution. Two different
// slopes frame the links, sharing a feathered valley along the bottom edge.
function duneFooter(shell: HTMLElement, schedule: () => void) {
  // Composite the two cached horizons by opacity, including during twilight.
  const layers = [document.createElement("canvas"), document.createElement("canvas")];
  for (const canvas of layers) {
    canvas.className = "dune-horizon";
    canvas.setAttribute("aria-hidden", "true");
  }
  shell.prepend(...layers);
  const plates = [new Image(), new Image()];
  let cache = "";
  const crops: { x: number; y: number; width: number; full: number; right: boolean }[] = [];
  for (const image of plates)
    image.onload = () => {
      cache = "";
      schedule();
    };
  function paint(w: number, height: number, dusk: number, amount: number) {
    if (!plates[0].src) {
      plates[0].src = lightOpeningScene.image;
      plates[1].src = darkOpeningScene.image;
    }
    layers[0].style.opacity = String(amount * (1 - dusk));
    layers[1].style.opacity = String(amount * dusk);
    const ratio = Math.min(devicePixelRatio, 2);
    const key = [w, height, ratio].join("/");
    if (key === cache) return;
    cache = key;
    crops.length = 0;
    layers.forEach((canvas, index) => {
      const plate = plates[index];
      if (!plate.naturalWidth) return;
      const ctx = canvas.getContext("2d")!;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.height = height + "px";
      ctx.scale(ratio, ratio);
      ctx.imageSmoothingQuality = "high";
      const mobile = w < 720;
      for (let side = mobile ? 1 : 0; side < 2; side++) {
        const right = side === 1;
        const width = mobile ? Math.max(w, height * 2.15) : Math.max(w * 0.66, height * 2.38);
        const full = Math.min((width * 686) / 1274, height * 1.46);
        const x = mobile ? (w - width) * 0.72 : right ? w - width : -width * 0.2;
        const y = height - full + (right ? 0 : height * 0.11);
        if (index === 0 || !plates[0].naturalWidth) crops.push({ x, y, width, full, right });
        ctx.save();
        if (right && !mobile) {
          const join = ctx.createLinearGradient(w * 0.44, 0, w * 0.525, 0);
          join.addColorStop(0, "transparent");
          join.addColorStop(1, "black");
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = join;
          ctx.fillRect(0, 0, w, height);
          ctx.globalCompositeOperation = "destination-over";
        }
        if (!right) {
          ctx.translate(width + 2 * x, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(plate, x, y, width, full);
        ctx.restore();
      }
      ctx.globalCompositeOperation = "destination-in";
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, "transparent");
      sky.addColorStop(0.36, "black");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, height);
      ctx.translate(w / 2, height * 0.38);
      ctx.scale(Math.min(w * 0.83, 460), height * 0.73);
      const mask = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      mask.addColorStop(0, "rgba(0,0,0,.035)");
      mask.addColorStop(0.4, "rgba(0,0,0,.105)");
      mask.addColorStop(1, "black");
      ctx.fillStyle = mask;
      ctx.fillRect(-w, -2, 2 * w, 4);
    });
  }
  return {
    paint,
    crops,
    dispose() {
      for (const image of plates) image.onload = null;
      layers.forEach((canvas) => canvas.remove());
    },
  };
}

// Build a continuous sky from the painted cloud in the upper left of the
// artwork sheet. Only the lighting is sampled here. The page draws glyphs.
function cloudLight(sheet: HTMLImageElement, width: number, height: number, scale: number) {
  const canvas = document.createElement("canvas");
  const padding = 3;
  canvas.width = Math.ceil((width + padding * 2) / 3);
  canvas.height = Math.ceil(height / 3);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(1 / 3, 1 / 3);
  ctx.translate(padding, 0);
  ctx.imageSmoothingQuality = "high";
  ctx.globalCompositeOperation = "multiply";
  function billow(x: number, base: number, span: number, rise: number, strength: number) {
    ctx.globalAlpha = strength;
    // Paint across the seam so the wind can keep moving in one direction.
    for (const centre of [x - width, x, x + width]) {
      if (centre + span / 2 < -padding || centre - span / 2 > width + padding) continue;
      ctx.drawImage(
        sheet,
        0,
        0,
        sheet.width * 0.325,
        sheet.height * 0.299,
        centre - span / 2,
        base - rise,
        span,
        rise,
      );
    }
  }
  // Low banks stretch out towards the horizon. Vary the updrafts along
  // each bank and let the outermost ones trail out of the composition.
  for (let i = 0, base = scale * 0.19; base < height + scale * 0.15; i++) {
    const seed = i * 27;
    const centre = width * (i % 2 ? 0.88 : 0.08) + scale * (hash(seed) - 0.5) * 0.2;
    const span = scale * (0.33 + 0.32 * hash(seed + 1));
    const rise = scale * (0.082 + 0.12 * hash(seed + 2)) * (1 - (0.42 * base) / height);
    for (let j = 0; j < 5; j++) {
      const n = seed + j * 4 + 3;
      const offset = j / 4 - 0.5;
      billow(
        centre + span * offset * 0.83,
        base + rise * 0.21 * hash(n),
        span * (0.27 + 0.35 * hash(n + 1)),
        rise * (0.52 + 0.65 * hash(n + 2)) * (1 - Math.abs(offset) * 1.35),
        0.56 + 0.38 * hash(n + 3),
      );
    }
    billow(
      width * 0.5 + (hash(seed + 25) - 0.5) * width * 0.3,
      base - rise * 0.57,
      span * 0.79,
      rise * 0.35,
      0.65,
    );
    base += scale * (0.19 + 0.19 * hash(seed + 24));
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  // Store one signed light value per texel so the animation never needs
  // to read or interpolate separate colour channels.
  const stride = canvas.width;
  const values = new Float32Array(stride * canvas.height);
  for (let i = 0; i < values.length; i++) values[i] = (pixels[i * 4 + 2] - pixels[i * 4]) / 120;
  return (x: number, y: number) => {
    const u = (x - Math.floor(x / width) * width + padding) / 3;
    const v = Math.max(0, y / 3);
    const col = Math.floor(u),
      row = Math.floor(v);
    const i = row * stride + col,
      j = i + stride;
    if (j + 1 >= values.length) return 0;
    return mix(mix(values[i], values[i + 1], u - col), mix(values[j], values[j + 1], u - col), v - row);
  };
}

export function duneSky(shell: HTMLElement, schedule: () => void) {
  const sheet = new Image();
  sheet.onload = schedule;
  let light: ReturnType<typeof cloudLight> | undefined;
  let skyWidth = 0,
    skyRows = 0;
  const landscape = duneFooter(shell, schedule);
  const footer = shell.querySelector(".folio-footer")!;
  const intro = shell.querySelector(".folio-introduction")!;
  function draw(
    batch: Batch,
    w: number,
    h: number,
    t: number,
    dusk: number,
    amount: number,
    offset: number,
    viewport: number,
    frame: Element,
  ) {
    if (!sheet.src) sheet.src = "/artwork/passage.webp";
    const compact = w < 930;
    // The canvas is only a viewport. Sample one page-sized scene, keeping the
    // lattice stable even when mobile browser controls change the visible height.
    function bounds(element: Element) {
      const r = element.getBoundingClientRect();
      return { top: r.top - offset, bottom: r.bottom - offset, height: r.height };
    }
    const page = bounds(shell);
    const base = bounds(footer);
    const step = Math.max(3.25, w / 438, Math.sqrt((w * Math.max(screen.height, viewport)) / 78000));
    const cols = Math.ceil(w / step);
    const line = step * 1.37;
    const height = Math.round(page.bottom - base.top);
    const horizon = base.top + height * 0.24;
    const skyHeight = horizon - page.top;
    landscape.paint(w, height, dusk, ease(amount));
    // Travel to the same cells we render at rest. A few long flights trace
    // each current; neighbouring glyphs gather locally as the current arrives.
    const box = amount < 1 ? frame.getBoundingClientRect() : null;
    const put: Batch["put"] = !box
      ? batch.put
      : (x, y, size, char, r, g, b, alpha, wash) => {
          const side = x < w / 2 ? -1 : 1;
          const worldY = y - page.top;
          const index = Math.floor(worldY / line) * 131 + Math.floor(x / step);
          const seed = noise[index & 4095];
          const lane = Math.floor(noise[(index + 517) & 4095] * 4);
          const fromY = box.top - offset + box.height * (0.18 + lane * 0.21);
          const fromX = side < 0 ? box.left : box.right;
          const distance = clamp(Math.hypot(x - fromX, y - fromY) / Math.max(w * 0.5, viewport));
          const arrival = 0.39 + 0.29 * distance + 0.29 * seed;
          const long = noise[(index + 1297) & 4095] < 0.075;
          const duration = long ? 0.37 : 0.16;
          const progress = (amount - arrival) / duration + 1;
          if (progress <= 0) return;
          if (progress >= 1) return batch.put(x, y, size, char, r, g, b, alpha, wash);
          const remaining = 1 - ease(progress);
          const arc = Math.sin(progress * Math.PI);
          const bend = (lane - 1.5) * 0.19 + seed * 0.12;
          const px =
            x + (long ? fromX - x : -side * (28 + seed * 60)) * remaining + side * arc * (long ? 62 : 10);
          const py =
            y + (long ? fromY - y : (seed - 0.5) * 56) * remaining + arc * (long ? box.height * bend : 9);
          const visibility = ease(progress * 5);
          batch.put(
            px,
            py,
            size * (1 + arc * (long ? 0.92 : 0.2)),
            char,
            r,
            g,
            b,
            visibility * mix(alpha, long ? 0.88 : alpha, arc),
            (wash ?? 0) * (1 - arc),
          );
        };
    // Feather the sky beneath the intro and the sand beneath the footer links.
    const areas = [bounds(intro), base];
    const veil = new Float32Array(cols);
    function shadeRow(y: number) {
      veil.fill(1);
      for (const r of areas) {
        const v = (y - r.top - r.height * 0.46) / (r.height * 0.55 + 82);
        if (Math.abs(v) > 1.6) continue;
        for (let i = 0; i < cols; i++) {
          const u = (i * step - w / 2) / (r === base ? Math.min(430, w * 0.69) : Math.min(570, w * 0.73));
          const d = u * u + v * v;
          const clear = r === base ? ease((y - r.bottom + 70) / 68) : 0;
          veil[i] *= mix(0.18 + 0.82 * ease((d - 0.08) / 1.2), 1, clear);
        }
      }
    }
    const wind = t * 0.04;
    const sunset = Math.sin(Math.PI * dusk) ** 3;
    const margin = Math.max(0, (w - 736) / 2);
    const radius = compact ? 34 : Math.min(89, margin * 0.255);
    const orbit = ease(2 * Math.min(dusk, 1 - dusk));
    const cx = mix(compact ? w * 0.36 : margin * 0.54, compact ? w * 0.5 : margin + radius * 1.3, orbit);
    const cy = page.top + (compact ? 51 + orbit * 110 : 185 + orbit * 100 - 55 * Math.sin(orbit * Math.PI));
    const moon = dusk > 0.5;
    const sunX = moon ? w - cx : cx;
    const first = Math.max(0, Math.floor(-page.top / line));
    const last = Math.ceil((Math.min(h, horizon) - page.top) / line);
    const scale = Math.min(1480, Math.max(670, w));
    if (sheet.naturalWidth && (skyWidth !== w || skyRows !== Math.ceil(skyHeight))) {
      skyWidth = w;
      skyRows = Math.ceil(skyHeight);
      light = cloudLight(sheet, w, skyRows, scale);
    }
    const starLight = ease((dusk - 0.38) * 2.1);
    const cloudWash = mix(0.16, 0.11, dusk);
    const cloudSize = step * mix(1.54, 1.46, dusk);
    for (let row = first; row < last; row++) {
      const worldY = (row + 0.5) * line;
      const y = page.top + worldY;
      const altitude = worldY / skyHeight;
      const haze = ease((horizon - y) / 150);
      // Shared advection keeps each bank intact. Only the wisps shear away.
      const drift = t * (9 + scale * 0.005) + 13 * Math.sin(t * 0.19 + worldY / scale);
      const dy = (y - cy) / radius;
      const visible = 1 - ease((orbit - 0.75) * 4);
      shadeRow(y);
      for (let col = 0; col < cols; col++) {
        const x = (col + 0.5) * step;
        const dx = (x - sunX) / radius;
        const d = Math.sqrt(dx * dx + dy * dy);
        const a = ((x - drift) / scale) * 8;
        const b = (worldY / scale) * 14;
        const curl = field(a - wind * 0.7, b);
        const filaments = field(a * 2.7 - wind * 2.6, b * 4.2);
        const u = x - drift + scale * 0.036 * (curl - 0.5);
        const v =
          worldY + scale * (0.04 * (field(a, b * 0.45 + wind * 0.32) - 0.5) + 0.008 * (filaments - 0.5));
        const core = light?.(u, v) ?? 0;
        const trail = light?.(u + scale * 0.044 * filaments, v - scale * 0.012 * curl) ?? 0;
        const tone = mix(core, trail, 0.21);
        // Break up the edges inside each drifting bank, leaving clear sky between them.
        const coverage = Math.abs(core) * 0.94 + Math.abs(trail) * 0.39;
        const density = clamp(coverage * (0.78 + curl * 0.24 + filaments * 0.2)) * haze;
        const seed = noise[(col + row * 131) & 4095];
        // Translucent cloud edges cross the disc. Dense banks shade it.
        if (d < 2.15 && visible > 0) {
          const limb = ease(((1 - d) * radius) / step + 0.5);
          const phase = moon ? ease(((Math.hypot(dx - 0.59, dy + 0.29) - 0.86) * radius) / step + 0.5) : 1;
          const face = limb * phase;
          const glow = ease((2.15 - d) / 1.25);
          const mottling = field(dx * 4.5, dy * 4.5) * 0.7 + field(dx * 13, dy * 13) * 0.3;
          const lightness = moon
            ? clamp(1 - d * 0.31 + 0.57 * (mottling - 0.5))
            : clamp(0.78 - 0.37 * dy - 0.24 * d + 0.18 * (mottling - 0.5));
          const intensity = face * (0.82 + 0.17 * lightness);
          const halo = glow * (moon ? 0.18 : 0.34) * (0.62 + seed * 0.38);
          put(
            x,
            y,
            step * 1.68,
            face > 0.4 ? ":+ox%#@"[Math.floor(lightness * 6.99)] : seed > 0.75 ? ":" : ".",
            moon ? mix(89, 222 + 33 * lightness, face) : 255,
            moon ? mix(141, 190 + 55 * lightness, face) : 84 + 113 * lightness,
            moon ? mix(217, 137 + 77 * lightness, face) : 18 + 57 * lightness,
            visible * mix(halo, 1, intensity) * (1 - 0.76 * density),
            0.19 + 0.06 * face,
          );
          if (density < 0.025) continue;
        }
        if (starLight > 0 && d > 1 && seed > 0.995 && density < 0.35) {
          put(
            x,
            y,
            seed > 0.999 ? 10 : 7,
            seed > 0.999 ? "+" : ".",
            240,
            224,
            188,
            starLight * veil[col] * haze * (0.48 + 0.18 * Math.sin(t + seed * 1731)),
          );
        }
        if (density < 0.025) continue;
        const rim = clamp(0.47 * ease((2.2 - d) / 1.4) - tone * 2.6 + altitude ** 4 * 0.48 + sunset * 0.7);
        const ink = clamp(0.66 * density + 0.09 * seed + 0.15 * filaments);
        // Keep a narrow silver lining at night without lighting the whole cloud.
        const opacity = veil[col] * mix(Math.sqrt(density), density, 0.34 + 0.18 * dusk)
          * (0.74 + 0.1 * seed - dusk * (0.18 - 0.28 * rim));
        put(
          x,
          y,
          cloudSize,
          "..:;~+ox#"[Math.floor(ink * 8.99)],
          mix(18 + 75 * dusk, 255 - 49 * dusk, rim),
          mix(111 + 46 * dusk, 143 + 79 * dusk, rim),
          mix(213 + 42 * dusk, 40 + 215 * dusk, rim),
          opacity,
          cloudWash,
        );
      }
    }
    if (base.top >= h) return;
    for (const crop of landscape.crops) {
      const scale = Math.min(1.25, crop.width / 675);
      for (const { trail, start, offset: spread, speed, size, shadow } of duneGrains) {
        const phase = (start + (t * speed) / trail.duration) % 1;
        const u = mix(trail.x, trail.right, phase);
        const x = crop.x + (crop.right ? u : 1 - u) * crop.width;
        if (x < 0 || x >= w || (landscape.crops.length > 1 && x > w / 2 !== crop.right)) continue;
        const y =
          base.top +
          crop.y +
          crop.full * (trail.y - trail.rise * phase + spread - Math.sin(phase * Math.PI) * 0.014);
        if (y < base.top || y > h) continue;
        const edge = ease((Math.abs(x - w / 2) - Math.min(w * 0.18, 145)) / Math.min(w * 0.2, 160));
        const gust = 0.65 + 0.35 * Math.sin(t * 0.66 - trail.x * 13) ** 2;
        const alpha = amount * edge * gust * Math.sin(phase * Math.PI) ** 2 * mix(0.65, 0.76, dusk);
        const lit = shadow ? dusk : 1;
        batch.put(
          x,
          y,
          size * scale,
          " ",
          173 + 82 * lit,
          90 + 155 * lit - 14 * dusk,
          34 + 180 * lit - 42 * dusk,
          alpha,
        );
      }
    }
  }
  return {
    draw,
    dispose() {
      sheet.onload = null;
      landscape.dispose();
    },
  };
}
