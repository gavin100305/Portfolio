export function pondSpill(width: number, height: number, x: number, y: number, level: number) {
  const distance = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  const progress = Math.max(0, (level - .045) / .955);
  const radius = (distance + 90) * (1 - (1 - progress) ** 1.6);
  const fall = Math.sin(progress * Math.PI) * Math.min(height * .28, radius * .6);
  const roughness = Math.min(radius * .22, 105) * (1 - progress);
  return { x, y: y + fall, radius, roughness };
}

export type PondSpill = ReturnType<typeof pondSpill>;

function waveEdge(angle: number, time: number) {
  return Math.sin(5 * angle + time) + .48 * Math.sin(13 * angle - 2 * time)
    + .28 * Math.cos(21 * angle + time);
}

// Keep the receding artwork just inside the leading edge of the splash.
export function drainMask(spill: PondSpill, rect: DOMRect, time: number) {
  const { x, y, radius, roughness } = spill;
  const points = ["0 0", "100% 0", "100% 100%", "0 100%", "0 0"];
  const inset = Math.min(radius, 8 + roughness * .5);
  for (let i = 0; i <= 128; i++) {
    const angle = 2 * Math.PI * i / 128;
    const reach = Math.max(0, radius - inset + waveEdge(angle, time) * roughness);
    const left = x - rect.left + Math.cos(angle) * reach;
    const top = y - rect.top + Math.sin(angle) * reach;
    points.push(`${left.toFixed(1)}px ${top.toFixed(1)}px`);
  }
  return `polygon(evenodd, ${points.join(",")})`;
}

export function spillPath(spill: PondSpill, time: number) {
  const path = new Path2D();
  const { x, y, radius, roughness } = spill;
  for (let i = 0; i < 256; i++) {
    const angle = 2 * Math.PI * i / 256;
    const reach = radius + waveEdge(angle, time) * roughness;
    path.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  path.closePath();
  return path;
}
