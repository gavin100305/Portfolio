import { bufferedViewHeight } from "./motion-preferences";
import { canopyLight, dew, pollenField } from "./grove-weather";
import { fireflyShift } from "./grove-transition";
import {
  barkPalette,
  blade,
  forestFloor,
  trunk,
  leafPalette,
  randomStream,
  tau,
  wood,
  woodland,
} from "./grove-botany";

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
type Limb = {
  extension: number;
  scaffold: boolean;
  x: number;
  y: number;
  angle: number;
  length: number;
  r: number;
  end: number;
  bend: number;
  curveX: number;
  curveY: number;
  bark: number;
  dx: number;
  dy: number;
  parent: number;
  at: number;
  delay: number;
};
type Leaf = {
  x: number;
  y: number;
  limb: number;
  at: number;
  angle: number;
  turn: number;
  length: number;
  fold: number;
  tint: number;
  lost: number;
  wet: boolean;
};
type Branch = {
  boughs: Limb[][];
  side: number;
  top: number;
  origin: number;
  limbs: Limb[];
  leaves: Leaf[];
  kick: number;
  velocity: number;
  last: number;
  appeared: number;
};
type Falling = Pick<Leaf, "x" | "y" | "turn" | "length" | "fold" | "tint"> & {
  vx: number;
  vy: number;
  born: number;
};
type Point = { x: number; y: number };

