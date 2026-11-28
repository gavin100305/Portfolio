"use client";

import { useEffect, useRef, useState } from "react";
import { createDeskCells, DESK_HEIGHT, DESK_WIDTH, type AsciiCell } from "./ascii-scene";

const fallback = `                         .          +
     _________________     .-----------------.
    /________________/|    |    .     ___     |
   |  ______________ | |   |       / . . \\   |
   | |              || |   |   ---(_ . . _)-- |
   | | $ npm run    || |   |        '---'   + |
   | |   build _    || |   |_________________|
   | |______________|| /
   |_________________|/              ( (
         |_____|                    .---.
  ______/_______\\__________________|___|___
 /       [::::::::::]      ()              /|
/_______________________________________ / |
    | |                              | |
    |_|                              |_|`;

const colors = {
  dark: { screen: "#8be5ed", planet: "#d0a66c", ring: "#b8a6e5", leaf: "#80aa88", steam: "#bacde1", star: "#87bddc" },
  light: { screen: "#087588", planet: "#8c592c", ring: "#6a538a", leaf: "#427454", steam: "#52758b", star: "#346e99" },
};

export function AsciiDesk() {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current, figure = layerRef.current;
    if (!canvas || !figure) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const still = document.createElement("canvas");
    const base = still.getContext("2d");
    if (!base) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, previousFrame = 0, start = 0, width = 0, height = 0, columns = 160;
    let cells: AsciiCell[] = [], animatedCells: AsciiCell[] = [], visible = false, mounted = true, initialized = false, finished = false, playing = false;
    let foreground = "#171717", accent = "#2457e6", ink = colors.light;
    const rowCount = () => Math.round(columns * DESK_HEIGHT / DESK_WIDTH);

    const paintCell = (ctx: CanvasRenderingContext2D, cell: AsciiCell, x = cell.x, y = cell.y, alpha = 1, color?: string) => {
      ctx.fillStyle = color ?? (cell.material ? ink[cell.material] : cell.accent ? accent : foreground);
      ctx.globalAlpha = alpha * (cell.accent ? .95 : .48 + cell.strength * .5);
      const radius = width / columns * (.17 + Math.sqrt(cell.strength) * .32);
      ctx.beginPath(); ctx.arc((x+.5)*width/columns, (y+.5)*height/rowCount(), radius, 0, Math.PI*2); ctx.fill();
    };
    const paintActivity = (time: number) => {
      const rows = rowCount();
      const scanProgress = (time % 4400) / 4400;
      const scan = 228 + scanProgress * 83;
      if (!motion.matches) {
        context.fillStyle = ink.screen;
        context.globalAlpha = .19 * Math.sin(scanProgress * Math.PI);
        const step = width / columns;
        for (let x = 276 * width / DESK_WIDTH; x < 419 * width / DESK_WIDTH; x += step * 2) {
          context.fillRect(x, scan * height / DESK_HEIGHT, step * .67, step * .46);
        }
      }
      animatedCells.forEach(cell => {
        if (motion.matches) {
          if (cell.kind) paintCell(context, cell, cell.x, cell.y, .18);
          return;
        }
        const { x, y, material, seed } = cell;
        const pulse = Math.max(0, Math.sin(time / (850 + seed * 1400) + seed * 70)) ** 4;
        if (material === "steam") {
          const rise = (time / 2800 + y / rows * 5) % 1;
          paintCell(context, cell, x + Math.sin(rise * 6 + y * .29) * rise * 2, y - rise * rows * .066,
            Math.sin(rise * Math.PI) ** 2 * .75);
        } else if (material === "planet" || material === "ring") {
          const band = Math.max(0, Math.cos(x * .19 + y * .53 - time / 850)) ** 6;
          if (band > .04) paintCell(context, cell, x, y, band * .64,
            material === "ring" ? ink.star : ink.ring);
        } else if (material === "screen") {
          const glow = Math.exp(-Math.abs(y * DESK_HEIGHT / rows - scan) / 8);
          if (glow > .06) paintCell(context, cell, x, y, glow * .68);
        } else {
          const alpha = .08 + pulse * .66;
          paintCell(context, cell, x + (cell.kind ? Math.sin(time / 3100 + seed * 7) * .8 : 0), y, alpha);
        }
      });
    };
    const paintStill = () => {
      base.clearRect(0, 0, width, height);
      cells.forEach(cell => {
        if (!cell.kind && (cell.material !== "steam" || motion.matches)) paintCell(base, cell);
      });
      base.globalAlpha = 1;
    };
    const palette = () => {
      const style = getComputedStyle(figure);
      foreground = style.getPropertyValue("--folio-foreground").trim(); accent = style.getPropertyValue("--folio-accent").trim();
      ink = document.documentElement.dataset.professionalTheme === "dark" ? colors.dark : colors.light;
      if (initialized) {
        paintStill();
        if (finished || motion.matches) {
          context.clearRect(0,0,width,height); context.globalAlpha = 1;
          context.drawImage(still,0,0,width,height);
          paintActivity(performance.now());
        }
      }
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      width = rect.width; height = rect.height;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = still.width = Math.round(width * ratio); canvas.height = still.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0); base.setTransform(ratio, 0, 0, ratio, 0, 0);
      columns = width < 500 ? 170 : 240;
      cells = createDeskCells(columns); animatedCells = cells.filter(cell => cell.kind || (cell.material && cell.material !== "leaf"));
      palette();
    };
    function syncPlayback() {
      const shouldPaint = playing && visible && !document.hidden;
      if (shouldPaint && !frame) frame = requestAnimationFrame(tick);
      if (!shouldPaint && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }
    const tick = (time: number) => {
      frame = 0;
      if (!motion.matches) syncPlayback();
      if (!motion.matches && time - previousFrame < (finished ? 40 : 30)) return;
      previousFrame = time;
      const elapsed = finished || motion.matches ? 10000 : time - start;
      context.clearRect(0, 0, width, height);
      if (elapsed >= 4900) {
        if (!finished) figure.dataset.revealState = "complete";
        finished = true;
        context.globalAlpha = 1; context.drawImage(still, 0, 0, width, height);
        paintActivity(time);
      } else {
        cells.forEach(cell => {
          if (cell.kind === "background") return;
          const progress = Math.max(0, Math.min(1, (elapsed - cell.delay - cell.seed * 480) / (cell.accent ? 1900 : 3500)));
          if (!progress) return;
          const eased = progress * progress * (3 - 2 * progress);
          const spread = (1 - eased);
          const x = cell.x + (cell.seed - .5) * columns * 1.1 * spread;
          const y = cell.y + (Math.sin(cell.seed * 93) - .2) * rowCount() * .8 * spread;
          paintCell(context, cell, x, y, Math.min(1, progress * 2));
        });
      }
      context.globalAlpha = 1;
    };
    function beginReveal() {
      if (!mounted || !initialized || playing || document.documentElement.dataset.folioIntro === "pending") return;
      playing = true;
      start = performance.now();
      previousFrame = 0;
      figure!.dataset.revealState = "revealing";
      syncPlayback();
    }
    figure.dataset.revealState = "waiting";
    const opening = new MutationObserver(beginReveal);
    opening.observe(document.documentElement, { attributes: true, attributeFilter: ["data-folio-intro"] });
    const observer = new ResizeObserver(() => { if (initialized) resize(); }); observer.observe(canvas);
    const theme = new MutationObserver(palette); theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-professional-theme"] });
    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    }, { rootMargin: "100px" });
    viewport.observe(canvas);
    document.addEventListener("visibilitychange", syncPlayback);
    function motionChanged() {
      palette();
      syncPlayback();
    }
    motion.addEventListener("change", motionChanged);
    document.fonts.ready.then(() => {
      if (!mounted) return;
      initialized = true;
      resize();
      // Preparation can finish behind the intro; its animation clock starts only
      // after the overlay has finished fading and marks the opening as done.
      setReady(true);
      beginReveal();
    });
    return () => {
      mounted = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      theme.disconnect();
      viewport.disconnect();
      opening.disconnect();
      document.removeEventListener("visibilitychange", syncPlayback);
      motion.removeEventListener("change", motionChanged);
    };
  }, []);

  return <div ref={layerRef} className="ascii-desk-layer" data-ready={ready}>
    <pre className="ascii-fallback" aria-hidden="true">{fallback}</pre>
    <canvas ref={canvasRef} role="img" aria-label="Dot art of a retro computer, keyboard and coffee beside a window overlooking a ringed planet. The CRT glows cyan and the planet has warm bands." />
  </div>;
}
