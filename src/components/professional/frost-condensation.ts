import { randomStream, tau } from "./grove-botany";

type Pen = CanvasRenderingContext2D;
type Drop = { x: number; y: number; radius: number; born: number; slide: number };
const clamp = (v: number) => Math.min(1, Math.max(0, v));

// Only pixels touched by the brush need a thaw clock. The original ice
// remains intact so even the finest crystals return to their exact positions.
export function condensation(width: number, height: number, ratio: number, seed: number) {
  const rand = randomStream(seed + 937);
  const drops: Drop[] = [];
  let warmth: Float32Array | undefined;
  let active: Uint32Array | undefined;
  let count = 0;
  function wipe(x: number, y: number, r: number, time: number, angle: number, visible: Uint32Array) {
    const cx = x * ratio,
      cy = y * ratio,
      R = r * ratio;
    if (cx < -R || cy < -R || cx > width + R || cy > height + R) return;
    warmth ??= new Float32Array(width * height);
    active ??= new Uint32Array(width * height);
    let wet = false;
    for (let j = Math.max(0, Math.floor(cy - R)); j < Math.min(height, cy + R); j++) {
      for (let k = Math.max(0, Math.floor(cx - R)); k < Math.min(width, cx + R); k++) {
        const i = j * width + k;
        if (!(visible[i] >>> 24) && !warmth[i]) continue;
        const d = ((k - cx) ** 2 + (j - cy) ** 2) / (R * R);
        if (d >= 1) continue;
        if (!warmth[i]) active[count++] = i;
        // The cooler perimeter crystallises first. Small variations follow
        // the existing grain rather than a uniformly shrinking circle.
        const grain = (Math.imul(i, 2654435761) >>> 24) / 255;
        const end = time + (0.3 + 7.4 * (1 - d ** 1.65)) * (0.93 + grain * 0.14);
        warmth[i] = Math.max(warmth[i], end);
        if (visible[i] >>> 24 > 28) wet = true;
      }
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const b = drops[i];
      if (Math.hypot(b.x - x, b.y - y) < r * 0.78) drops.splice(i, 1);
    }
    if (!wet) return;
    for (const sign of [-1, 1]) {
      if (rand() > 0.26) continue;
      const a = angle + sign * (Math.PI * 0.5 + rand() * 0.64);
      const offset = r * (0.71 + rand() * 0.24);
      const px = x + Math.cos(a) * offset,
        py = y + Math.sin(a) * offset;
      if (px < 0 || py < 0 || px * ratio >= width || py * ratio >= height) continue;
      const radius = 0.72 + rand() ** 2 * 2.24;
      if (drops.some((b) => Math.hypot(b.x - px, b.y - py) < b.radius + radius + 1)) continue;
      drops.push({ x: px, y: py, born: time, radius, slide: radius > 2 ? rand() * 6 : 0 });
      if (radius > 1.65)
        drops.push({ x: px + radius + 1.8, y: py - 1.6, born: time, radius: 0.62, slide: 0 });
      while (drops.length > 100) drops.shift();
    }
  }
  function freeze(time: number, visible: Uint32Array, original: Uint32Array, arrival: Uint8Array) {
    if (!active || !warmth || !count) return false;
    for (let j = count - 1; j >= 0; j--) {
      const i = active[j];
      const remaining = warmth[i] - time;
      if (remaining <= 0) {
        visible[i] = original[i];
        warmth[i] = 0;
        active[j] = active[--count];
      } else {
        const fade = clamp(1 - remaining / (1.2 + 0.018 * (180 - arrival[i])));
        visible[i] = (original[i] & 0xffffff) | (((original[i] >>> 24) * fade * fade) << 24);
      }
    }
    return true;
  }
  function beads(c: Pen, time: number, dark: boolean, flipX: number, flipY: number) {
    if (!drops.length) return;
    c.save();
    const alpha = c.globalAlpha;
    for (let i = drops.length - 1; i >= 0; i--) {
      const b = drops[i],
        age = time - b.born;
      if (age >= 4.3) {
        drops.splice(i, 1);
        continue;
      }
      const r = b.radius * (0.4 + 0.6 * clamp(age * 3));
      const x = b.x,
        y = b.y + flipY * b.slide * clamp((age - 0.7) * 0.47) ** 2;
      c.globalAlpha = alpha * clamp(age * 7) * clamp((4.3 - age) * 0.55);
      const g = c.createLinearGradient(x - r * flipX, y - r * flipY, x + r * flipX, y + r * flipY);
      g.addColorStop(0, dark ? "#f0fcff" : "#4d7593");
      g.addColorStop(0.4, dark ? "#263e5780" : "#cbe5f686");
      g.addColorStop(0.78, dark ? "#b1ddffbb" : "#FFFFFF");
      g.addColorStop(1, "#496e92");
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(x, y, r, r * 1.12, 0, 0, tau);
      c.fill();
      if (!dark) {
        c.strokeStyle = "#386581a0";
        c.lineWidth = 0.55;
        c.stroke();
      }
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(x - r * 0.32 * flipX, y - r * 0.42 * flipY, r * 0.26, 0, tau);
      c.fill();
    }
    c.restore();
  }
  return { wipe, freeze, beads };
}
