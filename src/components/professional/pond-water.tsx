"use client";

import { useEffect, useRef } from "react";
import { createPondRipples } from "./artwork-ripples";
import { createArtworkSurface } from "./artwork-water";
import { pondSurface } from "./pond-surface";
import { drainMask, pondSpill, spillPath, type PondSpill } from "./pond-spill";
import { loadArtworkImage, makePagePond, type ArtworkViewport } from "./page-artwork-scenes";

const floats = [
  ".ascii-frame-slot > .ascii-art-frame", ".artwork-controls", ".folio-intro-actions", ".folio-keyboard",
  ".folio-career-details", ".folio-contact-panel", ".folio-space-card", ".folio-project-print:not(.folio-preview-cover)",
  ".folio-github", ".folio-footer-actions", ".folio-home-wordmark", ".folio-theme-toggle svg", ".folio-section-dock", ".sk-vinyl-deck", ".sk-vinyl-rack",
].join(", ");

function drawSpillingKoi(ctx: CanvasRenderingContext2D, fish: HTMLImageElement[], spill: PondSpill, level: number) {
  for (let i = 0; i < 7; i++) {
    const image = fish[i % fish.length];
    const progress = Math.min(1, Math.max(0, (level - .06 - i * .012) / .42));
    if (!progress || progress === 1) continue;
    const angle = i * 2.4 + .36 * Math.sin(progress * 4 + i);
    const reach = spill.radius * (.42 + .19 * Math.sin(i * 5) + .28 * progress);
    const size = (62 + (i % 4) * 12) * Math.min(1, ctx.canvas.width / 700);
    const thickness = size * image.height / image.width;
    ctx.save();
    ctx.globalAlpha = .86 * Math.min(1, progress * 6, (1 - progress) * 4);
    ctx.translate(spill.x + Math.cos(angle) * reach, spill.y + Math.sin(angle) * reach);
    ctx.rotate(angle + .22 * Math.sin(progress * 11 + i));
    ctx.drawImage(image, -size / 2, -thickness / 2, size, thickness);
    ctx.restore();
  }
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
      element.dataset.filled = "true";
      const pane = stage.querySelector<HTMLElement>(".pond-pane");
      const impactX = parseFloat(pane?.style.getPropertyValue("--impact-x") || "50");
      const impactY = parseFloat(pane?.style.getPropertyValue("--impact-y") || "50");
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
        // Give scrolling priority on phones once the fill has settled.
        if (mobile.matches && !reduced.matches && level === 1 && selected.current && window.scrollY !== scrollY) {
          scrollY = window.scrollY;
          previous = now;
          return schedule();
        }
        const elapsed = now - previous;
        if (!reduced.matches && elapsed < (mobile.matches ? 48 : 30)) return schedule();
        const delta = previous ? Math.min(.25, elapsed / 1000) : 0;
        const dt = Math.min(.1, delta);
        previous = now;
        time += dt;
        swimTime += dt;
        const { width: w, height: h } = view;
        view.dark = document.documentElement.dataset.professionalTheme === "dark";
        level = reduced.matches ? Number(selected.current) : Math.max(0, Math.min(1, level + delta / (selected.current ? 4.8 : -3.6)));
        if (!selected.current && !level) {
          cleanup();
          cleanup = () => {};
          running = false;
          resume.current = wake;
          drained.current();
          return;
        }
        if (level !== 1 || renderedLevel !== 1 || !spill) {
          const rect = stage!.getBoundingClientRect();
          const x = rect.left + rect.width * impactX / 100;
          const y = rect.top + rect.height * impactY / 100;
          spill = pondSpill(w, h, x, y, level);
          const mask = level === 1 ? "inset(100%)" : drainMask(spill, rect, time);
          artwork!.style.setProperty("--pond-drain", mask);
          const fade = Math.min(1, Math.max(0, (level - .05) / .1));
          artwork!.style.setProperty("--shard-opacity", String(1 - fade));
        }
        renderedLevel = level;
        if (reduced.matches) {
          animations.forEach(animation => animation.cancel());
          animations.clear();
        } else float(spill.y - spill.radius);
        ctx.clearRect(0, 0, w, h);
        const schoolOpacity = Math.min(1, Math.max(0, (level - .29) * 4));
        school.draw(ctx, view, swimTime, schoolOpacity * (w < 900 ? .32 : .88));
        if (level < .56) drawSpillingKoi(ctx, fish, spill, level);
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
