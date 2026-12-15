import { freezeGlass, freezeDuration } from "./frost-transition";
import { sampleContour } from "./ascii-theme-transition";
import { frostPane, type FrostPane } from "./window-frost";
import { randomStream, tau } from "./grove-botany";
import type { ArtworkViewport } from "./page-artwork-scenes";

type Pen = CanvasRenderingContext2D;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

// Sample the actual mask curves, including the offset used on the right.
function contourIce(shell: HTMLElement) {
  const rand = randomStream(187);
  const lines = Array.from(shell.querySelectorAll<SVGPathElement>(".folio-contour-masks path"), (path) => {
    const right = !!path.closest("#folio-contour-right");
    const matrix = path.getCTM();
    const points: { x: number; y: number; r: number; a: number }[] = [];
    // Sample in design pixels and convert to fractions for scroll and resize.
    if (matrix)
      sampleContour(path, new DOMMatrixReadOnly().scale(640, 3200).multiply(matrix), (x, y) => {
        if (x >= 0 && y >= 0 && y <= 3200 && rand() < 0.42)
          points.push({ x: x / 640, y: y / 3200, r: rand(), a: rand() * tau });
      });
    return { points, right };
  });
  const el = shell.querySelector<HTMLElement>(".folio-contours");
  return (c: Pen, view: ArtworkViewport, time: number) => {
    if (!el || time < 0.28 || time > 3.5) return;
    const width = el.offsetWidth;
    c.save();
    c.strokeStyle = view.dark ? "#c5eaff" : "#5086ac";
    c.lineWidth = 0.8;
    for (const line of lines) {
      for (const p of line.points) {
        const y = p.y * view.pageHeight - view.scroll;
        if (y < 0 || y > view.height) continue;
        const x = line.right ? view.width - p.x * width : p.x * width;
        const t = clamp((time - 0.28 - (y / view.height) * 0.94 - p.r * 0.32) / 1.8);
        if (t <= 0 || t >= 1) continue;
        c.globalAlpha = Math.sin(t * Math.PI) * 0.72;
        const radius = (1 + 6 * p.r) * ease(t * 2.1);
        c.beginPath();
        for (let k = 0; k < 3; k++) {
          const a = p.a + (k * Math.PI) / 3;
          const u = radius * Math.cos(a),
            v = radius * Math.sin(a);
          c.moveTo(x - u * 0.55, y - v * 0.55);
          c.lineTo(x + u, y + v);
        }
        c.stroke();
      }
    }
    c.restore();
  };
}

