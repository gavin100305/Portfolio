"use client";

import { useEffect, useRef, useState } from "react";
import { createAsciiTerrain } from "./ascii-terrain";
import { createDeskCells, DESK_HEIGHT, DESK_WIDTH, type AsciiCell } from "./ascii-scene";

const fallback = `                         .          +
     _________________     .-----------------.
    /________________/|    |    .     ___     |
   |  ______________ | |   |       / . . \\   |
   | |              || |   |   ---(_ . . _)-- |
   | | $ npm run    || |   |        '---'   + |
   | |   build _    || |   |_________________|
   | |______________|| /
   |_________________|/
         |_____|
  ______/_______\\__________________________
 /       [::::::::::]      ()              /|
/_______________________________________ / |
    | |                              | |
    |_|                              |_|`;

const colors = {
  dark: { screen: "#8be5ed", planet: "#d0a66c", ring: "#b8a6e5", leaf: "#80aa88", star: "#87bddc", terrain: ["#4a75a1", "#766ca8"] as const },
  light: { screen: "#087588", planet: "#8c592c", ring: "#6a538a", leaf: "#427454", star: "#346e99", terrain: ["#6885a2", "#685f88"] as const },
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
    const terrain = createAsciiTerrain();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, previousFrame = 0, start = 0, width = 0, height = 0, columns = 160;
    let cells: AsciiCell[] = [], animatedCells: AsciiCell[] = [], visible = false, mounted = true, initialized = false, finished = false, playing = false;
    let foreground = "#171717", accent = "#2457e6";
    let ink: (typeof colors)[keyof typeof colors] = colors.light;
    const rowCount = () => Math.round(columns * DESK_HEIGHT / DESK_WIDTH);

    const paintCell = (ctx: CanvasRenderingContext2D, cell: AsciiCell, x = cell.x, y = cell.y, alpha = 1, color?: string) => {
      ctx.fillStyle = color ?? (cell.material ? ink[cell.material] : cell.accent ? accent : foreground);
      ctx.globalAlpha = alpha * (cell.accent ? .95 : .48 + cell.strength * .5);
      const radius = width / columns * (.17 + Math.sqrt(cell.strength) * .32);
      ctx.beginPath(); ctx.arc((x+.5)*width/columns, (y+.5)*height/rowCount(), radius, 0, Math.PI*2); ctx.fill();
    };
    const paintActivity = (time: number) => {
      if (motion.matches) return;
      const rows = rowCount();
      const scanPhase = time % 2400 / 2400;
      const scan = 222 + scanPhase * 97;
      const scanY = scan * height / DESK_HEIGHT;
      const phosphor = context.createLinearGradient(0, scanY - height * .044, 0, scanY + height * .016);
      phosphor.addColorStop(0, "transparent");
      phosphor.addColorStop(.72, ink.screen);
      phosphor.addColorStop(1, "transparent");
      context.save();
      context.beginPath();
      context.roundRect(272 * width / DESK_WIDTH, 222 * height / DESK_HEIGHT, 149 * width / DESK_WIDTH, 93 * height / DESK_HEIGHT, 4);
      context.clip();
      context.fillStyle = phosphor;
      context.globalAlpha = .38 * Math.sin(scanPhase * Math.PI);
      context.fillRect(270 * width / DESK_WIDTH, scanY - height * .044, 157 * width / DESK_WIDTH, height * .06);
      context.fillStyle = ink.screen;
      context.globalAlpha = time % 1100 < 600 ? .8 : .12;
      context.fillRect(410 * width / DESK_WIDTH, 267 * height / DESK_HEIGHT, 4 * width / DESK_WIDTH, 14 * height / DESK_HEIGHT);
      context.restore();

      const orbitX = 754 * columns / DESK_WIDTH - .5, orbitY = 170 * rows / DESK_HEIGHT - .5;
      const driftX = Math.sin(time / 1020) * columns * .013;
      const driftY = Math.cos(time / 1460) * rows * .025;
      const tilt = Math.sin(time / 1250) * .14;
      const cos = Math.cos(tilt), sin = Math.sin(tilt);
      for (const cell of animatedCells) {
        const { x, y, material, seed } = cell;
        switch (material) {
          case "planet":
          case "ring": {
            const dx = x - orbitX, dy = y - orbitY;
            const band = (.5 + .5 * Math.cos(x * .25 + y * .64 - time / 414)) ** 3;
            paintCell(context, cell, orbitX + driftX + dx * cos - dy * sin, orbitY + driftY + dx * sin + dy * cos,
              .79 + .32 * band, band > .76 ? ink.star : undefined);
            break;
          }
          case "leaf": {
            const bend = Math.max(0, (350 - y * DESK_HEIGHT / rows) / 80);
            paintCell(context, cell, x + Math.sin(time / 540 + bend) * bend * bend * columns * .017, y);
            break;
          }
          case "star": {
            const px = x + Math.sin(time / 690 + seed * 6) * columns * .014;
            const py = y + Math.cos(time / 940 + seed * 5) * rows * .018;
            if (px < columns * .629 || px > columns * .854 || py < rows * .138 || py > rows * .558) break;
            if (Math.hypot(px - orbitX - driftX, py - orbitY - driftY) < columns * .056) break;
            const twinkle = (.5 + .5 * Math.sin(time / (230 + seed * 680) + seed * 17)) ** 2;
            paintCell(context, cell, px, py, .24 + twinkle * .92);
            break;
          }
          case "screen": {
            const proximity = Math.exp(-Math.abs(y * DESK_HEIGHT / rows - scan) / 13);
            if (proximity > .06) paintCell(context, cell, x, y, proximity * .88);
            break;
          }
        }
      }
    };
    const paintStill = () => {
      base.clearRect(0, 0, width, height);
      for (const cell of cells) {
        if (!cell.material || cell.material === "screen" || motion.matches) paintCell(base, cell);
      }
      base.globalAlpha = 1;
    };
    const paintDesk = (time: number) => {
      context.clearRect(0, 0, width, height);
      terrain(context, width, height, motion.matches ? 2 : Math.max(0, time - start) / 1000, ink.terrain);
      context.globalAlpha = 1;
      context.drawImage(still, 0, 0, width, height);
      paintActivity(time);
    };
    const palette = () => {
      const style = getComputedStyle(figure);
      foreground = style.getPropertyValue("--folio-foreground").trim(); accent = style.getPropertyValue("--folio-accent").trim();
      ink = document.documentElement.dataset.professionalTheme === "dark" ? colors.dark : colors.light;
      if (initialized) {
        paintStill();
        if (finished || motion.matches) {
          paintDesk(performance.now());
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
      cells = createDeskCells(columns);
      animatedCells = [...cells.filter(cell => cell.material === "star"),
        ...cells.filter(cell => cell.material && cell.material !== "star")];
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
      if (elapsed >= 4900) {
        if (!finished) figure.dataset.revealState = "complete";
        finished = true;
        paintDesk(time);
      } else {
        context.clearRect(0, 0, width, height);
        cells.forEach(cell => {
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
    <canvas ref={canvasRef} role="img" aria-label="Dot art of a retro computer, keyboard and coffee mug beside a window overlooking a ringed planet, with an ASCII lunar landscape scrolling behind the desk." />
  </div>;
}
