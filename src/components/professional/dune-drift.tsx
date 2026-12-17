"use client";

import { bufferedViewHeight } from "./motion-preferences";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { duneSky } from "./dune-sky";
import { glyphBatch } from "./glyph-batch";
import { ArtworkHint } from "./pond-glass";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
type Phase = "idle" | "open" | "return";

export function DuneDrift() {
  const [shell, setShell] = useState<HTMLElement | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const brush = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const restore = useRef(() => {});

  useEffect(() => {
    const target = brush.current;
    if (!shell) {
      if (target) setShell(target.closest<HTMLElement>(".professional-shell"));
      return;
    }
    const air = canvas.current;

    const frame = target?.parentElement?.querySelector(".ascii-stage");

    if (!air || !frame || !target) return;
    const batch = glyphBatch(air);
    const sky = duneSky(shell, schedule);
    let age = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const isNight = () => Number(document.documentElement.dataset.professionalTheme === "dark");

    let w = 0,
      h = 0,
      raf = 0,
      last = 0,
      time = 0,
      mode: Phase = "idle",
      taps = 0,
      distance = 0,
      prev: number | undefined;
    const sparks: { x: number; y: number; t: number }[] = [];
    function schedule() {
      if (mode === "idle" && !sparks.length) return;
      if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
    }
    function change(next: Phase) {
      mode = next;
      setPhase(next);
      if (next === "idle") {
        delete shell!.dataset.glyphs;
        prev = undefined;
        taps = distance = 0;

        air!.width = air!.height = 1;
        w = h = 0;
      } else {
        shell!.dataset.glyphs = next;
        schedule();
      }
    }
    function disturb(x: number, y: number, tap: boolean) {
      if (mode !== "idle") return;
      if (tap) taps++;
      if (!reduced.matches) {
        for (let i = 0; i < (tap ? 18 : 2); i++)
          sparks.push({ x: x + Math.random() * 10, y: y + scrollY, t: time });
        if (sparks.length > 100) sparks.splice(0, sparks.length - 100);
        schedule();
      }
      if (taps >= 3 || distance > target!.clientWidth * 0.92 || reduced.matches) change("open");
    }
    function press(e: MouseEvent) {
      const box = frame!.getBoundingClientRect();
      disturb(
        e.detail ? e.clientX : box.left + box.width / 2,
        e.detail ? e.clientY : box.top + box.height * 0.62,
        true,
      );
    }
    function move(e: PointerEvent) {
      if (reduced.matches || mode !== "idle") return;
      if (prev !== undefined) {
        const dx = Math.abs(e.clientX - prev);
        if (dx < 3) return;
        distance += Math.min(55, dx);
        disturb(e.clientX, e.clientY, false);
      }
      prev = e.clientX;
    }
    function leave() {
      prev = undefined;
    }
    // Keep a band of already drawn sky above and below the viewport. Scrolling
    // moves those pixels with the document even between animation frames.
    let bufferedHeight = 0,
      origin = 0,
      previousTop = 0;
    function draw(now: number) {
      raf = 0;
      if (mode === "idle" && !sparks.length) return;
      const page = shell!.getBoundingClientRect();
      const viewport = window.innerHeight;
      bufferedHeight = mode === "idle" ? viewport : bufferedViewHeight(bufferedHeight);
      const padding = mode === "idle" ? 0 : Math.min(280, Math.max(180, Math.round(bufferedHeight * 0.32)));
      const height = Math.min(Math.round(page.height), bufferedHeight + 2 * padding);
      // Keep most of the spare band ahead of the user during a fling.
      const delta = previousTop - page.top;
      previousTop = page.top;
      const moving = Math.abs(delta) > 8;
      const ahead = moving ? Math.sign(delta) * padding * 0.62 : 0;
      const limit = Math.round(page.height) - height;
      const next = Math.max(0, Math.min(limit, Math.round(-page.top - padding + ahead)));
      const gap = -page.top - origin;
      const recenter =
        height !== h || (next !== origin && (gap < padding * 0.28 || gap > padding * 1.72 || origin > limit));
      // The browser can composite the existing pixels without recalculating
      // the cloud field. Always refresh a newly exposed band immediately.
      if (
        !recenter &&
        !shell!.dataset.twilight &&
        mode === "open" &&
        age === 1 &&
        moving &&
        last &&
        now - last < 130
      )
        return schedule();
      if (last && now - last < 32 && !reduced.matches && !recenter) return schedule();
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      if (!reduced.matches) time += dt;
      else sparks.length = 0;
      if (recenter) {
        origin = next;
        air!.style.top = origin + "px";
      }
      const offset = mode === "idle" ? 0 : page.top + origin;
      const scale = Math.min(page.width < 600 ? 1.5 : 2, devicePixelRatio);
      if (air!.clientWidth !== w || height !== h) {
        w = air!.clientWidth;
        h = height;
        air!.style.height = h + "px";
        air!.width = w * scale;
        air!.height = h * scale;
      }
      batch.begin(w, h, scale);
      const dusk =
        shell!.dataset.twilight && !reduced.matches
          ? Number(getComputedStyle(shell!).getPropertyValue("--dune-night"))
          : isNight();

      for (let i = sparks.length - 1; i >= 0; i--) {
        const { x, y, t } = sparks[i],
          a = time - t;
        if (a >= 1) {
          sparks.splice(i, 1);
          continue;
        }
        batch.put(
          x + Math.sin(x) * a * 65,
          y - scrollY - offset - 88 * a + 65 * a * a,
          11,
          ".:+x#"[i % 5],
          224,
          139,
          59,
          1 - a,
        );
      }
      if (mode !== "idle") {
        const back = mode === "return";
        age = reduced.matches ? (back ? 0 : 1) : clamp(age + dt * (back ? -0.62 : 0.31));
        sky.draw(batch, w, h, time, dusk, age, offset, viewport, frame!);
        if (back && !age) change("idle");
      }
      batch.end();
      if (!reduced.matches && (mode !== "idle" || sparks.length)) schedule();
      else {
        last = 0;
        if (mode === "idle" && w) {
          air!.width = air!.height = 1;
          w = h = 0;
        }
      }
    }
    restore.current = () => change("return");
    const theme = new MutationObserver(schedule);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-professional-theme"],
    });
    const observer = new ResizeObserver(() => {
      schedule();
    });
    observer.observe(air);
    observer.observe(shell);
    target.addEventListener("click", press);
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerleave", leave);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    reduced.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(raf);
      sky.dispose();
      batch.dispose();
      observer.disconnect();
      theme.disconnect();
      target.removeEventListener("click", press);
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerleave", leave);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", schedule);
      reduced.removeEventListener("change", schedule);
      delete shell.dataset.glyphs;
    };
  }, [shell]);

  return (
    <>
      <button
        ref={brush}
        className="dune-brush"
        type="button"
        aria-label="Disturb the dunes"
        aria-describedby="dune-instructions"
        disabled={phase !== "idle"}
      />
      {phase === "idle" ? (
        <ArtworkHint label="Don’t disturb the dunes" />
      ) : (
        <button
          type="button"
          className="artwork-glass-control dune-restore"
          disabled={phase === "return"}
          onClick={() => restore.current()}
        >
          Calm the wind
        </button>
      )}
      <span className="sr-only" id="dune-instructions">
        Brush across the artwork or press three times to release the characters.
      </span>
      {shell && createPortal(<canvas aria-hidden="true" className="dune-wind" ref={canvas} />, shell)}
    </>
  );
}