export function alpineScene(shell: HTMLElement, requestPaint?: () => void) {
  const rand = randomStream(712);
  const flakes = Array.from({ length: 230 }, () => ({ a: rand() * tau, d: rand(), r: 0.6 + rand() * 2.1 }));
  const frame = shell.querySelector(".ascii-art-frame");
  let trace: ReturnType<typeof contourIce> | undefined;
  let panes: FrostPane[] = [];
  let building: ReturnType<typeof frostPane> | undefined;
  let w = 0,
    h = 0,
    night = false,
    still = false,
    travel = 0;
  let sill: FrostPane | undefined;
  let sillBuild: ReturnType<typeof frostPane> | undefined;
  let bottom = Infinity;
  let sillStart = Infinity;
  let frost: ReturnType<typeof freezeGlass> | undefined;
  let render:
    (ReturnType<typeof freezeGlass> extends Generator<unknown, infer Draw> ? Draw : never) | undefined;
  let transition:
    { start: number; toDark: boolean; apply: () => void; finish: () => void; changed: boolean } | undefined;
  const startFreeze = (event: Event) => {
    if (still || !w || !h) return;
    event.preventDefault();
    const { apply, finish, toDark } = (event as CustomEvent).detail;
    transition = { apply, finish, toDark, changed: false, start: 0 };
  };
  shell.addEventListener("alpine-freeze", startFreeze);
  function finishFreeze() {
    if (!transition) return;
    if (!transition.changed) transition.apply();
    transition.finish();
    transition = undefined;
  }

  let previous: { x: number; y: number; at: number } | undefined;
  let drawingTouch = false;
  let wetUntil = 0;
  const interactive = 'button,a,input,textarea,select,[role="slider"],[contenteditable]';
  function blocked(target: EventTarget | null) {
    return target instanceof Element && !!target.closest(interactive);
  }
  function hit(x: number, y: number) {
    return (
      sill?.hit(x, bottom - y) || panes.some((pane, i) => pane.hit(i % 2 ? w - x : x, i >= 2 ? h - y : y))
    );
  }
  function brush(x: number, y: number, finger: boolean) {
    const at = performance.now() / 1000;
    const from = previous && at - previous.at < 0.18 ? previous : { x, y };
    const dx = x - from.x,
      dy = y - from.y;
    const distance = Math.hypot(dx, dy);
    if (previous && distance < 2 && from === previous) return;
    previous = { x, y, at };
    const radius = finger ? Math.min(22, w * 0.038) : Math.max(9, Math.min(19, w * 0.013));
    const steps = Math.max(1, Math.ceil(distance / (radius * 0.27)));
    let touched = false;
    for (let j = 1; j <= steps; j++) {
      const px = from.x + (dx * j) / steps,
        py = from.y + (dy * j) / steps;
      if (sill?.contains(px, bottom - py, radius)) {
        sill.wipe(px, bottom - py, radius, at, Math.atan2(-dy, dx));
        touched = true;
      }
      for (const [i, pane] of panes.entries()) {
        const u = i % 2 ? w - px : px,
          v = i >= 2 ? h - py : py;
        if (!pane.contains(u, v, radius)) continue;
        const angle = Math.atan2(i >= 2 ? -dy : dy, i % 2 ? -dx : dx);
        pane.wipe(u, v, radius, at, angle);
        touched = true;
      }
    }
    if (touched) {
      wetUntil = at + 9;
      requestPaint?.();
    }
  }
  function reset() {
    previous = undefined;
    drawingTouch = false;
  }
  function mouse(e: PointerEvent) {
    if (e.pointerType === "touch" || !e.isPrimary) return;
    if (blocked(e.target)) {
      reset();
      return;
    }
    brush(e.clientX, e.clientY, false);
  }
  function touchStart(e: TouchEvent) {
    reset();
    if (e.touches.length !== 1 || blocked(e.target)) return;
    const { clientX: x, clientY: y } = e.touches[0];
    drawingTouch = hit(x, y);
    if (drawingTouch) brush(x, y, true);
  }
  function touchMove(e: TouchEvent) {
    if (e.touches.length !== 1) return reset();
    if (!drawingTouch) return;
    if (e.cancelable) e.preventDefault();
    brush(e.touches[0].clientX, e.touches[0].clientY, true);
  }
  const events = new AbortController();
  const passive = { signal: events.signal, passive: true };
  window.addEventListener("pointermove", mouse, passive);
  window.addEventListener("pointerdown", mouse, passive);
  window.addEventListener("touchstart", touchStart, passive);
  window.addEventListener("touchmove", touchMove, { signal: events.signal, passive: false });
  window.addEventListener("touchend", reset, passive);
  window.addEventListener("touchcancel", reset, passive);
  window.addEventListener("blur", reset, passive);
  document.addEventListener("pointerleave", reset, passive);

  function draw(c: Pen, view: ArtworkViewport, time: number, dt: number, reduced: boolean) {
    still = reduced;
    if (w !== view.width || h !== view.height) {
      finishFreeze();
      sill = undefined;
      sillBuild = undefined;
      sillStart = Infinity;
      frost = undefined;
      render = undefined;
      panes = [];
      building = undefined;
      w = view.width;
      h = view.height;
      reset();
    }
    night = view.dark;
    const now = performance.now() / 1000;
    if (now < wetUntil) requestPaint?.();
    if (transition?.start) {
      const progress = clamp((performance.now() - transition.start) / freezeDuration);
      travel += dt * 30 * Math.sin(Math.PI * progress) ** 2;
    }
    if (!still && time < 3.5) {
      trace ??= contourIce(shell);
      trace(c, view, time);
      const box = frame?.getBoundingClientRect();
      if (box) {
        c.save();
        c.fillStyle = night ? "#e8f6ff" : "#719cba";
        for (const f of flakes) {
          const t = clamp((time - 0.8 * f.d) / 2.5);
          if (!t || t === 1) continue;
          const dx = Math.cos(f.a),
            dy = Math.sin(f.a);
          const edge = 0.48 / Math.max(Math.abs(dx), Math.abs(dy));
          const speed = (1 - (1 - t) ** 2) * (0.44 + 0.5 * f.d);
          const x =
            box.left +
            box.width * (0.5 + edge * dx) +
            dx * w * 0.55 * speed +
            28 * t * Math.sin(f.a * 7 + t * 4);
          const y = box.top + box.height * (0.5 + edge * dy) + dy * h * 0.38 * speed + 132 * t * t;
          c.globalAlpha = Math.sin(t * Math.PI) * 0.8;
          c.beginPath();
          c.ellipse(x, y, f.r * (1.8 - t), f.r * 0.64, f.a, 0, tau);
          c.fill();
        }
        c.restore();
      }
    } else trace = undefined;
    const width = w < 700 ? Math.min(79, w * 0.185) : Math.min(440, Math.max(w * 0.175, (w - 800) * 0.43));
    const height = Math.min(h * 0.585, width * (w < 950 ? 1.7 : 2.55));
    // Prepare the next corner while the frame blows open, in short slices.
    const deadline = performance.now() + 6;
    while (panes.length < 4 && (still || performance.now() < deadline)) {
      building ??= frostPane(width, height, 309 + panes.length * 417);
      const step = building.next();
      if (step.done) {
        panes.push(step.value);
        building = undefined;
      }
    }
    bottom = view.pageHeight - view.scroll;
    const sillHeight = w < 820 ? 114 : 144;
    if (bottom < h + 600 && !sill) {
      sillBuild ??= frostPane(w, sillHeight, 5912, true);
      while (still || performance.now() < deadline) {
        const step = sillBuild.next();
        if (step.done) {
          sill = step.value;
          sillBuild = undefined;
          break;
        }
      }
    }
    if (sill && bottom < h + sillHeight) {
      sillStart = Math.min(time, sillStart);
      c.save();
      c.translate(0, bottom);
      c.scale(1, -1);
      c.globalAlpha = night ? 0.68 : 0.78;
      sill.draw(c, still ? 1 : clamp((time - sillStart) / 1.8), now, night, 1, -1);
      c.restore();
    }
    for (let i = 0; i < panes.length; i++) {
      const t = still ? 1 : clamp((time - 0.83 - i * 0.24) / 4.42);
      if (!t) continue;

      c.save();
      c.translate(i % 2 ? w : 0, i >= 2 ? h : 0);
      c.scale(i % 2 ? -1 : 1, i >= 2 ? -1 : 1);
      c.globalAlpha = (night ? 0.8 : 0.86) * ease(t * 4) * (w < 700 ? 0.6 : 1);
      const light = c.createRadialGradient(0, 0, 0, 0, 0, width * 1.12);
      light.addColorStop(0, night ? "#24496e9e" : "#cfe7f599");
      light.addColorStop(0.48, night ? "#10264175" : "#dceef748");
      light.addColorStop(1, night ? "#07122400" : "#ecf8ff00");
      c.fillStyle = light;
      c.fillRect(0, 0, width * 1.12, width * 1.12);
      panes[i].draw(c, t, now, night, i % 2 ? -1 : 1, i >= 2 ? -1 : 1);
      c.restore();
    }
    if (!still && !render && panes.length === 4 && (time > 5.6 || transition)) {
      frost ??= freezeGlass(
        w,
        h,
        panes.map((p) => p.texture()),
      );
      const until = performance.now() + 5;
      while (performance.now() < until) {
        const step = frost.next();
        if (step.done) {
          render = step.value;
          frost = undefined;
          break;
        }
      }
    }
  }
  function drawFreeze(c: Pen) {
    if (!render || !transition) return;
    const now = performance.now();
    if (!transition.start) transition.start = now;
    const t = clamp((now - transition.start) / freezeDuration);
    render(c, t, transition.toDark);
    if (t >= 0.5 && !transition.changed) {
      transition.changed = true;
      transition.apply();
    }
    if (t >= 1) finishFreeze();
  }
  return {
    travel: () => travel,

    draw,
    drawFreeze,
    dispose() {
      events.abort();
      shell.removeEventListener("alpine-freeze", startFreeze);
      finishFreeze();
    },
  };
}
