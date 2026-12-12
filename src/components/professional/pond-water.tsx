"use client";

import { useEffect, useRef } from "react";
import { createPondRipples } from "./artwork-ripples";
import { createArtworkSurface } from "./artwork-water";
import { pondSurface } from "./pond-surface";
import { loadArtworkImage, makePagePond, type ArtworkViewport } from "./page-artwork-scenes";

const floats = [
  ".ascii-frame-slot", ".artwork-controls", ".folio-intro-actions", ".folio-keyboard",
  ".folio-career-details", ".folio-contact-panel", ".folio-space-card", ".folio-project-print:not(.folio-preview-cover)",
  ".folio-github", ".folio-footer-actions", ".folio-home-wordmark", ".folio-theme-toggle svg", ".folio-section-dock", ".sk-vinyl-deck", ".sk-vinyl-rack",
].join(", ");

function surface(w: number, y: number, t: number) {
  const path = new Path2D();
  for (let x = 0; x < w + 8; x += 8) {
    path.lineTo(x, y + 7 * Math.sin(x * .014 + t * 2) + 4 * Math.sin(x * .033 - t * 2.7)
      + 2 * Math.sin(x * .073 + t * 3.5));
  }
  return path;
}

export function PondWater({ active }: { active: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const selected = useRef(active);
  const resume = useRef<() => void>(() => {});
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
      if (running || !selected.current) return;
      running = true;
      start().catch(() => {
        if (!disposed) {
          running = false;
          element.replaceChildren();
          delete element.dataset.filled;
        }
      });
    }
    async function start() {
      const [background, reflections, ...fish] = await Promise.all(["pond-water", "pond-reflections", "kohaku", "sanke", "ogon"]
        .map(name => loadArtworkImage(`/artwork/${name}.webp`)));
      if (disposed || !shell) return;
      if (!selected.current) {
        running = false;
        return;
      }
      let level = 0;
      element.dataset.filled = "true";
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
      let waterline = Infinity;

      const items = Array.from(shell.querySelectorAll<HTMLElement>(floats));
      const animations = new Map<HTMLElement, Animation>();
      function float(y: number) {
        if (reduced.matches || !selected.current || animations.size === items.length) return;
        items.forEach((item, index) => {
          if (animations.has(item) || (y > 0 && item.getBoundingClientRect().bottom < y)) return;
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
        if (event.clientY < waterline || !ripples) return;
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
        level = reduced.matches ? Number(selected.current) : Math.max(0, Math.min(1, level + delta / (selected.current ? 6 : -1.8)));
        if (!selected.current && !level) {
          cleanup();
          cleanup = () => {};
          running = false;
          resume.current = wake;
          return;
        }
        const progress = level * (.48 + .52 * level * (3 - 2 * level));
        waterline = h + 36 - (h + 72) * progress;
        if (reduced.matches) {
          animations.forEach(animation => animation.cancel());
          animations.clear();
        } else float(waterline);
        ctx.clearRect(0, 0, w, h);
        school.draw(ctx, view, swimTime, w < 900 ? .32 : .88);
        // Stop solving the full viewport grid once the last tap has settled.
        if (time < rippleUntil) {
          rippleTime += dt;
          ripples.advance(rippleTime, () => {});
        }
        if (water) {
          water.draw(ripples, time, waterline, view.dark);
        } else if (fallback) {
          fallback.clearRect(0, 0, w, h);
          fallback.save();
          const wave = surface(w, waterline, time);
          wave.lineTo(w, h + 36);
          wave.lineTo(0, h + 36);
          fallback.clip(wave);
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
