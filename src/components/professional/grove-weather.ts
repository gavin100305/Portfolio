import { randomStream, tau } from "./grove-botany";

type Pen = CanvasRenderingContext2D;

// Keep the background clear. Modulate only the wood and foliage already
// painted into the foreground canvas, using the same wind as the branches.
export function canopyLight(
  ctx: Pen,
  width: number,
  top: number,
  bottom: number,
  dark: boolean,
  time: number,
  wind: (y: number) => number,
) {
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  const span = Math.max(90, (width - 740) / 2);
  const radius = Math.min(215, span * 0.64);
  for (let i = Math.floor((top - radius) / 218); i * 218 < bottom + radius; i++) {
    const y = i * 218 + 30 * Math.sin(time * 0.34 + i);
    const inset = span * (0.49 + 0.24 * Math.sin(i * 4.73 + time * 0.25)) + wind(y) * 15;
    const x = i % 2 === 0 ? inset : width - inset;
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, dark ? "#e4e9cc0e" : "#fff1bc22");
    light.addColorStop(1, dark ? "#e4e9cc00" : "#fff1bc00");
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  ctx.restore();
}

export function pollenField() {
  const random = randomStream(8105);
  const pollen = Array.from({ length: 68 }, () => ({
    x: random(),
    y: random(),
    phase: random() * tau,
    size: 0.45 + random() * 0.85,
  }));
  return (
    ctx: Pen,
    width: number,
    top: number,
    bottom: number,
    time: number,
    wind: (y: number) => number,
  ) => {
    const reach = Math.max(width * 0.1, (width - 780) * 0.46);
    ctx.save();
    for (const p of pollen) {
      const y = ((p.y * 2600 + time * (4 + p.size * 4) - (top % 2600) + 2600) % 2600) + top;
      if (y > bottom) continue;
      const x =
        (p.phase < Math.PI ? 0 : width) +
        (p.phase < Math.PI ? 1 : -1) * p.x * reach +
        24 * Math.sin(time * 0.58 + p.phase) +
        11 * wind(y);
      ctx.fillStyle = "#896c41";
      ctx.globalAlpha = 0.09 + 0.23 * (0.5 + 0.5 * Math.sin(time * 1.24 + p.phase));
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  };
}

export function dew(ctx: Pen, x: number, y: number, r: number, stretch: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r * stretch);
  const body = ctx.createRadialGradient(-0.35, -0.4, 0.02, 0, 0, 1);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.33, "#d8faff88");
  body.addColorStop(0.72, "#28534580");
  body.addColorStop(1, "#cffffdd9");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, tau);
  ctx.fill();
  ctx.restore();
}
