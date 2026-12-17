"use client";

import { useEffect, useRef, useState } from "react";

export function OpeningIntro() {
  const [visible, setVisible] = useState(true);
  const skip = useRef<() => void>(() => {});

  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset.folioIntro !== "pending") return;
    if (location.hash && location.hash !== "#home") {
      root.dataset.folioIntro = "done";
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let disposed = false;
    let exiting = false;
    let readinessObserver: MutationObserver | undefined;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const siblings = Array.from(document.querySelector(".professional-shell")?.children ?? [])
      .filter((element): element is HTMLElement => element instanceof HTMLElement && !element.matches(".folio-opening, .folio-opening-skip, script, link"));
    const previousInert = siblings.map(element => element.inert);
    siblings.forEach(element => { element.inert = true; });
    let locked = true;
    const restore = () => {
      if (!locked) return;
      locked = false;
      document.body.style.overflow = overflow;
      siblings.forEach((element, index) => { element.inert = previousInert[index]; });
    };
    function finish() {
      if (disposed || exiting) return;
      exiting = true;
      readinessObserver?.disconnect();

      const slot = document.querySelector<HTMLElement>(".ascii-frame-slot");
      const frame = slot?.querySelector<HTMLElement>(".ascii-art-frame");
      if (!reduced && slot && frame) {
        const { top, left, width, height } = slot.getBoundingClientRect();
        const start = frame.getBoundingClientRect();
        // Animate the fixed frame on the compositor without resizing its canvases.
        frame.style.setProperty("--folio-opening-land",
          `translate3d(${left - start.left}px, ${top - start.top}px, 0) scale(${width / start.width}, ${height / start.height})`);
      }
      root.dataset.folioIntro = "leaving";
      delete root.dataset.folioIntroPreview;
      try { sessionStorage.setItem("gavin:opening-seen", "1"); } catch {}
      timers.push(setTimeout(() => {
        if (disposed) return;
        root.dataset.folioIntro = "done";
        window.removeEventListener("keydown", escape);
        restore();
        setVisible(false);
      }, reduced ? 0 : 1550));
    }
    skip.current = finish;
    const escape = (event: KeyboardEvent) => {
      if (["Escape", "Enter", " "].includes(event.key)) { event.preventDefault(); finish(); }
    };
    window.addEventListener("keydown", escape);
    if (reduced) {
      finish();
    } else {
      root.dataset.folioIntroPreview = "true";
      const hero = document.querySelector("[data-opening-artwork]");
      const afterAssembly = () => {
        if (hero && hero.getAttribute("data-assembly") !== "complete") return;
        readinessObserver?.disconnect();
        timers.push(setTimeout(finish, 280));
      };
      if (hero) {
        readinessObserver = new MutationObserver(afterAssembly);
        readinessObserver.observe(hero, { attributes: true, attributeFilter: ["data-assembly"] });
      }
      afterAssembly();
      timers.push(setTimeout(finish, 6250));
    }
    return () => {
      disposed = true;
      delete root.dataset.folioIntroPreview;
      if (root.dataset.folioIntro === "leaving") root.dataset.folioIntro = "done";
      timers.forEach(clearTimeout);
      readinessObserver?.disconnect();
      restore();
      window.removeEventListener("keydown", escape);
    };
  }, []);

  if (!visible) return null;
  return <>
    <div className="folio-opening" aria-hidden="true" />
    <button type="button" className="folio-raised-control folio-raised-control-primary folio-opening-skip" onClick={() => skip.current()}>Skip intro <span aria-hidden="true">↗</span></button>
  </>;
}
