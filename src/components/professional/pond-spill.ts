function smooth(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function pondSpill(width: number, height: number, rect: DOMRect, impact: number, level: number) {
  const fill = smooth(.11, 1, level);
  const surface = height + 16 - (height + 42) * fill;
  const bottom = Math.min(height, rect.bottom - 2);
  const flow = smooth(.036, .19, level) * (1 - smooth(.54, .79, level));
  const head = bottom + (height + 32 - bottom) * Math.min(1, Math.max(0, (level - .035) / .108)) ** 2;
  return { width, height, surface, bottom, head, flow, left: rect.left, span: rect.width, impact };
}

export type PondSpill = ReturnType<typeof pondSpill>;

// As the pond empties, the surface tilts towards the breach and sloshes back.
export function drainMask(rect: DOMRect, level: number, impact: number, time: number) {
  if (level >= .795) return "inset(100%)";
  const drained = smooth(.036, .795, level);
  const height = rect.height;
  const points = [];
  for (let i = 0; i <= 64; i++) {
    const x = i / 64;
    const slope = Math.sin(time * 2.4) * (x - .5) * 13;
    const drawdown = Math.exp(-25 * (x - impact) ** 2) * 9;
    const wave = 3 * Math.sin(x * 15 - time * 3.2) + 1.4 * Math.sin(x * 28 + time * 4);
    const y = drained * (height + 24) - 12 + (slope + wave + drawdown) * Math.sin(Math.PI * drained);
    points.push(`${x * 100}% ${Math.min(height, y).toFixed(2)}px`);
  }
  return `polygon(${points.join(",")},100% 100%,0 100%)`;
}

export function spillPath(spill: PondSpill, time: number) {
  const { width, height, surface, head, bottom, flow, span, left, impact } = spill;
  const path = new Path2D();
  for (let x = 0; x <= width + 6; x += 6) {
    path.lineTo(x, surface + 5 * Math.sin(x * .013 + time * 1.6) + 3 * Math.sin(x * .027 - time * 2));
  }
  path.lineTo(width, height + 32);
  path.lineTo(0, height + 32);
  path.closePath();
  if (flow > 0) {
    for (const side of [-1, 0, 1]) {
      const stream = new Path2D();
      for (let i = 0; i <= 64; i++) {
        const fraction = i <= 32 ? i / 32 : (64 - i) / 32;
        const down = (head - bottom) * fraction;
        const center = left + span * (side ? .5 + side * .4 : impact);
        const drift = side * Math.sqrt(down) * 4 + Math.sin(down * .03 - time * 3) * 5;
        const breadth = span * flow * (side ? .053 : .12) / Math.sqrt(1 + down / 210);
        stream.lineTo(center + drift + (i <= 32 ? breadth : -breadth), bottom + down);
      }
      stream.closePath();
      path.addPath(stream);
    }
  }
  return path;
}
