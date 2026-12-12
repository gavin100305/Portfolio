export function pondSpill(width: number, height: number, x: number, y: number, level: number) {
  const travel = Math.min(1, level / .26);
  const spread = Math.max(0, (level - .24) / .76);
  const bottom = height + 38;
  const head = y + (bottom - y) * travel ** 1.45;
  const spreadRadius = (Math.max(x, width - x) + 90) * Math.min(1, spread * 2.7);
  const poolDepth = (height * 1.1 + 110) * spread ** 1.18;
  const throat = Math.min(44, width * .065);
  return { x, y, bottom, head, spreadRadius, poolDepth, throat };
}

export type PondSpill = ReturnType<typeof pondSpill>;

// The same stream and pool geometry is used by the canvas fallback and shader.
export function spillPath(spill: PondSpill, time: number) {
  const { x, y, bottom, head, spreadRadius, poolDepth, throat } = spill;
  const path = new Path2D();
  if (head > y) {
    for (const side of [1, -1]) {
      for (let i = 0; i <= 20; i++) {
        const fraction = side > 0 ? i / 20 : 1 - i / 20;
        const point = y + (head - y) * fraction;
        const down = point - y;
        const center = x + 12 * Math.sin(down * .02 - time * 3) * Math.min(1, down / 100);
        const breadth = throat + down * .14;
        const tip = Math.sqrt(Math.min(1, (head - point) / 30));
        path.lineTo(center + side * breadth * tip, point);
      }
    }
    path.closePath();
  }
  if (spreadRadius > 0 && poolDepth > 0) {
    const pool = new Path2D();
    for (let i = 0; i <= 56; i++) {
      const across = i / 28 - 1;
      const top = bottom - poolDepth * (1 - .075 * across ** 2)
        + 5 * Math.sin(across * 12 + time * 2);
      pool.lineTo(x + across * spreadRadius, top);
    }
    pool.lineTo(x + spreadRadius, bottom + 1);
    pool.lineTo(x - spreadRadius, bottom + 1);
    pool.closePath();
    path.addPath(pool);
  }
  return path;
}
