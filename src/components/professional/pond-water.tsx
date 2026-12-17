"use client";

import { useEffect, useRef } from "react";
import { drawDivingKoi } from "./artwork-pond";
import { createPondRipples } from "./artwork-ripples";
import { createArtworkSurface } from "./artwork-water";
import { pondSurface } from "./pond-surface";
import { drainMask, pondSpill, spillPath, type PondSpill } from "./pond-spill";
import { loadArtworkImage, makePagePond, type ArtworkViewport } from "./page-artwork-scenes";

const floats = [
  ".ascii-frame-slot > .ascii-art-frame", ".folio-intro-actions", ".folio-keyboard",
  ".folio-career-details", ".folio-contact-panel", ".folio-space-card", ".folio-project-print:not(.folio-preview-cover)",
  ".folio-github", ".folio-footer-actions", ".folio-home-wordmark", ".folio-theme-toggle svg", ".folio-section-dock", ".sk-vinyl-deck", ".sk-vinyl-rack",
].join(", ");

// Release one fish at a time. Record its landing so the rising surface
// cannot pull a submerged fish back up into a waterfall.
function createDives() {
  const dives = [1.56, 2.08, 2.47, 3.13, 3.68, 4.22].map((start, index) => ({
    start, side: [0, -1, 1, 0, 1, -1][index], landing: -1, depth: 0,
  }));
  return (ctx: CanvasRenderingContext2D, images: HTMLImageElement[], spill: PondSpill,
    seconds: number, splash: (x: number, y: number) => void) => {
    dives.forEach((dive, i) => {
      const { side, start } = dive;
      const age = seconds - start;
      if (age <= 0 || age > 2.2) return;
      const origin = spill.left + spill.span * (side ? .5 + side * .4 : spill.impact);
      const size = Math.min(62 + i * 3, spill.span * .13);
      const fall = 85 * age + 570 * age ** 2;
      const drift = side * 4 * Math.sqrt(fall) + 4 * Math.sin(age * 6 + i);
      if (dive.landing < 0 && spill.bottom + fall >= spill.surface) {
        dive.landing = age;
        dive.depth = Math.max(0, spill.surface - spill.bottom);
        splash(origin + drift, spill.surface);
      }
      const submerged = dive.landing < 0 ? 0 : age - dive.landing;
      if (submerged > 1.18) return;
      const direction = side || (i % 2 ? -1 : 1);
      const turn = 1 - Math.exp(-submerged * 5);
      const x = origin + drift + direction * submerged * turn * size * 1.6;
      const y = spill.bottom + (dive.landing < 0 ? fall : dive.depth + size * .82 * turn);
      const heading = Math.PI / 2 - direction * (.19 + turn * 1.48) + .13 * Math.sin(age * 9 + i);
      ctx.save();
      ctx.globalAlpha = .85 * Math.min(1, age * 8, (1.18 - submerged) * 1.5);
      drawDivingKoi(ctx, images, i, x, y, size, heading, -direction * turn * (1 - turn) * 3, age * 12 + i);
      ctx.restore();
    });
  };
}

