import { bufferedViewHeight } from "./motion-preferences";
import { meadowLight } from "./meadow-light";
import { randomStream, tau } from "./grove-botany";
import { blossom, butterfly, meadowPalette, wing } from "./meadow-botany";

type Point = { x: number; y: number };
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function plantField(w: number, h: number) {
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
type Plant = ReturnType<typeof plantField>[number];

export function startMeadow(shell: HTMLElement, canvas: HTMLCanvasElement, frame: HTMLElement) {
  const ctx = canvas.getContext("2d")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const rand = randomStream(7052);
  let width = 0,
    height = 0,
    view = 0,
    pixel = 1,
    time = 0,
    prev = 0,
    raf = 0,
    dirty = true,
    dark = false;
  let plants: Plant[] = [];
  let palette: ReturnType<typeof meadowPalette>;
  let wings: HTMLCanvasElement[];
  const light = meadowLight();
  let change = -10;
  let previousNight = 0;
  const origin = { x: 0, y: 0 };
  let reach = 0;
  let nextDrift = 6;
  const petals: (Point & {
    kind: number;
    age: number;
    drift: number;
    vx: number;
    vy: number;
    spin: number;
    size: number;
  })[] = [];
  const insects = Array.from({ length: 2 }, (_, i) => ({
    x: 0,
    y: 0,
    from: { x: 0, y: 0 },
    target: null as Plant | null,
    start: 1.1 + i * 0.62,
    span: 2.7 + i * 0.25,
    rest: 2,
    lift: 0,
    heading: 0,
    phase: i * 2.67,
    settled: false,
  }));
  function resize() {
    const sizeChanged = width !== shell.clientWidth || height !== shell.offsetHeight;
    width = shell.clientWidth;
    height = shell.offsetHeight;
    view = bufferedViewHeight(view);
    pixel = Math.min(devicePixelRatio, width < 600 ? 1.25 : 1.6);
    if (canvas.width !== Math.round(width * pixel) || canvas.height !== Math.round((view + 360) * pixel)) {
      canvas.width = Math.round(width * pixel);
      canvas.height = Math.round((view + 360) * pixel);
      canvas.style.height = view + 360 + "px";
    }
    if (sizeChanged) {
      plants = plantField(width, height);
      for (const b of insects) b.target = null;
      petals.length = 0;
    }
    const next = root.dataset.professionalTheme === "dark";
    if (!palette || dark !== next) {
      dark = next;
      palette = meadowPalette(dark);
      wings = [wing(false, dark), wing(true, dark)];
    }
    dirty = false;
  }
  function scatter(p: Plant, count: number, lift: number, drift = 0) {
    p.last = time;
    for (let i = 0; i < count && petals.length < 80; i++)
      petals.push({
        ...p.head,
        kind: p.kind,
        age: 0,
        drift,
        vx: (rand() - 0.35) * 115,
        vy: -lift * (0.45 + rand() * 0.65),
        spin: rand() * tau,
        size: Math.max(7, p.r * 0.86),
      });
  }
  function brush(e: PointerEvent) {
    if (reduced.matches || !canvas.isConnected) return;
    const box = shell.getBoundingClientRect();
    const x = e.clientX - box.left,
      y = e.clientY - box.top;
    for (const b of insects)
      if (b.target && Math.hypot(x - b.x, y - b.y) < 62 && time > b.start + 0.65) {
        b.target = null;
        b.start = time;
        b.from = { x: b.x, y: b.y };
      }
    for (const p of plants)
      if (
        p.kind >= 0 &&
        p.kind < 3 &&
        p.open > 0.74 &&
        time - p.last > 2 &&
        Math.hypot(x - p.head.x, y - p.head.y) < p.r + 14
      )
        scatter(p, 2, 56);
  }
  function shiftLight() {
    if (reduced.matches) return;
    previousNight = Number(dark);
    change = time;
    for (const b of insects) if (b.settled) b.target = null;
  }
  function drawPlant(p: Plant, wind: number, growth: number) {
    const { x, y, dx, dy, r, phase, kind } = p;
    const grass = kind < 0;
    const lean =
      wind * dy * (grass ? 0.072 : 0.054) +
      Math.sin((time - p.last) * 10) * Math.exp(-(time - p.last) * 3) * r;
    const tx = (dx + lean) * growth,
      ty = (-dy + p.load * r * 0.36 + Math.abs(lean) * 0.11) * growth;
    p.head.x = x + tx;
    p.head.y = y + ty;
    const border = x < 0 || x > width;
    const cx = tx * (border ? 0.74 : 0.43) + p.bow * growth,
      cy = ty * (border ? 0.31 : 0.57);
    ctx.save();
    ctx.translate(x, y);
    const tint = dark ? 40 : 36;
    ctx.strokeStyle = `hsl(${69 + phase * 3} 24% ${tint + phase * 1.95}%)`;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.globalAlpha = (dark ? 0.94 : 0.96) * growth;
    ctx.lineWidth = Math.max(0.63, r * 0.065);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(cx, cy, tx, ty);
    if (grass) {
      ctx.quadraticCurveTo(cx + phase * 0.36, cy, 1.2 + phase * 0.3, 0);
      ctx.globalAlpha *= 0.32 + phase * 0.066;
      ctx.fill();
      if (phase > 5.1 && dy > 46) {
        ctx.translate(tx, ty);
        ctx.rotate(Math.atan2(ty - cy, tx - cx) + Math.PI / 2);
        ctx.strokeStyle = dark ? "#a28e59" : "#9c7b3e";
        ctx.fillStyle = ctx.strokeStyle;
        const len = Math.min(34, dy * 0.27) * growth;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(0, -len * 0.6, 4, -len);
        ctx.stroke();
        for (let i = 0; i < 12; i++) {
          const t = i / 12;
          ctx.beginPath();
          ctx.ellipse(
            t * t * 4 + (i % 2 ? 1 : -1),
            -len * t,
            0.78,
            len * 0.105,
            (i % 2 ? 0.4 : -0.4) + t * 0.24,
            0,
            tau,
          );
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }
    ctx.stroke();
    for (let j = 0; j < 2; j++) {
      const t = 0.17 + 0.24 * j + 0.07 * Math.sin(phase + j);
      ctx.save();
      ctx.translate(2 * t * (1 - t) * cx + t * t * tx, 2 * t * (1 - t) * cy + t * t * ty);
      ctx.rotate(
        Math.atan2(mix(cy, ty - cy, t), mix(cx, tx - cx, t)) + (j % 2 ? 1 : -1) * (0.25 + phase * 0.055),
      );
      const len = Math.min(dy * 0.32, r * (3.1 - j * 0.56)) * growth;
      if (j) ctx.scale(1, -1);
      ctx.drawImage(
        kind === 0 && j === 0 ? palette.fronds[Math.floor(phase) % 4] : palette.leaves[kind % 3],
        -0.02 * len,
        -0.5 * len,
        len,
        len,
      );
      ctx.restore();
    }
    ctx.translate(tx, ty);
    ctx.rotate(lean * 0.008 + Math.sin(phase) * 0.32 + Math.atan2(tx - cx, cy - ty) * 0.31);
    const open = kind === 3 ? 0 : p.open;
    ctx.rotate((1 - open) * Math.sin(phase) * 1.17);
    blossom(ctx, palette, kind, r * growth, phase, open);
    ctx.restore();
  }
  function draw(now: number) {
    raf = 0;
    if (document.hidden) return;
    if (!dirty && !reduced.matches && now - prev < 1000 / 45) {
      schedule();
      return;
    }
    const dt = reduced.matches ? 0 : Math.min(0.1, (now - (prev || now)) / 1000);
    prev = now;
    time += dt;
    if (dirty) resize();
    const scroll = -shell.getBoundingClientRect().top;
    const top = Math.max(0, Math.min(height - view - 360, scroll - 180)),
      bottom = top + view + 360;
    const box = frame.getBoundingClientRect();
    canvas.style.transform = `translateY(${top}px)`;
    ctx.setTransform(pixel, 0, 0, pixel, 0, -top * pixel);
    ctx.clearRect(0, top, width, view + 360);
    if (!reach) {
      origin.x = box.left + box.width * 0.5;
      origin.y = box.top + scroll + box.height * 0.48;
      reach = Math.hypot(width * 0.53, Math.max(view * 0.65, view - box.top - box.height * 0.48));
    }
    const still = reduced.matches;
    const shift = still ? 1 : clamp((time - change) / 1.9);
    const night = mix(previousNight, Number(dark), ease((shift - 0.1) / 0.8));
    const exposure = Math.sin(Math.PI * shift) ** 2;
    ctx.save();
    ctx.translate(0, scroll);
    light(
      ctx,
      width,
      view,
      scroll,
      still ? 0 : time,
      night,
      exposure,
      still ? 1 : ease((time - 0.55) / 2.15),
    );
    ctx.restore();

    // The outer edge of this light and the first bud on each stem use
    // the same distance from the frame, including when the page scrolls.
    const duration = 1.85;
    if (!still && time < duration + 1) {
      const radius = reach * (time / duration);
      const halo = ctx.createRadialGradient(origin.x, origin.y, 0, origin.x, origin.y, radius + reach * 0.28);
      const rgb = dark ? "172,203,255" : "255,174,42";
      const intensity = (dark ? 0.17 : 0.16) * ease(time / 0.32) * (1 - ease(time / duration - 0.53));
      halo.addColorStop(0, `rgba(${rgb},${intensity * 0.26})`);
      halo.addColorStop(0.73, `rgba(${rgb},${intensity})`);
      halo.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = halo;
      ctx.fillRect(0, top, width, view + 360);
    }
    const breeze = (x: number, y: number) =>
      Math.sin(time * 1.42 - x * 0.007 - y * 0.003) * 0.45 +
      Math.sin(time * 2.8 + y * 0.01) * 0.18 +
      exposure * 0.96;
    // Keep a narrow bed of shaded grass behind the individual flowering stems.
    if (bottom > height - 250) {
      const rise = width < 1024 ? 14 : 20;
      const g = ctx.createLinearGradient(0, height - rise, 0, height);
      g.addColorStop(0, "#526c2800");
      g.addColorStop(0.72, dark ? "#1728129c" : "#667b31aa");
      g.addColorStop(1, dark ? "#0d180e" : "#34431d");
      ctx.fillStyle = g;
      ctx.globalAlpha = reduced.matches ? 1 : ease((time - 1) / 1.3);
      ctx.fillRect(0, height - rise, width, rise);
      ctx.globalAlpha = 1;
    }
    const targets: Plant[] = [];
    for (const p of plants) {
      if (p.y < top - 50 || p.y - p.dy > bottom + 40) continue;
      if (p.seen === Infinity) p.seen = time;
      const first = p.seen < 0.1;
      const distance = Math.hypot(p.x - origin.x, p.y - origin.y);
      const start = first ? (duration * distance) / reach + p.delay * 0.24 : p.seen + p.delay * 0.36;
      const age = still ? 10 : time - start;
      const growth = ease(age / (first ? 1.42 : 0.81));
      p.open = ease((age - (first ? 0.94 : 0.61)) / (first ? 1.29 : 0.74));
      const canLand = p.kind >= 0 && p.kind < 3;
      if (!growth) continue;
      // Match the elliptical light front used by the page transition.
      const distanceFromSun =
        Math.hypot(
          (p.x + p.dx - width / 2) / (width / 2),
          (p.y - p.dy - scroll + 0.13 * view) / (1.13 * view),
        ) / Math.SQRT2;
      const arrival = (0.22 + (dark ? 1 - distanceFromSun : distanceFromSun)) / 1.44;
      const localNight =
        shift === 1 ? Number(dark) : mix(previousNight, Number(dark), ease((shift - arrival + 0.14) / 0.28));
      const wind = breeze(p.x, p.y);
      p.load += ((insects.some((b) => b.target === p && b.settled) ? 1 : 0) - p.load) * Math.min(1, dt * 8);
      // Wildflowers lift in daylight and cup inward as dusk settles.
      if (canLand) p.open *= 1 - localNight * (p.kind === 0 ? 0.14 : 0.23);
      drawPlant(p, wind, growth);
      if (
        canLand &&
        p.head.x > 12 &&
        p.head.x < width - 12 &&
        p.head.y > scroll + 24 &&
        p.head.y < scroll + view - 25 &&
        p.open > 0.62
      ) {
        if (p.r >= (width < 1024 ? 4 : 7)) targets.push(p);
      }
    }
    // An occasional loose petal follows the breeze into the open margin.
    if (!reduced.matches && time > nextDrift && targets.length) {
      const source = targets[Math.floor(rand() * targets.length)];
      if (time - source.last > 3 && !insects.some((b) => b.target === source))
        scatter(source, 1, 37, (source.side ? -1 : 1) * Math.min(104, width * 0.063));
      nextDrift = time + 2.4 + rand() * 2.3;
    }
    for (let i = 0; i < plants.length; i += 3) {
      const p = plants[i];
      if (p.kind < 0 || p.open < 0.9 || p.head.y < top || p.head.y > bottom) continue;
      const age = (time * 0.23 + p.phase) % 1;
      ctx.fillStyle = dark ? "#f0cb71" : "#a6751d";
      ctx.globalAlpha = 0.44 * Math.sin(Math.PI * age);
      ctx.beginPath();
      ctx.arc(p.head.x + age * 32 + 9 * Math.sin(time + p.phase), p.head.y - age * 72, 1.15, 0, tau);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (let i = petals.length - 1; i >= 0; i--) {
      const p = petals[i];
      p.age += dt;
      if (p.age > 3) {
        petals.splice(i, 1);
        continue;
      }
      p.vx += (p.drift + breeze(p.x, p.y) * 88 + Math.sin(p.age * 5 + p.spin) * 32 - p.vx) * dt * 2.2;
      p.vy += (104 - 1.45 * p.vy) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      drawPetal(p.kind, p.x, p.y, p.size, p.spin + p.age * 3, 1 - ease(p.age - 2));
    }
    if (!reduced.matches)
      for (const [i, b] of insects.entries()) {
        if (i >= (width < 1150 ? 1 : 2) || time < b.start) continue;
        if (
          !b.target ||
          time > b.start + b.span + b.rest ||
          Math.abs(b.target.head.y - scroll - view / 2) > view * 0.68
        ) {
          const options = targets.filter(
            (p) =>
              !insects.some(
                (other) =>
                  other.target &&
                  Math.hypot(other.target.head.x - p.head.x, other.target.head.y - p.head.y) < 76,
              ) && Math.hypot(b.x - p.head.x, b.y - p.head.y) > 55,
          );
          // A narrow screen may have only one flower. Let the startled
          // butterfly circle back to it instead of disappearing.
          if (!b.target && !options.length && targets.length) options.push(targets[0]);
          if (!options.length) {
            if (!b.target || !targets.includes(b.target)) continue;
          } else {
            const opposite = options.filter((p) => p.side !== (b.x ? Number(b.x > width / 2) : i % 2));
            const distant = options.filter((p) => Math.abs(p.head.y - b.y) > view * 0.28);
            const choices = opposite.length && rand() < 0.69 ? opposite : distant.length ? distant : options;
            b.target = choices[Math.floor(rand() * choices.length)];
            const fresh = b.x === 0 || b.y < scroll - 120 || b.y > scroll + view + 120;
            b.from = fresh
              ? {
                  x:
                    box.bottom > 0
                      ? box.left + box.width * (i % 2 ? 0.89 : 0.11)
                      : b.target.side
                        ? width + 24
                        : -24,
                  y: box.bottom > 0 ? scroll + box.top + box.height * 0.58 : b.target.head.y - 85,
                }
              : { x: b.x, y: b.y };
            b.start = time;
            const distance = Math.hypot(b.target.head.x - b.from.x, b.target.head.y - b.from.y);
            b.span = 1.5 + Math.min(5.6, distance / 265) + rand() * 0.7;
            b.rest = 1.35 + rand() * 2.2;
            const midY = (b.from.y + b.target.head.y) / 2 - scroll;
            b.lift = (midY < view * 0.36 ? -1 : 1) * Math.min(view * 0.19, 58 + distance * 0.095);
            b.settled = false;
          }
        }
        const age = time - b.start,
          u = clamp(age / b.span),
          travel = ease(u),
          arc = Math.sin(Math.PI * travel);
        const { head } = b.target;
        const x =
          mix(b.from.x, head.x, travel) + arc * (Math.sin(age * 4 + b.phase) * 37 + Math.cos(age * 7) * 8);
        const y =
          mix(b.from.y, head.y - b.target.r * 0.39, travel) -
          arc * (b.lift + Math.sin(age * 3.7 + b.phase) * 24 + Math.sin(age * 1.9) * 32);
        const turn = Math.atan2(x - b.x, b.y - y);
        if (u < 0.93)
          b.heading +=
            Math.atan2(Math.sin(turn - b.heading), Math.cos(turn - b.heading)) * Math.min(1, dt * 6);
        b.x = x;
        b.y = y;
        b.settled = u === 1;
        const flap = mix(
          (0.5 + 0.5 * Math.sin(time * 29 + b.phase + Math.sin(age * 6))) *
            (0.52 + 0.48 * ease(0.55 + Math.sin(age * 3 + b.phase))),
          0.29 + 0.24 * Math.sin(time * 2.1 + b.phase),
          ease((u - 0.87) / 0.13),
        );
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(b.heading);
        ctx.imageSmoothingQuality = "medium";
        butterfly(
          ctx,
          wings[i % 2],
          (width < 1024 ? 18 : 29 - i * 2) * (1 + 0.12 * arc),
          flap,
          Math.sin(age * 4) * 0.16 * arc,
        );
        ctx.restore();
      }
    if (!reduced.matches) schedule();
  }
  function drawPetal(kind: number, x: number, y: number, size: number, angle: number, alpha: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(0.24 + 0.76 * Math.abs(Math.cos(angle)), 1);
    ctx.globalAlpha = alpha;
    ctx.drawImage(palette.petals[kind], -size / 2, -size / 2, size, size);
    ctx.restore();
  }
  function schedule() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
  }
  function refresh() {
    dirty = true;
    schedule();
  }
  const resizeObserver = new ResizeObserver(refresh);
  resizeObserver.observe(shell);
  const theme = new MutationObserver(refresh);
  theme.observe(root, { attributes: true, attributeFilter: ["data-professional-theme"] });
  shell.dataset.meadow = "open";
  shell.addEventListener("meadow-light", shiftLight);
  window.addEventListener("pointermove", brush, { passive: true });
  window.addEventListener("pointerdown", brush, { passive: true });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", refresh);
  reduced.addEventListener("change", refresh);
  document.addEventListener("visibilitychange", schedule);
  schedule();
  return () => {
    delete shell.dataset.meadow;
    resizeObserver.disconnect();
    theme.disconnect();
    cancelAnimationFrame(raf);
    shell.removeEventListener("meadow-light", shiftLight);
    window.removeEventListener("pointermove", brush);
    window.removeEventListener("pointerdown", brush);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", refresh);
    reduced.removeEventListener("change", refresh);
    document.removeEventListener("visibilitychange", schedule);
  };
}
