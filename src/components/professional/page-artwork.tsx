"use client";

import { useEffect, useRef } from "react";
import { alpineScene } from "./alpine-motion";
import { makePageSnow } from "./page-artwork-snow";
import type { ArtworkViewport } from "./page-artwork-scenes";

// Mounted by the frame only while Alpine Drift is open.
export function PageArtwork() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current!;
    const shell = canvas.closest<HTMLElement>(".professional-shell");
    const ctx = canvas.getContext("2d");
    if (!shell || !ctx) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    const view: ArtworkViewport = {
      width: 0,
      height: 0,
      scroll: 0,
      pageHeight: 0,
      contourWidth: 0,
      dark: false,
    };
    let scene = media.matches ? undefined : makePageSnow(shell);
    let still = media.matches ? alpineScene(shell, schedule) : undefined;
    let frame = 0,
      previous = 0,
      time = 0,
      ratio = 1;

    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }
    function draw(now: number) {
      frame = 0;
      if (!ctx) return;
      time += previous ? Math.min(0.05, (now - previous) / 1000) : 0;
      previous = now;
      view.scroll = window.scrollY;
      view.dark = root.dataset.professionalTheme === "dark";
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, view.width, view.height);
      if (still) {
        still.draw(ctx, view, 10, 0, true);
      } else if (scene) {
        const t = Math.min(1, time / 0.72);
        scene.draw(ctx, view, time, t * t * (3 - 2 * t));
        schedule();
      }
    }
    function resize() {
      if (!shell) return;
      view.width = canvas.clientWidth;
      view.height = canvas.clientHeight;
      view.pageHeight = shell.offsetHeight;
      ratio = Math.min(devicePixelRatio, view.width < 600 ? 1.25 : 1.5);
      if (canvas.width === Math.round(view.width * ratio) && canvas.height === Math.round(view.height * ratio)) {
        schedule();
        return;
      }
      canvas.width = Math.round(view.width * ratio);
      canvas.height = Math.round(view.height * ratio);
      schedule();
    }
    function sync() {
      previous = 0;
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else schedule();
    }
    function syncMedia() {
      if (!shell) return;
      scene?.dispose?.();
      still?.dispose();
      time = 0;
      scene = media.matches ? undefined : makePageSnow(shell);
      still = media.matches ? alpineScene(shell, schedule) : undefined;
      sync();
    }
    function touch(event: PointerEvent) {
      scene?.brush?.({ x: event.clientX, y: event.clientY }, time);
    }
    function press(event: PointerEvent | KeyboardEvent) {
      if (!scene?.press || !(event.target instanceof Element)) return;
      if (event instanceof KeyboardEvent) {
        if (event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
      } else if (event.button !== 0 || !event.isPrimary) return;
      const control = event.target.closest<HTMLElement>("button, a[href], [role=slider]");
      if (control && !control.matches(":disabled, [aria-disabled=true]")) scene.press(control);
    }
    const bounds = new ResizeObserver(resize);
    const palette = new MutationObserver(schedule);
    bounds.observe(shell);
    palette.observe(root, { attributes: true, attributeFilter: ["data-professional-theme"] });
    media.addEventListener("change", syncMedia);
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("pointermove", touch, { passive: true });
    window.addEventListener("pointerdown", touch, { passive: true });
    window.addEventListener("pointerdown", press, { capture: true, passive: true });
    window.addEventListener("keydown", press, true);
    document.addEventListener("visibilitychange", sync);
    resize();
    return () => {
      bounds.disconnect();
      palette.disconnect();
      media.removeEventListener("change", syncMedia);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("pointermove", touch);
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("pointerdown", press, true);
      window.removeEventListener("keydown", press, true);
      document.removeEventListener("visibilitychange", sync);
      cancelAnimationFrame(frame);
      scene?.dispose?.();
      still?.dispose();
    };
  }, []);

  return <canvas className="folio-page-artwork" data-artwork="snow" ref={canvasRef} aria-hidden="true" />;
}