export function PondWater({ active, onDrained }: { active: boolean; onDrained: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const selected = useRef(active);
  const drained = useRef(onDrained);
  const resume = useRef<() => void>(() => {});
  useEffect(() => { drained.current = onDrained; }, [onDrained]);
  useEffect(() => {
    selected.current = active;
    resume.current();
  }, [active]);

  useEffect(() => {
    const element = container.current!;
    const shell = element.closest<HTMLElement>(".professional-shell");
    if (!shell) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = matchMedia("(pointer: coarse)");
    let disposed = false;
    let frame = 0;
    let cleanup = () => {};

    let running = false;
    function wake() {
      if (running) return;
      if (!selected.current) {
        drained.current();
        return;
      }
      running = true;
      start().catch(() => {
        if (!disposed) {
          running = false;
          element.replaceChildren();
          delete element.dataset.filled;
          drained.current();
        }
      });
    }
    async function start() {
      const [background, reflections, ...fish] = await Promise.all(["pond-water", "pond-reflections", "kohaku", "sanke", "ogon"]
        .map(name => loadArtworkImage(`/artwork/${name}.webp`)));
      if (disposed || !shell) return;
      if (!selected.current) {
        running = false;
        drained.current();
        return;
      }
      const artwork = shell.querySelector<HTMLElement>(".artwork-frame");
      const stage = artwork?.querySelector(".ascii-stage");
      if (!artwork || !stage) {
        running = false;
        drained.current();
        return;
      }
      let level = 0;
      const drawDives = createDives();
      element.dataset.filled = "true";
      const pane = stage.querySelector<HTMLElement>(".pond-pane");
      const impactX = parseFloat(pane?.style.getPropertyValue("--impact-x") || "50");
      const layer = document.createElement("canvas");
      const ctx = layer.getContext("2d")!;
      let output = document.createElement("canvas");
      const water = createArtworkSurface(output, layer, background, reflections, pondSurface);
      if (!water) output = document.createElement("canvas");
      const fallback = water ? null : output.getContext("2d");
      output.style.cssText = "width:100%;height:100%;display:block";
      element.replaceChildren(output);
      let ripples: ReturnType<typeof createPondRipples>;
      let rippleTime = 0, rippleUntil = 0;
      const relief = document.createElement("canvas");
      const reliefBrush = fallback ? relief.getContext("2d") : null;
      const view: ArtworkViewport = { width: 0, height: 0, scroll: 0, pageHeight: 0, contourWidth: 0, dark: false };
      let school: ReturnType<typeof makePagePond>;
      let previous = 0;
      let time = 0;
      let swimTime = 0;
      let scrollY = window.scrollY;
      let spill: PondSpill | undefined;
      let renderedLevel = -1;
      let repair = 0;

      const items = Array.from(shell.querySelectorAll<HTMLElement>(floats));
      const animations = new Map<HTMLElement, Animation>();
      function float(y: number) {
        if (reduced.matches || (selected.current && animations.size === items.length)) return;
        items.forEach((item, index) => {
          const animation = animations.get(item);
          if (selected.current && animation) return;
          const afloat = y <= 0 || item.getBoundingClientRect().bottom >= y;
          if (!selected.current) {
            if (afloat || !animation || animation.effect?.getTiming().iterations !== Infinity) return;
            const { translate, rotate } = getComputedStyle(item);
            animation.cancel();
            animations.set(item, item.animate([{ translate, rotate }, { translate: "none", rotate: "none" }],
              { duration: 240, easing: "ease-out" }));
            return;
          }
          if (!afloat) return;
          const lift = item.matches("svg") ? 1.5 : mobile.matches ? 3 : 5 + index % 3;
          const tilt = (index % 2 ? 1 : -1) * (mobile.matches ? .12 : .24);
          animations.set(item, item.animate([
            { translate: "0 0", rotate: "0deg", easing: "ease-in-out" },
            { translate: `1px -${lift}px`, rotate: `${tilt}deg`, easing: "ease-in-out" },
            { translate: "-1px 1px", rotate: `${-tilt * .6}deg`, easing: "ease-in-out" },
            { translate: "0 0", rotate: "0deg", easing: "ease-in-out" },
          ], { duration: 6500 + (index * 593) % 2600, iterations: Infinity }));
        });
      }
      function tap(event: PointerEvent) {
        if (!selected.current || reduced.matches || !event.isPrimary) return;
        if (!spill || !ripples || level < 1 && !ctx.isPointInPath(spillPath(spill, time),
          event.clientX * (layer.width / view.width), event.clientY * (layer.height / view.height))) return;
        ripples.drop(event.clientX, event.clientY);
        rippleUntil = time + 4;
      }
      function schedule() {
        if (!disposed && !frame && !document.hidden) frame = requestAnimationFrame(draw);
      }
      function resize() {
        const w = element.clientWidth, h = element.clientHeight;
        if (!w || !h || (w === view.width && h === view.height)) return;
        view.width = w;
        view.height = h;
        spill = undefined;
        const scale = Math.min(devicePixelRatio, mobile.matches ? 1 : 1.15);
        output.width = layer.width = Math.round(w * scale);
        output.height = layer.height = Math.round(h * scale);
        ripples = createPondRipples(w, h, Math.min(380, Math.ceil(w / 6)));
        rippleTime = rippleUntil = 0;
        ripples.advance(0, () => {});
        relief.width = ripples.normals.width;
        relief.height = ripples.normals.height;
        fallback?.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        school = makePagePond(fish, view);
        swimTime = 0;
        schedule();
      }
      function draw(now: number) {
        frame = 0;
        if (!school) return;
        // Resizing clears the canvas. Paint it once before yielding to scrolling.
        if (spill && mobile.matches && !reduced.matches && level === 1 && selected.current && window.scrollY !== scrollY) {
          scrollY = window.scrollY;
          previous = now;
          return schedule();
        }
        const elapsed = now - previous;
        if (spill && !reduced.matches && elapsed < (mobile.matches ? 48 : 30)) return schedule();
        const delta = previous ? Math.min(.25, elapsed / 1000) : 0;
        const dt = Math.min(.1, delta);
        previous = now;
        time += dt;
        swimTime += dt;
        const { width: w, height: h } = view;
        view.dark = document.documentElement.dataset.professionalTheme === "dark";
        if (selected.current) {
          level = reduced.matches ? 1 : Math.min(1, level + delta / 10);
          repair = 0;
        } else {
          repair = reduced.matches ? 1 : Math.min(1, repair + delta / 3.8);
        }
        if (repair === 1) {
          cleanup();
          cleanup = () => {};
          running = false;
          resume.current = wake;
          drained.current();
          return;
        }
        if (repair > 0) {
          // Seal the breach and assemble the new pane left to right while
          // the surrounding pond contracts towards the frame.
          const rect = stage!.getBoundingClientRect();
          spill ??= pondSpill(w, h, rect, impactX / 100, level);
          spill.flow *= Math.exp(-dt * 10);
          const sweep = Math.max(0, Math.min(1, (repair - .12) / .56));
          const edge = sweep * 120 - 10;
          // Preserve any water still inside the frame on an early repair.
          const remaining = Math.min(1, Math.max(0, (level - .036) / .759));
          const dry = 100 * remaining ** 2 * (3 - 2 * remaining);
          const upper = Math.max(0, edge + 9);
          const lower = Math.max(0, edge + 9 - .18 * dry);
          artwork!.style.setProperty("--pond-drain",
            `polygon(0 0,${upper}% 0,${lower}% ${dry}%,100% ${dry}%,100% 100%,0 100%)`);
          const gather = Math.min(1, repair / .85);
          const radius = Math.hypot(w, h) * (1 - gather) ** 1.65;
          element.style.maskImage = `radial-gradient(circle at ${rect.left + rect.width / 2}px ${rect.top + rect.height / 2}px, black ${radius}px, transparent ${radius + 86}px)`;
          element.style.opacity = String(Math.min(1, (1 - repair) * 4));
        } else if (level !== 1 || renderedLevel !== 1 || !spill) {
          const rect = stage!.getBoundingClientRect();
          spill = pondSpill(w, h, rect, impactX / 100, level);
          const mask = drainMask(rect, level, impactX / 100, time);
          artwork!.style.setProperty("--pond-drain", mask);
          const fade = Math.min(1, Math.max(0, (level - .05) / .1));
          artwork!.style.setProperty("--shard-opacity", String(1 - fade));
        }
        renderedLevel = level;
        if (reduced.matches) {
          animations.forEach(animation => animation.cancel());
          animations.clear();
        } else float(repair > 0 ? h * repair * 1.5 : spill.surface);
        ctx.clearRect(0, 0, w, h);
        const schoolOpacity = Math.min(1, Math.max(0, (level - .19) * 4));
        school.draw(ctx, view, swimTime, schoolOpacity * (w < 900 ? .32 : .88));
        if (!repair && level < .65) {
          drawDives(ctx, fish, spill, level * 10, (x, y) => {
            ripples.drop(x, y);
            rippleUntil = time + 4;
          });
        }
        // Stop solving the full viewport grid once the last tap has settled.
        if (time < rippleUntil) {
          rippleTime += dt;
          ripples.advance(rippleTime, () => {});
        }
        if (water) {
          water.draw(ripples, time, spill, view.dark);
        } else if (fallback) {
          fallback.clearRect(0, 0, w, h);
          fallback.save();
          fallback.clip(spillPath(spill, time));
          fallback.fillStyle = view.dark ? "#0c3444" : "#a5d8d3";
          fallback.fillRect(0, 0, w, h);
          fallback.globalAlpha = .12;
          fallback.drawImage(background, 0, 0, w, h);
          fallback.globalAlpha = 1;
          fallback.drawImage(layer, 0, 0, w, h);
          fallback.globalCompositeOperation = "soft-light";
          fallback.globalAlpha = .22;
          fallback.drawImage(reflections, -30 + 24 * Math.sin(time * .3), -30 + 24 * Math.cos(time * .27), w + 60, h + 60);
          if (reliefBrush && time < rippleUntil) {
            const image = reliefBrush.createImageData(relief.width, relief.height);
            const normals = ripples.normals.data;
            for (let i = 0; i < normals.length; i += 4) {
              const light = 128 + normals[i + 1] - normals[i];
              image.data[i] = image.data[i + 1] = image.data[i + 2] = light;
              image.data[i + 3] = 255;
            }
            reliefBrush.putImageData(image, 0, 0);
            fallback.globalAlpha = .85;
            fallback.drawImage(relief, 0, 0, w, h);
          }
          fallback.restore();
        }
        if (!reduced.matches) schedule();
      }
      const bounds = new ResizeObserver(resize);
      bounds.observe(element);
      const theme = new MutationObserver(schedule);
      theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-professional-theme"] });
      reduced.addEventListener("change", schedule);
      window.addEventListener("pointerdown", tap, { passive: true });
      document.addEventListener("visibilitychange", schedule);
      resume.current = schedule;
      resize();
      cleanup = () => {
        water?.dispose();
        element.style.removeProperty("mask-image");
        element.style.removeProperty("opacity");
        for (const property of ["--pond-drain", "--shard-opacity"]) {
          artwork.style.removeProperty(property);
        }
        element.replaceChildren();
        delete element.dataset.filled;
        bounds.disconnect();
        theme.disconnect();
        animations.forEach(animation => animation.cancel());
        reduced.removeEventListener("change", schedule);
        window.removeEventListener("pointerdown", tap);
        document.removeEventListener("visibilitychange", schedule);
      };
    }
    resume.current = wake;
    wake();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      cleanup();
    };
  }, []);

  return <div ref={container} aria-hidden="true" className="folio-pond pointer-events-none fixed inset-0 -z-1 h-full w-full" />;
}
