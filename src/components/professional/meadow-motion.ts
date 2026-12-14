import { randomStream, tau } from "./grove-botany";
const clamp = (n: number) => Math.min(1, Math.max(0, n));

export function plantField(w: number, h: number) {
  const rand = randomStream(2846);
  const margin = Math.max(0, (w - 760) / 2);

  const mobile = w < 1024;
  const plants: ReturnType<typeof seed>[] = [];
  function seed(
    x: number,
    y: number,
    dx: number,
    dy: number,
    r: number,
    delay: number,
    side: number,
    kind: number,
  ) {
    return {
      x,
      y,
      dx,
      dy,
      r,
      delay,
      side,
      kind,
      phase: rand() * tau,
      bow: (rand() - 0.5) * dy * 0.32,
      head: { x: x + dx, y: y - dy },
      open: 0,
      last: -10,
      load: 0,
      seen: Infinity,
    };
  }
  // Each bank has a different sequence of habitats. Alternate upright
  // stands with groups that lean out low, leaving room between the heads.
  const groups = [
    [0, 0, 3, 0, 1],
    [2, 2, 1, 2, 3, 1],
    [0, 1, 1, 3],
    [1, 1, 3, 1, 1, 0],
    [0, 3, 0, 0],
    [2, 0, 2, 3, 0],
    [0, 0, 0, 3, 3, 0],
  ];
  for (const side of [0, 1]) {
    const dir = side ? -1 : 1;
    const reach = mobile ? Math.min(42, w * 0.057) : Math.min(302, margin * 0.68);
    const maxRadius = mobile ? 9 : Math.min(27, reach * 0.19);
    let y = (mobile ? 248 : 432) + side * (mobile ? 209 : 176);
    let patch = side * 3;
    while (y < h - 230) {
      const species = groups[patch % groups.length];
      const low = patch % 3 === 1;
      const tip = reach * (mobile ? 0.94 : low ? 0.98 : 0.72 + rand() * 0.23);
      const length = (mobile ? 112 : Math.min(298, 160 + reach * 0.49)) * (low ? 0.66 : 0.82 + rand() * 0.26);
      const flowers = mobile ? 2 : reach < 135 ? 3 : species.length;
      const anchor = rand() * 0.34 + 0.55;
      for (let i = 0; i < flowers + (mobile ? 6 : 17); i++) {
        const kind = i < flowers ? species[i] : -1;
        const r =
          maxRadius * (kind === 0 ? 1 : kind === 1 ? 0.8 : 0.7) * (i === 0 ? 1 : 0.53 + rand() * 0.39);
        for (let attempt = 0; attempt < 12; attempt++) {
          const spread =
            i === 0 ? 0.89 + rand() * 0.1 : kind < 0 ? 0.09 + rand() * 0.79 : 0.24 + rand() * 0.72;
          const inset =
            !mobile && !side && i === 0 && reach > 145 ? Math.max(127, tip * spread) : tip * spread;
          const level = i === 0 ? anchor : kind < 0 ? 0.15 + rand() * 0.8 : 0.27 + rand() * 0.79;
          const dy = length * level;
          const rootY = y + length * (rand() - 0.5) * (low ? 0.62 : 0.36);
          const stem = seed(
            side * w - dir * 18,
            rootY,
            dir * (inset + 18),
            dy,
            r,
            rand() * 0.64 + (1 - level) * 0.34,
            side,
            kind,
          );
          if (
            kind >= 0 &&
            plants.some(
              (p) =>
                p.kind >= 0 && Math.hypot(p.head.x - stem.head.x, p.head.y - stem.head.y) < (p.r + r) * 1.42,
            )
          )
            continue;
          plants.push(stem);
          break;
        }
      }
      patch++;
      y += (mobile ? 322 : low ? 393 : 490) + rand() * (mobile ? 104 : 142);
    }
  }
  // Loose banks at the two corners taper to fine blades beneath the links.
  for (let i = 0; i < w * 0.66; i++) {
    const x = rand() * w;
    const edge = 1 - clamp(Math.min(x, w - x) / (mobile ? w * 0.27 : margin));
    const bank = (mobile ? 115 : 197) * edge ** 1.3;
    const height =
      (mobile ? 16 : 23) + bank * (0.78 + 0.12 * Math.sin(x * 0.065) + 0.1 * Math.sin(x * 0.123));
    const bloom = i > w * 0.59 && edge > 0.17;
    const kind = bloom ? (rand() < 0.21 ? 3 : rand() < 0.5 ? 0 : x < w / 2 ? 1 : 2) : -1;
    const r = Math.min(mobile ? 10 : 19, height * 0.17) * (0.6 + rand() * 0.42);
    const stem = seed(
      x,
      h + 4,
      (rand() - 0.45) * height * 0.52,
      height * (0.27 + rand() * (bloom ? 0.84 : 0.65)),
      r,
      rand() * 1.1,
      x > w / 2 ? 1 : 0,
      kind,
    );
    if (
      bloom &&
      plants.some(
        (p) => p.kind >= 0 && Math.hypot(p.head.x - stem.head.x, p.head.y - stem.head.y) < (r + p.r) * 1.4,
      )
    )
      continue;
    plants.push(stem);
  }
  return plants;
}
