const marks = "+*#x%=:;";
type Glyph = { fixed: boolean; x: number; y: number; dx: number; dy: number; delay: number; part: boolean; size: number };
type Sample = (x: number, y: number) => void;

const maskSteps = 48;
const breakupStart = .05;
const breakupEnd = .43;
const rebuildStart = .57;
const rebuildEnd = .97;

function phase(progress: number, start: number, end: number) {
  return Math.max(0, Math.min(1, (progress - start) / (end - start)));
}

function ease(progress: number) {
  return progress * progress * (3 - 2 * progress);
}
const emptyMask = "linear-gradient(transparent, transparent)";
const fragmentShapes = [
  [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  [[1, 0], [1, 2]],
];
let masks: string[] | undefined;
const maskImages: HTMLImageElement[] = [];

function fragmentMasks() {
  if (masks) return masks;
  // Every frame uses the same tile geometry, with each piece following its own breakup point.
  masks = Array.from({ length: maskSteps + 1 }, (_, frame) => {
    if (frame === 0) return "linear-gradient(black, black)";
    if (frame === maskSteps) return emptyMask;
    const opacitySteps = 12;
    const paths = Array<string>(opacitySteps + 1).fill("");
    const rect = (x: number, y: number, size: number, opacity: number) => {
      const side = Number(size.toFixed(2));
      const alpha = Math.round(opacity * opacitySteps);
      if (side > 0 && alpha > 0) {
        paths[alpha] += `M${x.toFixed(2)} ${y.toFixed(2)}h${side}v${side}h-${side}z`;
      }
    };
    for (let row = 0; row < 9; row++) {
      for (let column = 0; column < 9; column++) {
        const start = ((column * 31 + row * 17 + column * row * 13) % 29) / 58;
        const age = phase(frame / maskSteps, start, start + .5);
        const x = column * 12;
        const y = row * 12;
        const split = ease(phase(age, .30, .70));
        if (split < 1) {
          const size = 12 - 4 * ease(phase(age, 0, .70));
          const inset = (12 - size) / 2;
          rect(x + inset, y + inset, size, 1 - split);
        }
        if (split > 0 && age < 1) {
          const fade = 1 - ease(phase(age, .55, 1));
          const size = 2.7 * (.55 + .45 * fade);
          const shape = fragmentShapes[(row + column) % fragmentShapes.length];
          for (const [px, py] of shape) {
            rect(x + 6 + (px - 1) * 2.7 - size / 2, y + 6 + (py - 1) * 2.7 - size / 2, size, split * fade);
          }
        }
      }
    }
    const fragments = paths.map((path, alpha) => path
      ? `<path opacity="${(alpha / opacitySteps).toFixed(2)}" d="${path}"/>`
      : "").join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" fill="white">${fragments}</svg>`;
    const url = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    const image = new Image();
    image.src = url;
    maskImages.push(image);
    return `url("${url}")`;
  });
  return masks;
}

export function sampleContour(path: SVGPathElement, scale: DOMMatrixReadOnly, sample: Sample) {
  // The shipped contours consist of absolute move, cubic, and smooth cubic commands.
  const tokens = path.getAttribute("d")?.match(/[a-df-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) ?? [];
  if (tokens.some(token => /^[a-z]$/i.test(token) && !/^[MCS]$/.test(token))) return;
  let index = 0;
  let mode = "M";
  const read = () => scale.transformPoint(new DOMPoint(Number(tokens[index++]), Number(tokens[index++])));
  let from = new DOMPoint();
  let handle = from;
  while (index < tokens.length) {
    if (/^[MCS]$/.test(tokens[index])) mode = tokens[index++];
    if (mode === "M") {
      from = read();
      handle = from;
      continue;
    }
    const a = mode === "C" ? read() : new DOMPoint(2 * from.x - handle.x, 2 * from.y - handle.y);
    const b = read();
    const to = read();
    const steps = Math.max(1, Math.min(2048, Math.ceil(
      (Math.hypot(a.x - from.x, a.y - from.y) + Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(to.x - b.x, to.y - b.y)) / 4,
    )));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      sample(
        u ** 3 * from.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t ** 3 * to.x,
        u ** 3 * from.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t ** 3 * to.y,
      );
    }
    from = to;
    handle = b;
  }
}

const pageParts = [
  "header > *", ".folio-section-dock", ".artwork-frame .ascii-art-frame", ".artwork-frame .artwork-caption",
  ".listening-room > *", ".folio-all-projects-grid > li", "main > :not(.artwork-frame, .listening-room, .folio-all-projects-grid)",
  ".folio-footer",
].join(", ");

function collectGlyphs(shell: HTMLElement, width: number) {
  const scroll = window.scrollY;
  const height = document.documentElement.scrollHeight;
  const glyphs: Glyph[] = [];
  const occupied = new Set<string>();
  const add = (x: number, y: number, part: boolean, size: number, fixed = false) => {
    const i = glyphs.length;
    const angle = i * 2.39996;
    const spread = part ? 12 + i % 7 * 5 : 7 + i % 11 * 2.4;
    let dx = Math.cos(angle) * spread;
    let dy = Math.sin(angle) * spread;
    if (!part) {
      // Let fragments near the viewport edge scatter back into view.
      if (x + dx < 0 || x + dx > width) dx = -dx;
      if (y + dy < 0 || y + dy > height) dy = -dy;
    }
    glyphs.push({ fixed, x, y, dx, dy, delay: i % 13 * .006, part, size });
  };

  // Sample in document coordinates once. The dock stays in viewport coordinates.
  for (const element of shell.querySelectorAll<HTMLElement>(pageParts)) {
    if (element.matches(".sr-only, [hidden]")) continue;
    const box = element.getBoundingClientRect();
    if (box.width < 5 || box.height < 5 || box.right < 0 || box.left > width) continue;
    const style = getComputedStyle(element);
    if (style.visibility !== "visible") continue;
    const fixed = style.position === "fixed";
    const left = Math.max(0, box.left);
    const top = box.top + (fixed ? 0 : scroll);
    const right = Math.min(width, box.right);
    const bottom = top + box.height;
    const step = Math.max(15, Math.ceil(Math.sqrt((right - left) * (bottom - top) / 470)));
    let row = 0;
    for (let y = Math.min(top + step / 2, (top + bottom) / 2); y < bottom; y += step, row++) {
      let column = 0;
      for (let x = Math.min(left + step / 2, (left + right) / 2); x < right; x += step, column++) {
        if ((row * 5 + column * 3) % 11 < 2 && box.width > step * 2) continue;
        const cell = `${Math.round(x / 14)}:${Math.round(y / 14)}`;
        if (!fixed && occupied.has(cell)) continue;
        if (!fixed) occupied.add(cell);
        add(x, y, true, 14, fixed);
      }
    }
  }

  for (const contour of shell.querySelectorAll<HTMLElement>(".folio-contours")) {
    const box = contour.getBoundingClientRect();
    const right = contour.dataset.side === "right";
    const mask = shell.querySelector(`#folio-contour-${right ? "right" : "left"}`);
    const size = Math.round(Math.min(12, Math.max(6, box.width * .046)));
    const spacing = size + 4;
    // Each stroke gets its own samples. Nearby strokes can share a screen cell,
    // and a dense component must not consume the budget for the contours.
    for (const [index, path] of [...mask?.querySelectorAll("path") ?? []].entries()) {
      let matrix = new DOMMatrixReadOnly();
      for (let node: Element | null = path; node instanceof SVGGraphicsElement; node = node.parentElement) {
        const transforms = node.transform.baseVal;
        let local = new DOMMatrixReadOnly();
        for (let i = 0; i < transforms.numberOfItems; i++) local = local.multiply(transforms.getItem(i).matrix);
        matrix = local.multiply(matrix);
      }
      const scale = new DOMMatrixReadOnly().translate(right ? box.right : box.left, box.top + scroll)
        .scale(right ? -box.width : box.width, box.height).multiply(matrix);
      let previous: { x: number; y: number } | undefined;
      let distance = 0;
      const firstGap = spacing * (.6 + (index % 3) * .2);
      sampleContour(path, scale, (x, y) => {
        if (x < Math.max(0, box.left) || x > Math.min(width, box.right) ||
          y < Math.max(0, box.top + scroll) || y > Math.min(height, box.bottom + scroll)) {
          previous = undefined;
          return;
        }
        if (!previous) {
          add(x, y, false, size);
          distance = spacing - firstGap;
        } else {
          distance += Math.hypot(x - previous.x, y - previous.y);
          if (distance >= spacing) {
            add(x, y, false, size);
            distance -= spacing;
          }
        }
        previous = { x, y };
      });
    }
  }
  return glyphs;
}

export function prepareAsciiTheme(shell: HTMLElement, next: "dark" | "light") {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context || !window.DOMMatrixReadOnly) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const glyphs = collectGlyphs(shell, width);
  if (!glyphs.length) return;
  const fragments = fragmentMasks();

  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.className = "folio-theme-glyphs";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = Math.ceil(width * ratio);
  canvas.height = Math.ceil(height * ratio);
  context.scale(ratio, ratio);
  context.textAlign = "center";
  context.textBaseline = "middle";
  const palette = getComputedStyle(shell);
  const oldTone = palette.getPropertyValue(`--folio-accent-${next === "dark" ? "light" : "dark"}`).trim();
  const newTone = palette.getPropertyValue(`--folio-accent-${next}`).trim();

  return {
    canvas,
    ready: Promise.all(maskImages.map(image => image.decode())),
    play(signal: AbortSignal, apply: () => void) {
      return new Promise<void>(resolve => {
        if (signal.aborted) { resolve(); return; }
        let frame = 0;
        let previousMask = -1;
        let applied = false;
        const start = performance.now();
        function finish() {
          cancelAnimationFrame(frame);
          signal.removeEventListener("abort", finish);
          resolve();
        }
        const draw = (now: number) => {
          const progress = phase(now - start, 0, 1560);
          const scroll = window.scrollY;
          context.clearRect(0, 0, width, height);
          const breakup = ease(phase(progress, breakupStart, breakupEnd));
          const rebuild = ease(phase(progress, rebuildStart, rebuildEnd));
          const mask = Math.round(maskSteps * breakup * (1 - rebuild));
          if (mask !== previousMask) {
            shell.style.setProperty("--folio-theme-fragments", fragments[mask]);
            previousMask = mask;
          }
          // Swap the live content while the page is completely fragmented.
          if (!applied && progress >= .5) {
            apply();
            applied = true;
          }
          const handoff = ease(phase(progress, .19, .81));
          const shade = Math.round(255 * (next === "dark" ? 1 - handoff : handoff));
          shell.style.setProperty("--folio-theme-sky", `rgb(${shade} ${shade} ${shade})`);
          if (progress >= 1) { finish(); return; }
          context.fillStyle = `color-mix(in srgb, ${oldTone || "#6486ed"}, ${newTone || "#6486ed"} ${handoff * 100}%)`;
          let fontSize = 0;
          glyphs.forEach((glyph, index) => {
            const y = glyph.y - (glyph.fixed ? 0 : scroll);
            if (y < -56 || y > height + 56) return;
            if (fontSize !== glyph.size) {
              fontSize = glyph.size;
              context.font = `650 ${fontSize}px ui-monospace, monospace`;
            }
            const appear = ease(phase(progress - glyph.delay, breakupStart, breakupEnd));
            const settle = ease(phase(progress + glyph.delay, rebuildStart, rebuildEnd));
            const drift = appear * (1 - settle);
            const opacity = glyph.part ? Math.min(1, drift * 1.22) : appear * (1 - settle ** 2);
            context.globalAlpha = opacity * (.75 + index % 5 * .06);
            context.fillText(marks[index % marks.length],
              glyph.x + glyph.dx * drift, y + glyph.dy * drift);
          });
          frame = requestAnimationFrame(draw);
        };
        signal.addEventListener("abort", finish, { once: true });
        frame = requestAnimationFrame(draw);
      });
    },
  };
}