// Each long bough bends as one tapering piece. Carry the highlights and
// shadow along the same curve even while its individual joints move.
function drawBough(
  ctx: CanvasRenderingContext2D,
  path: Limb[],
  sign: number,
  dark: boolean,
  grain: CanvasPattern | null,
) {
  const first = path[0];
  if (!first.extension) return;
  const points: (Point & { nx: number; ny: number })[] = [];
  for (const limb of path) {
    if (!limb.extension) break;
    const nx = (-sign * limb.dy) / limb.length,
      ny = (sign * limb.dx) / limb.length;
    if (!points.length)
      points.push({ x: limb.x - limb.dx, y: limb.y - limb.dy, nx: nx * limb.r, ny: ny * limb.r });
    points.push({
      x: limb.x - limb.dx * 0.5 + limb.curveX * 0.6,
      y: limb.y - limb.dy * 0.5 + limb.curveY * 0.6,
      nx: nx * limb.r,
      ny: ny * limb.r,
    });
    points.push({ x: limb.x, y: limb.y, nx: nx * limb.end, ny: ny * limb.end });
  }
  const last = points.length - 1;
  function band(a: number, b: number, color: string | CanvasPattern) {
    ctx.beginPath();
    for (const side of [a, b]) {
      const dir = side === a ? 1 : -1;
      for (let j = 0; j <= last; j++) {
        const i = dir === 1 ? j : last - j;
        const p = points[i];
        const shift = side + 0.085 * Math.sin(i * 1.71 + side * 13 + first.bark);
        const x = p.x + shift * p.nx,
          y = p.y + shift * p.ny;
        if (!j || j === last) ctx.lineTo(x, y);
        else {
          const q = points[i + dir];
          ctx.quadraticCurveTo(x, y, (x + q.x + shift * q.nx) * 0.5, (y + q.y + shift * q.ny) * 0.5);
        }
      }
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  band(-1, 1, dark ? "#191613" : "#241f1c");
  band(-1, 0.67, dark ? "#2c2520" : "#41372e");
  band(-0.97, 0.25, dark ? "#433932" : "#58493d");
  band(-0.85, -0.3, "#c1a17a35");
  band(-0.98, -0.89, "#decb9352");
  for (let j = 0; j < 14; j++) {
    const t = -0.88 + j * 0.13 + 0.047 * Math.cos(j * 19.4);
    band(t, t + 0.04 + 0.024 * Math.cos(j * 11), j % 3 ? "#100e0d48" : "#d7b78d32");
  }
  if (grain) {
    ctx.save();
    ctx.globalAlpha *= 0.26;
    band(-1, 1, grain);
    ctx.restore();
  }
}

function makeBranch(side: number, top: number, span: number, seed: number): Branch {
  const rng = randomStream(7519 + seed * 147);
  const limbs: Limb[] = [],
    leaves: Leaf[] = [];
  const boughs: Limb[][] = [];
  const unit = Math.min(1.52, span / 310);
  function shoot(
    parent: number,
    at: number,
    angle: number,
    len: number,
    r: number,
    delay: number,
    depth: number,
  ) {
    const index = limbs.length;
    const bend = (rng() - 0.5) * len * (depth === 0 ? 0.14 : 0.29);
    limbs.push({
      extension: 0,
      scaffold: depth === 0,
      parent,
      at,
      angle,
      length: len,
      r,
      end: r * (depth === 0 ? 0.8 : 0.26),
      bend,
      curveX: 0,
      curveY: 0,
      bark: Math.floor(rng() * 8),
      delay,
      x: 0,
      y: 0,
      dx: 0,
      dy: 0,
    });
    if (depth > 0) {
      const count = depth === 1 ? 2 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 2);
      const facing = rng() > 0.5 ? 1 : -1;
      for (let k = 0; k < count; k++) {
        const pos = 1 - ((k + rng() * 0.18) * 0.84) / count;
        const turn = (k % 2 === 0 ? facing : -facing) * (0.42 + rng() * 0.89);
        // Older leaves hang below the twig. New leaves point along its tip.
        const gravity = k === 0 ? 0.36 : 0.68;
        leaves.push({
          limb: index,
          at: pos,
          x: 0,
          y: 0,
          angle: turn * (k === 0 ? 0.46 : 1) + gravity * Math.cos(angle),
          turn: 0,
          length: unit * (41 + rng() * 32) * (seed % 3 === 2 ? 0.85 : 1) * (k === 0 ? 0.78 : 1),
          fold: (0.63 + rng() * 0.48) * (seed % 3 === 1 ? 0.73 : 1),
          tint: Math.floor(rng() * 18),
          lost: -20,
          wet: false,
        });
      }
    }
    return index;
  }
  // Each scaffold has a different habit: arching, trailing, upright or
  // crooked. Secondary leaders diverge early and carry their own shoots.
  const profiles = [
    [-0.71, -0.5, -0.33, -0.25, -0.28, -0.12, -0.21, -0.08, 0.14],
    [-0.27, -0.12, 0.09, 0.32, 0.24, 0.52, 0.72, 0.95],
    [-0.86, -0.62, -0.73, -0.46, -0.29, -0.4, -0.24],
    [0.58, 0.36, 0.26, -0.19, 0.07, -0.18, -0.4, -0.53, -0.34, -0.14],
    [0.08, -0.21, -0.12, 0.25, 0.29, 0.42, 0.26, 0.47, 0.3],
  ];
  const profile = profiles[seed % profiles.length];
  function grow(
    parent: number,
    angles: number[],
    length: number,
    thickness: number,
    delay: number,
    main: boolean,
  ) {
    const nodes: number[] = [];
    for (let j = 0; j < angles.length; j++) {
      const u = j / angles.length;
      const angle = angles[j] + (rng() - 0.5) * 0.24;
      const r = unit * (0.6 + thickness * (1 - u) ** 1.39);
      const previous = parent;
      const start = delay + u * (main ? 0.42 : 0.26);
      parent = shoot(
        parent,
        j === 0 && !main ? 0.74 : 1,
        angle,
        (length * (0.89 + rng() * 0.22)) / angles.length,
        r,
        start,
        0,
      );
      nodes.push(parent);
      if (j) limbs[previous].end = r;
      if (u < 0.15 || rng() < (main ? 0.13 : 0.27)) continue;
      const dir = (j + seed) % 2 === 0 ? 1 : -1;
      const twig = angle + dir * (0.53 + rng() * 0.76);
      const len = (43 + rng() * 59) * (1 - u * 0.26) * unit * (main ? 1 : 0.78);
      const child = shoot(
        parent,
        0.46 + rng() * 0.5,
        twig,
        len,
        Math.min(r * 0.68, 3 * unit),
        start + 0.045,
        1,
      );
      if (j < angles.length - 1) {
        shoot(child, 1, twig - dir * (0.24 + rng() * 0.55), len * 0.64, unit * 0.88, start + 0.13, 2);
        if (rng() > 0.42)
          shoot(child, 0.56 + rng() * 0.26, twig + dir * 0.81, len * 0.59, unit * 0.73, start + 0.16, 2);
      }
    }
    shoot(
      parent,
      1,
      angles[angles.length - 1] + 0.15,
      30 * unit,
      0.91 * unit,
      delay + (main ? 0.46 : 0.31),
      1,
    );
    boughs.push(nodes.map((i) => limbs[i]));
    return nodes;
  }
  const nodes = grow(-1, profile, span * 0.88, 14 + rng() * 3, 0, true);
  if (span > 125) {
    const dir = seed % 2 === 0 ? 1 : -1;
    const fork = seed % 3 === 0 ? 1 : 2;
    const angle = profile[fork] + dir * (0.86 + rng() * 0.36);
    grow(
      nodes[fork],
      [angle, angle + 0.18 * dir, angle * 0.87, angle * 0.58, angle * 0.38 + 0.32],
      span * (0.42 + rng() * 0.16),
      6.8,
      0.13,
      false,
    );
    if (seed % 3 !== 1)
      grow(nodes[0], [-1.18 * dir, -1.33 * dir, -0.83 * dir, -0.46 * dir], span * 0.39, 5.6, 0.09, false);
  }
  return { boughs, side, top, origin: 0, limbs, leaves, kick: 0, velocity: 0, last: -5, appeared: Infinity };
}

export function startGrove(shell: HTMLElement, host: HTMLElement, frame: HTMLElement) {
  shell.dataset.forest = "awake";
  const trees = Array.from(host.querySelectorAll("canvas"));
  const air = trees[2],
    ctx = air.getContext("2d")!;
  const lanterns = trees[3];
  const lights = lanterns.getContext("2d")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  let width = 0,
    height = 0,
    view = 0,
    pixel = 1,
    dark = false,
    time = 0,
    prev = 0,
    raf = 0,
    dirty = true;
  let leaves: ReturnType<typeof leafPalette> = [];
  let branches: Branch[] = [];
  let grain: CanvasPattern | null = null;
  let bark: ReturnType<typeof barkPalette> = [];
  let trunks: ReturnType<typeof trunk>[] = [];
  let banks: ReturnType<typeof forestFloor>[] = [];
  const falling: Falling[] = [];
  const drops: (Point & { born: number; r: number })[] = [];
  const pollen = pollenField();

  const rng = randomStream(41491);
  const flies = Array.from({ length: 176 }, (_, i) => ({
    seed: rng(),
    depth: rng(),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    ox: 0,
    oy: 0,
    side: i % 2,
    level: (i + rng()) / 176,
    phase: rng() * tau,
  }));
  let cursor: Point = { x: -1000, y: -1000 },
    moved = -2;
  function resize() {
    const previous = branches;
    const sameSize = width === shell.clientWidth && height === shell.offsetHeight;
    const paletteChanged = dark !== (root.dataset.professionalTheme === "dark");
    width = shell.clientWidth;
    height = shell.offsetHeight;
    view = bufferedViewHeight(view);
    dark = root.dataset.professionalTheme === "dark";
    pixel = Math.min(devicePixelRatio, width < 600 ? 1.25 : 1.6);
    if (air.width !== Math.round(width * pixel) || air.height !== Math.round((view + 480) * pixel)) {
      air.width = Math.round(width * pixel);
      air.height = Math.round((view + 480) * pixel);
      ctx.imageSmoothingQuality = "medium";
      air.style.height = view + 480 + "px";
      lanterns.width = air.width;
      lanterns.height = air.height;
      lanterns.style.height = air.style.height;
    }
    dirty = false;
    if (sameSize && !paletteChanged) return;
    const margin = Math.max(0, (width - 740) / 2);
    const radius = Math.min(156, Math.max(Math.min(width * 0.04, 20), margin * 0.275));
    const span = Math.min(590, Math.max(92, margin * 0.98));
    const depth = Math.round(Math.min(width * 0.48, Math.max(width * 0.26, margin + 145)));
    for (const side of [0, 1]) {
      trees[side].style.width = depth + "px";
      woodland(trees[side], depth, height, dark, side);
    }
    leaves = leafPalette(dark);
    // Tint the same leaf silhouettes so their tips still line up when they detach.
    for (const leaf of leaves.slice(0, 5)) {
      const warm = document.createElement("canvas");
      warm.width = leaf.width;
      warm.height = leaf.height;
      const paint = warm.getContext("2d")!;
      paint.filter = dark
        ? "sepia(.85) brightness(1.55) saturate(1.5)"
        : "sepia(.95) brightness(1.95) saturate(1.65)";
      paint.drawImage(leaf, 0, 0);
      leaves.push(Object.assign(warm, { tipOffset: leaf.tipOffset }));
    }
    bark = barkPalette(dark);
    grain = ctx.createPattern(bark[8], "repeat");
    grain?.setTransform(new DOMMatrix().scale(0.38, 0.44));
    banks = [forestFloor(0, dark), forestFloor(1, dark)];
    const compact = width < 940;
    trunks = compact ? [] : [0, 1].map((side) => trunk(side, height, radius, dark));
    const paintTrunks = () =>
      trunks.forEach((tree, side) => tree.paint(branches.filter((b) => b.side === side)));
    if (sameSize) return paintTrunks();
    const total = Math.ceil(height / 515);
    branches = compact
      ? []
      : Array.from({ length: total }, (_, i) => {
          const side = i % 2;
          const top =
            i === 0 ? Math.min(310, span * 0.79) : (height * i) / total + 115 + 65 * Math.sin(i * 2);
          const length = Math.max(84, span - trunks[side].profile(top) * 0.79);
          const variation = i === 0 ? 1 : 0.94 + 0.055 * Math.cos(i * 2.7);
          return makeBranch(side, top, length * variation, i);
        });
    if (compact) {
      const shellY = shell.getBoundingClientRect().top;
      branches = Array.from(
        shell.querySelectorAll<HTMLElement>(
          ".folio-introduction,.folio-tech,.folio-gallery,.folio-experience,.folio-achievements,.folio-contact,.folio-space-card,.folio-footer",
        ),
      ).map((el, i) => {
        const r = el.getBoundingClientRect();
        return makeBranch(i % 2, r.top - shellY - 35, Math.min(130, width * 0.253), i);
      });
    }
    branches.forEach((b, i) => {
      b.origin = compact ? -4 : trunks[b.side].profile(b.top) - b.limbs[0].r * 0.75;
      b.appeared = previous[i]?.appeared ?? Infinity;
      b.leaves.forEach((l, j) => {
        if (j % 17 === 3) l.tint = 18 + (l.tint % 5);
      });
    });
    paintTrunks();
    falling.length = 0;
    drops.length = 0;
  }
  function brush(e: PointerEvent) {
    if (reduced.matches || (e.target instanceof Element && e.target.closest("a,button,[role=slider]")))
      return;
    const box = shell.getBoundingClientRect();
    cursor = { x: e.clientX - box.left, y: e.clientY - box.top };
    moved = time;
    for (const branch of branches) {
      if (time - branch.appeared < 1.35 || Math.abs(cursor.y - branch.top) > 325 || time - branch.last < 0.54)
        continue;
      const dist = (p: Point) => Math.hypot(p.x - cursor.x, p.y - cursor.y);
      const nearby = branch.leaves.filter((l) => time - l.lost > 9).sort((a, b) => dist(a) - dist(b));
      if (!nearby.length || (dist(nearby[0]) > 40 && !branch.limbs.some((l) => dist(l) < 26))) continue;
      branch.velocity = 1.04;
      branch.last = time;
      for (const leaf of nearby.slice(0, e.type === "pointerdown" ? 3 : 2)) {
        if (dist(leaf) > 85) break;
        leaf.lost = time;
        falling.push({ ...leaf, born: time, vx: (rng() - 0.5) * 94, vy: 12 + rng() * 22 });
      }
      for (const f of flies)
        if (dist(f) < 134) {
          f.vx = (f.x - cursor.x) * 1.9;
          f.vy = -65 - rng() * 90;
        }
    }
  }

  function branchAt(b: Branch, dt: number, wind: number) {
    const sign = b.side ? -1 : 1;
    b.velocity += (-74 * b.kick - 6.7 * b.velocity) * dt;
    b.kick += b.velocity * dt;
    const growth = reduced.matches ? 1 : (time - b.appeared) * 0.48 - 0.09 * b.side;
    for (const limb of b.limbs) {
      const parent = b.limbs[limb.parent];
      const curve = 2 * limb.at * (1 - limb.at);
      const x = parent
        ? parent.x + (limb.at - 1) * parent.dx + curve * parent.curveX
        : b.side
          ? width - b.origin
          : b.origin;
      const y = parent ? parent.y + (limb.at - 1) * parent.dy + curve * parent.curveY : b.top;
      const sway = wind * 0.043 + Math.sin(time * 1.85 + limb.delay * 13) * 0.012 + b.kick;
      const angle = limb.angle + sway * (0.14 + limb.delay * 2.4);
      const extension = ease((growth - limb.delay) / 0.17);
      const len = limb.length * extension;
      limb.curveX = -sign * limb.bend * extension * Math.sin(angle);
      limb.curveY = limb.bend * extension * Math.cos(angle);
      limb.dx = sign * len * Math.cos(angle);
      limb.dy = len * Math.sin(angle);
      limb.x = x + limb.dx;
      limb.y = y + limb.dy;
      limb.extension = extension;
      if (extension > 0 && !limb.scaffold) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sign, 1);
        ctx.rotate(angle);
        wood(ctx, bark[limb.bark], len, limb.r * extension, limb.end * extension, limb.bend * extension);
        ctx.restore();
      }
    }
    for (let i = b.boughs.length - 1; i >= 0; i--) drawBough(ctx, b.boughs[i], sign, dark, grain);
    for (const [i, l] of b.leaves.entries()) {
      const stem = b.limbs[l.limb];
      const scale = ease((growth - stem.delay - 0.11 - l.at * 0.05) / 0.24) * ease((time - l.lost - 6) / 2.2);
      const curve = 2 * l.at * (1 - l.at);
      l.x = stem.x + (l.at - 1) * stem.dx + curve * stem.curveX;
      l.y = stem.y + (l.at - 1) * stem.dy + curve * stem.curveY;
      if (scale === 0) continue;
      const flicker = Math.sin(time * 2.6 + l.x * 0.034 + l.tint) * (0.045 + 0.05 * Math.abs(wind));
      const angle = stem.angle + l.angle * scale + wind * 0.106 + flicker + b.kick * 1.4;
      l.turn = b.side ? Math.PI - angle : angle;
      const fold = l.fold * (0.86 + flicker);
      blade(ctx, leaves[l.tint], l.x, l.y, l.turn, l.length * scale, fold);
      if (reduced.matches || i % 9 || scale < 0.97 || Math.sin(l.turn) < 0.16) continue;
      const cycle = (time + b.top * 0.038 + i * 1.7) % 14;
      const tip = (l.length * scale * 169) / 180 - 0.8;
      const offset = leaves[l.tint].tipOffset * l.length * scale * fold;
      const x = l.x + Math.cos(l.turn) * tip - Math.sin(l.turn) * offset;
      const y = l.y + Math.sin(l.turn) * tip + Math.cos(l.turn) * offset;
      const r = Math.min(2.85, l.length * 0.051);
      if (cycle < 5) {
        dew(ctx, x, y, r * ease(cycle / 4), 1 + 0.5 * ease(cycle - 4));
        l.wet = true;
      } else if (l.wet) {
        if (cycle < 5.15) drops.push({ x, y, r, born: time });
        l.wet = false;
      }
    }
  }
  function glow(x: number, y: number, size: number, pulse: number) {
    const halo = lights.createRadialGradient(x, y, 0, x, y, size);
    halo.addColorStop(0, dark ? "#ffdf5999" : "#efbe505e");
    halo.addColorStop(0.28, dark ? "#ffc41436" : "#cda84420");
    halo.addColorStop(1, "#ffcc0000");
    lights.globalAlpha = pulse;
    lights.fillStyle = halo;
    lights.fillRect(x - size, y - size, size * 2, size * 2);
    lights.fillStyle = dark ? "#fffbbb" : "#98712b";
    lights.beginPath();
    lights.ellipse(x, y, size * 0.093, size * 0.063, -0.8, 0, tau);
    lights.fill();
    lights.globalAlpha = 1;
  }
  function draw(now: number) {
    raf = 0;
    if (document.hidden) return;
    if (!dirty && !reduced.matches && now - prev < 30) {
      schedule();
      return;
    }
    const dt = reduced.matches ? 0 : Math.min(0.05, (now - (prev || now)) / 1000);
    prev = now;
    time += dt;
    if (dirty) resize();
    const scroll = -shell.getBoundingClientRect().top;
    const top = Math.max(0, Math.min(height - view - 480, Math.round(scroll - 240)));
    lanterns.style.transform = air.style.transform = `translateY(${top}px)`;
    const bottom = top + view + 480;
    ctx.setTransform(pixel, 0, 0, pixel, 0, -top * pixel);
    ctx.clearRect(0, top, width, view + 480);
    lights.setTransform(pixel, 0, 0, pixel, 0, -top * pixel);
    lights.clearRect(0, top, width, view + 480);
    const wind = (y: number) =>
      0.67 * Math.sin(time * 1.24 - y * 0.004) +
      0.29 * Math.sin(time * 2.08 - y * 0.009) +
      0.21 * Math.cos(time * 0.45);
    const parallax = reduced.matches ? 0 : clamp(scroll / Math.max(1, height - view)) * height * 0.08;
    for (const tree of trees.slice(0, 2)) {
      tree.style.transform = `translateY(${parallax}px) scaleY(${reduced.matches ? 1 : 0.92})`;
      tree.style.transformOrigin = "top";
    }
    for (const b of branches) {
      if (b.top < top - 340 || b.top > bottom + 340) continue;
      if (b.appeared === Infinity) {
        if (b.top > scroll + view + 110 || b.top < scroll - 110) continue;
        b.appeared = time;
      }
      const phase = (time + 12 - ((b.top * 0.0012 + b.side * 1.15) % 12)) % 12;
      const gust = reduced.matches ? 0 : ease((phase - 4) / 1.2) * (1 - ease((phase - 5.2) / 1.8));
      branchAt(b, dt, wind(b.top) + (b.side ? -1 : 1) * gust * 1.85);
      if (gust > 0.93 && time - b.last > 5 && time - b.appeared > 2.6) {
        const candidates = b.leaves.filter((l) => time - l.lost > 10 && l.y > scroll && l.y < scroll + view);
        const leaf = candidates.find((l) => l.tint >= 18) ?? candidates[0];
        if (leaf) {
          b.last = time;
          leaf.lost = time;
          falling.push({
            ...leaf,
            born: time,
            vx: 92,
            vy: 7,
          });
        }
      }
    }
    for (const [side, tree] of trunks.entries()) {
      const region = Math.min(bottom, height) - top;
      const { canvas, ratio } = tree;
      ctx.save();
      ctx.translate(side * width, top);
      ctx.scale(side ? -1 : 1, 1);
      ctx.drawImage(canvas, 0, top * ratio, canvas.width, region * ratio, 0, 0, canvas.width / ratio, region);
      ctx.restore();
    }
    if (bottom > height - 310) {
      for (const side of [0, 1]) {
        const reach = Math.min(510, width * 0.32, Math.max(width * 0.24, (width - 690) / 2));
        ctx.save();
        ctx.translate(side * width, height);
        ctx.scale(side ? -1 : 1, 1);
        const heightScale = reach / 450;
        const { surface, stems } = banks[side];
        ctx.scale(heightScale, heightScale);
        ctx.drawImage(surface, 0, -200, 450, 200);
        const gust = wind(height);
        for (const { leaf, x, lean, phase } of stems) {
          ctx.save();
          ctx.translate(x, 3);
          ctx.rotate(lean + gust * 0.048 + Math.sin(time * 1.55 + phase) * 0.026);
          ctx.drawImage(leaf, -33, -leaf.height / 2, 66, leaf.height / 2);
          ctx.restore();
        }
        ctx.restore();
      }
    }
    canopyLight(ctx, width, top, bottom, dark, time, wind);
    if (!dark) pollen(ctx, width, top, bottom, time, wind);
    for (let i = drops.length - 1; i >= 0; i--) {
      const drop = drops[i],
        age = time - drop.born;
      if (age > 1.25) {
        drops.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = 1 - ease((age - 0.75) * 2);
      dew(ctx, drop.x + wind(drop.y) * age * 11, drop.y + 410 * age * age, drop.r * 0.83, 1.25 + age);
    }
    ctx.globalAlpha = 1;
    for (let i = falling.length - 1; i >= 0; i--) {
      const l = falling[i],
        age = time - l.born;
      if (age > 5 || l.y >= height) {
        falling.splice(i, 1);
        continue;
      }
      l.vy += (370 - 2.65 * l.vy) * dt;
      l.vx += (wind(l.y) * 85 + Math.sin(age * 3.7 + i) * 105 - l.vx) * dt * 3;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      ctx.globalAlpha = 1 - ease((age - 3.5) / 1.5);
      blade(
        ctx,
        leaves[l.tint],
        l.x,
        l.y,
        l.turn + age * 1.3 + Math.sin(age * 3.7) * 0.8,
        l.length,
        l.fold * Math.cos(age * 4.3),
      );
    }
    ctx.globalAlpha = 1;
    const box = frame.getBoundingClientRect();
    const startY = box.top + scroll;
    for (const f of flies) {
      const base = f.level * height;
      // Only the fireflies near the opening travel out of the frame.
      const elapsed = reduced.matches || base > startY + view ? 1 : ease((time - f.seed * 0.76) / 2.05);
      if (elapsed === 1 && (base < top - 100 || base > bottom + 100)) continue;
      const swing = time * (0.39 + f.depth * 0.46) + f.phase;
      const near = width < 800 ? width * 0.12 : (width - 670) * 0.49;
      let x = (0.08 + 0.88 * f.seed) * near + Math.sin(swing) * 37 + Math.cos(swing * 2.3) * 9;
      if (f.side) x = width - x;
      let y = base + 37 * Math.sin(swing * 0.86) + 15 * Math.cos(swing * 1.9);
      const dist = Math.hypot(x - cursor.x, y - cursor.y);
      const attraction = 0.68 * ease((160 - dist) / 100) * ease((2 - time + moved) / 1.6);
      f.ox += ((cursor.x - x) * attraction - f.ox) * dt * 2.1;
      f.oy += ((cursor.y - y) * attraction - f.oy) * dt * 2.1;
      x += f.ox;
      y += f.oy;
      const rest = branches[Math.floor(f.level * branches.length)];
      if (
        rest &&
        time - rest.appeared > 1.9 &&
        f.seed < 0.27 &&
        rest.side === f.side &&
        Math.abs(base - rest.top) < 230
      ) {
        const l = rest.leaves[Math.floor(f.depth * rest.leaves.length)];
        const perch =
          ease((Math.sin(time * 0.56 + f.phase) - 0.22) * 2) * ease((time - rest.last - 0.7) / 1.6);
        if (l && time - l.lost > 8) {
          x += (l.x + Math.cos(l.turn) * l.length * 0.6 - x) * perch;
          y += (l.y + Math.sin(l.turn) * l.length * 0.6 - y) * perch;
        }
      }
      const origin = box.left + (f.side ? 0.96 : 0.04) * box.width;
      f.x = origin + (x - origin) * elapsed + Math.sin(elapsed * Math.PI) * Math.sin(f.phase) * 72;
      f.y = startY + box.height * f.seed + (y - startY - box.height * f.seed) * elapsed;
      f.ox += f.vx * dt;
      f.oy += f.vy * dt;
      f.vx *= Math.exp(-dt * 2);
      f.vy *= Math.exp(-dt * 2);
      if (f.y < top - 28 || f.y > bottom + 28) continue;
      const pulse = 0.19 + 0.8 * (0.5 + 0.5 * Math.sin(time * (1.3 + f.seed) + f.phase)) ** 2;
      const shift = fireflyShift(lanterns, f, f.x, f.y - scroll, f.phase, pulse);
      const strength = shift?.strength ?? 0;
      glow(
        f.x + (shift?.dx ?? 0),
        f.y + (shift?.dy ?? 0),
        (8 + f.depth * 16) * (1 + 0.72 * strength),
        pulse + (1 - pulse) * strength * 0.86,
      );
    }
    if (!reduced.matches) schedule();
  }
  function schedule() {
    if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
  }
  function refresh() {
    dirty = true;
    schedule();
  }
  const observer = new ResizeObserver(refresh);
  observer.observe(shell);
  const theme = new MutationObserver(refresh);
  theme.observe(root, { attributes: true, attributeFilter: ["data-professional-theme"] });
  window.addEventListener("resize", refresh);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("pointermove", brush, { passive: true });
  window.addEventListener("pointerdown", brush, { passive: true });
  document.addEventListener("visibilitychange", schedule);
  reduced.addEventListener("change", refresh);
  schedule();
  return () => {
    delete shell.dataset.forest;
    cancelAnimationFrame(raf);
    observer.disconnect();
    theme.disconnect();
    window.removeEventListener("resize", refresh);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("pointermove", brush);
    window.removeEventListener("pointerdown", brush);
    document.removeEventListener("visibilitychange", schedule);
    reduced.removeEventListener("change", refresh);
  };
}
