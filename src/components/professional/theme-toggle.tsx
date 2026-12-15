"use client";

import { elaborateMotionDisabledQuery } from "./motion-preferences";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { groveTransition } from "./grove-transition";
import { prepareAsciiTheme } from "./ascii-theme-transition";

export function ThemeToggle() {
  const busy = useRef(false);
  const manuallyChanged = useRef(false);
  const cancelTransition = useRef<(() => void) | undefined>(undefined);
  const [changing, setChanging] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const followSystem = () => {
      if (manuallyChanged.current) return;
      try {
        const saved = localStorage.getItem("gavin:professional-theme");
        if (saved === "light" || saved === "dark") return;
      } catch {}
      document.documentElement.dataset.professionalTheme = media.matches ? "dark" : "light";
    };
    const syncSavedTheme = (event: StorageEvent) => {
      if (event.key !== "gavin:professional-theme" && event.key !== null) return;
      const saved = event.newValue;
      manuallyChanged.current = saved === "light" || saved === "dark";
      document.documentElement.dataset.professionalTheme = manuallyChanged.current ? saved! : media.matches ? "dark" : "light";
    };
    media.addEventListener("change", followSystem);
    window.addEventListener("storage", syncSavedTheme);
    return () => {
      media.removeEventListener("change", followSystem);
      window.removeEventListener("storage", syncSavedTheme);
      cancelTransition.current?.();
    };
  }, []);
  const toggle = async (event: MouseEvent<HTMLButtonElement>) => {
    if (busy.current) return;
    const root = document.documentElement;
    const next = root.dataset.professionalTheme === "dark" ? "light" : "dark";
    const apply = () => {
      root.dataset.professionalTheme = next;
      manuallyChanged.current = true;
      try { localStorage.setItem("gavin:professional-theme", next); } catch {}
    };
    const shell = event.currentTarget.closest<HTMLElement>(".professional-shell");
    if (shell?.dataset.alpine) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
      busy.current = true;
      setChanging(true);
      let cancelled = false;
      const finish = () => {
        if (cancelled) return;
        busy.current = false;
        setChanging(false);
        cancelTransition.current = undefined;
      };
      cancelTransition.current = () => { cancelled = true; };
      const freeze = new CustomEvent("alpine-freeze", {
        cancelable: true,
        detail: { toDark: next === "dark", apply: () => { if (!cancelled) apply(); }, finish },
      });
      if (shell.dispatchEvent(freeze)) {
        apply();
        finish();
      }
      return;
    }
    if (shell?.dataset.meadow) {
      const motion = matchMedia("(prefers-reduced-motion: reduce)");
      if (motion.matches) return apply();
      busy.current = true;
      setChanging(true);
      root.dataset.meadowLight = next;
      let transition: ViewTransition | undefined;
      const skip = () => transition?.skipTransition();
      cancelTransition.current = skip;
      motion.addEventListener("change", skip, { once: true });
      try {
        if (document.startViewTransition) {
          transition = document.startViewTransition(() => {
            shell.dispatchEvent(new Event("meadow-light"));
            apply();
          });
          await transition.finished;
        } else {
          shell.dispatchEvent(new Event("meadow-light"));
          apply();
        }
      } catch {
        if (root.dataset.professionalTheme !== next) apply();
      } finally {
        delete root.dataset.meadowLight;
        motion.removeEventListener("change", skip);
        busy.current = false;
        cancelTransition.current = undefined;
        setChanging(false);
      }
      return;
    }
    if (shell?.dataset.forest) {
      const motion = matchMedia("(prefers-reduced-motion: reduce)");
      if (motion.matches) return apply();
      const controller = new AbortController();
      const skip = () => controller.abort();
      busy.current = true;
      setChanging(true);
      cancelTransition.current = skip;
      motion.addEventListener("change", skip, { once: true });
      try {
        await groveTransition(shell, next === "dark", apply, controller.signal);
      } finally {
        motion.removeEventListener("change", skip);
        cancelTransition.current = undefined;
        busy.current = false;
        setChanging(false);
      }
      return;
    }
    if (shell?.dataset.glyphs) {
      const dark = next === "dark";
      const motion = matchMedia("(prefers-reduced-motion: reduce)");
      if (motion.matches) {
        apply();
        return;
      }
      busy.current = true;
      setChanging(true);
      const duration = 2450;
      const sky = [
        { backgroundColor: "#fff", "--dune-night": "0" },
        { backgroundColor: "#fff7e9", "--dune-night": "0.16", offset: 0.18 },
        { backgroundColor: "#ffd2a6", "--dune-night": "0.36", offset: 0.37 },
        { backgroundColor: "#935879", "--dune-night": "0.5", offset: 0.5 },
        { backgroundColor: "#252552", "--dune-night": "0.64", offset: 0.63 },
        { backgroundColor: "#09142c", "--dune-night": "0.84", offset: 0.82 },
        { backgroundColor: "#000", "--dune-night": "1" },
      ];
      shell.dataset.twilight = next;
      const sunset = shell.animate(sky, {
        direction: dark ? "normal" : "reverse",
        duration, easing: "cubic-bezier(.32,0,.68,1)", fill: "both",
      });
      const switchTheme = window.setTimeout(apply, duration / 2);
      const skip = () => sunset.cancel();
      cancelTransition.current = skip;
      motion.addEventListener("change", skip, { once: true });
      try {
        await sunset.finished.catch(() => {});
      } finally {
        clearTimeout(switchTheme);
        if (root.dataset.professionalTheme !== next) apply();

        sunset.cancel();
        delete shell.dataset.twilight;
        motion.removeEventListener("change", skip);
        cancelTransition.current = undefined;
        busy.current = false;
        setChanging(false);
      }
      return;
    }
    const pond = shell?.querySelector(":scope > .folio-pond[data-filled]");
    const motion = window.matchMedia(pond ? "(prefers-reduced-motion: reduce)" : elaborateMotionDisabledQuery);
    if (typeof document.startViewTransition !== "function" || motion.matches) {
      apply();
      return;
    }

    if (pond) {
      const bounds = event.currentTarget.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      busy.current = true;
      setChanging(true);
      root.dataset.pondTransition = "";
      root.style.setProperty("--pond-origin", `${x}px ${y}px`);
      root.style.setProperty("--pond-reach", `${radius + 100}px`);
      const skip = () => cancelTransition.current?.();
      try {
        const transition = document.startViewTransition(apply);
        cancelTransition.current = () => transition.skipTransition();
        motion.addEventListener("change", skip, { once: true });
        await transition.finished;
      } catch {
        apply();
      } finally {
        motion.removeEventListener("change", skip);
        delete root.dataset.pondTransition;
        root.style.removeProperty("--pond-origin");
        root.style.removeProperty("--pond-reach");
        cancelTransition.current = undefined;
        busy.current = false;
        setChanging(false);
      }
      return;
    }
    const glyphs = shell && prepareAsciiTheme(shell, next);
    if (!shell || !glyphs) {
      apply();
      return;
    }

    busy.current = true;
    setChanging(true);
    root.dataset.professionalTransition = "";
    const restoreParts = glyphs.captureParts();
    shell.append(glyphs.canvas);
    const controller = new AbortController();
    let transition: ViewTransition | undefined;
    function skip() {
      controller.abort();
      transition?.skipTransition();
    }
    cancelTransition.current = skip;
    motion.addEventListener("change", skip, { once: true });
    try {
      await glyphs.ready;
      if (controller.signal.aborted) {
        apply();
        return;
      }
      transition = document.startViewTransition(apply);
      // Stop drawing if the browser skips the transition, such as on viewport resize.
      void transition.finished.then(() => controller.abort(), () => controller.abort());
      await transition.ready;
      await glyphs.play(controller.signal);
      await transition.finished;
    } catch {
      apply();
      skip();
    } finally {
      motion.removeEventListener("change", skip);
      delete root.dataset.professionalTransition;
      root.style.removeProperty("--folio-theme-fragments-out");
      root.style.removeProperty("--folio-theme-fragments-in");
      root.style.removeProperty("--folio-theme-palette-blend");
      glyphs.canvas.remove();
      restoreParts();
      cancelTransition.current = undefined;
      busy.current = false;
      setChanging(false);
    }
  };
  return <button type="button" aria-disabled={changing} aria-busy={changing} className="folio-theme-toggle" aria-label="Toggle light and dark theme" onClick={toggle}>
    <svg className="folio-sun size-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><circle cx="12" cy="12" r="3.5" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></svg>
    <svg className="folio-moon size-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10Z" /></svg>
  </button>;
}
