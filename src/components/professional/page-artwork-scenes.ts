import { fireflyShift } from "./grove-transition";
import { createPondSwim } from "./artwork-pond";

export type ArtworkViewport = {
  width: number; height: number; scroll: number; pageHeight: number;
  contourWidth: number; dark: boolean;
};
export type ArtworkPointer = { x: number; y: number };
export type PageScene = {
  draw: (ctx: CanvasRenderingContext2D, view: ArtworkViewport, time: number, opacity: number) => void;
  dispose?: () => void;
  press?: (control: HTMLElement) => void;
  brush?: (pointer: ArtworkPointer, time: number) => void;
};

export async function loadArtworkImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function noise(seed: number) {
  const value = Math.sin(seed * 127.1 + 78.23) * 43758.5453;
  return value - Math.floor(value);
}

export function makePagePond(images: HTMLImageElement[], view: ArtworkViewport): PageScene {
  const scale = view.width < 800 ? .58 : 1;
  // The schools live in viewport space while the content scrolls over them.
  // The wakes can still reach under the outer edges of the cards.
  const laneWidth = view.width / 2;
  const reach = view.height;
  const lanes = [0, 1].map(lane => {
    const swim = createPondSwim(laneWidth / scale, reach / scale, {
      lane, spacing: 345 / scale, rippleColumns: Math.ceil(laneWidth / 6),
    });
    const wake = document.createElement("canvas");
    wake.width = swim.normals.width;
    wake.height = swim.normals.height;
    const brush = wake.getContext("2d")!;
    return { swim, wake, brush, water: brush.createImageData(wake.width, wake.height) };
  });

  return { draw(ctx, bounds, time, opacity) {
    for (const [lane, { swim, wake, brush, water }] of lanes.entries()) {
      const left = lane ? bounds.width - laneWidth : 0;
      ctx.save();
      ctx.translate(left, 0);
      ctx.scale(scale, scale);
      ctx.shadowColor = "#00243260";
      ctx.shadowOffsetX = 4 * scale;
      ctx.shadowOffsetY = 8 * scale;
      ctx.shadowBlur = 5 * scale;
      swim.draw(ctx, images, time * .82, opacity);
      ctx.restore();

      const normals = swim.normals.data;
      const pixels = water.data;
      for (let i = 0; i < pixels.length; i += 4) {
        const slope = (normals[i] - 128) * .48 + (normals[i + 1] - 128) * .88;
        const crest = slope > 0;
        pixels[i] = crest ? 155 : 44;
        pixels[i + 1] = crest ? 226 : 127;
        pixels[i + 2] = crest ? 241 : 166;
        pixels[i + 3] = Math.min(100, Math.abs(slope) * (crest && !bounds.dark ? 1.4 : 2.7));
      }
      brush.putImageData(water, 0, 0);
      ctx.globalAlpha = opacity;
      ctx.drawImage(wake, left, 0, laneWidth, bounds.height);
      ctx.globalAlpha = 1;
    }
  } };
}

export function makePageFireflies(): PageScene {
  const flies = Array.from({ length: 102 }, (_, i) => ({
    x: noise(i), y: noise(i + 71), depth: noise(i + 140), timing: noise(i + 215),
  }));
  const lantern = document.createElement("canvas");
  lantern.width = lantern.height = 48;
  const brush = lantern.getContext("2d")!;
  const glow = brush.createRadialGradient(24, 24, 0, 24, 24, 24);
  glow.addColorStop(0, "#fff9bc");
  glow.addColorStop(.19, "#e6d964bd");
  glow.addColorStop(.49, "#cfb73136");
  glow.addColorStop(1, "#cfb73100");
  brush.fillStyle = glow;
  brush.fillRect(0, 0, 48, 48);

  return { draw(ctx, view, time, opacity) {
    const changing = !!ctx.canvas.style.viewTransitionName;
    for (const fly of flies) {
      const clock = time / (2.7 + fly.timing * 2.6) + fly.timing * 7;
      const age = clock % 1 - (.12 + .43 * noise(Math.floor(clock) + fly.timing * 106));
      const resting = age < 0 || age > .4;
      if (resting && !changing) continue;
      const flash = resting ? 0 : (1 - Math.exp(-age * 95)) * Math.exp(-age * 6.4) * (1 - (age / .4) ** 2);
      const phase = time * (.23 + fly.depth * .26) + fly.timing * 24;
      const drift = 21 + fly.depth * 60;
      const x = fly.x * view.width + drift * (Math.sin(phase) + .24 * Math.sin(phase * 2.3));
      const y = fly.y * view.height + drift * (.7 * Math.cos(phase * .72) + .25 * Math.sin(phase * 1.6));
      const shift = fireflyShift(ctx.canvas, fly, x, y, fly.timing * 24, flash);
      if (resting && !shift?.leading) continue;
      const strength = shift?.strength ?? 0;
      const size = (5 + 12 * fly.depth ** 2) * (1 + strength);
      const px = x + (shift?.dx ?? 0), py = y + (shift?.dy ?? 0);
      ctx.globalAlpha = Math.min(1, opacity * (flash * (1 + .65 * fly.depth) + (shift?.leading ? .52 * strength : 0)));
      ctx.drawImage(lantern, px - size, py - size, size * 2, size * 2);
      ctx.fillStyle = view.dark ? "#fff5b1" : "#806300";
      ctx.beginPath();
      ctx.arc(px, py, 1 + 1.25 * fly.depth, 0, Math.PI * 2);
      ctx.fill();
    }
  } };
}

export async function loadContourPoints() {
  return Promise.all(["orbit-contours.svg", "orbit-contours-lower.svg"].map(async (file, side) => {
    const response = await fetch(`/textures/${file}`);
    if (!response.ok) throw new Error("Contour texture unavailable");
    const svg = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
    return [...svg.querySelectorAll("path")].flatMap((path, index) => {
      if (index % 2 !== 0 || index > 18) return [];
      const length = path.getTotalLength();
      const count = Math.ceil(length / 28);
      return Array.from({ length: count }, (_, i) => {
        const point = path.getPointAtLength(length * (i + .16 + noise(index + i * 13 + side) * .68) / count);
        return { x: point.x / 640, y: (point.y + (side ? 160 : 0)) / 3200 };
      }).filter(({ x, y }) => x > .06 && x < .86 && y > .025 && y < .985);
    });
  }));
}
