"use client";

import { loadWritingRecording, startWritingSound } from "@/lib/writing-sound";
import { signaturePaths } from "./signature-paths";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
export function CalligraphySignature() {
  const engravingId = useId();
  return <svg className="folio-opening-signature" viewBox="0 24 420 82" role="img" aria-label="Gavin Soares" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <filter id={engravingId} filterUnits="userSpaceOnUse" x="-10" y="-10" width="440" height="150" colorInterpolationFilters="sRGB">
        <feOffset in="SourceAlpha" dy=".9" result="lowerEdge" />
        <feFlood floodColor="var(--signature-edge-light)" />
        <feComposite in2="lowerEdge" operator="in" result="highlight" />
        <feOffset in="SourceAlpha" dy="-.8" result="upperEdge" />
        <feFlood floodColor="var(--signature-edge-shadow)" />
        <feComposite in2="upperEdge" operator="in" result="shadow" />
        <feMerge><feMergeNode in="highlight" /><feMergeNode in="shadow" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
    </defs>
    {signaturePaths.map((d, index) => <g key={index} filter={`url(#${engravingId})`} style={{ "--signature-delay": `${180 + index * 95}ms` } as CSSProperties}>
      <path className="folio-signature-guide" d={d} />
      <path className="folio-signature-outline" d={d} pathLength="1" />
      <path className="folio-signature-fill" d={d} />
    </g>)}
  </svg>;
}

export function OpeningIntro() {
  const [writing, setWriting] = useState(false);
  const [written, setWritten] = useState(false);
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
    let stopWritingSound = () => {};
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
      stopWritingSound();

      const slot = document.querySelector<HTMLElement>(".ascii-stage-slot");
      const stage = slot?.querySelector<HTMLElement>(".ascii-stage");
      function measureFrame() {
        if (!slot || !stage) return;
        const { top, left, width, height } = slot.getBoundingClientRect();
        stage.style.setProperty("--folio-opening-top", `${top}px`);
        stage.style.setProperty("--folio-opening-left", `${left}px`);
        stage.style.setProperty("--folio-opening-width", `${width}px`);
        stage.style.setProperty("--folio-opening-height", `${height}px`);
      }
      if (!reduced) measureFrame();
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
    const delay = (ms: number) => new Promise<void>(resolve => { timers.push(setTimeout(resolve, ms)); });
    async function run() {
      if (reduced) { finish(); return; }
      // Let the page fonts settle while the vector signature needs no font download.
      const [, recording] = await Promise.all([
        Promise.race([document.fonts.ready.catch(() => {}), delay(600)]),
        Promise.race([loadWritingRecording(), delay(600).then(() => null)]),
      ]);
      if (disposed || exiting) return;
      setWriting(true);
      root.dataset.folioIntroPreview = "true";
      stopWritingSound = startWritingSound(document.querySelector<SVGSVGElement>(".folio-opening-signature"), recording);
      timers.push(setTimeout(() => { if (!disposed) setWritten(true); }, 4200));
      const hero = document.querySelector("[data-opening-artwork]");
      const ready = new Promise<void>(resolve => {
        if (!hero || hero.getAttribute("data-assembly") === "complete") { resolve(); return; }
        const observer = new MutationObserver(() => {
          if (hero.getAttribute("data-assembly") === "complete") { observer.disconnect(); resolve(); }
        });
        readinessObserver = observer;
        observer.observe(hero, { attributes: true, attributeFilter: ["data-assembly"] });
      });
      await Promise.all([delay(4150), ready]);
      finish();
    }
    void run();
    timers.push(setTimeout(finish, 6250));
    const escape = (event: KeyboardEvent) => {
      if (["Escape", "Enter", " "].includes(event.key)) { event.preventDefault(); finish(); }
    };
    window.addEventListener("keydown", escape);
    return () => {
      disposed = true;
      delete root.dataset.folioIntroPreview;
      if (root.dataset.folioIntro === "leaving") root.dataset.folioIntro = "done";
      stopWritingSound();
      timers.forEach(clearTimeout);
      readinessObserver?.disconnect();
      restore();
      window.removeEventListener("keydown", escape);
    };
  }, []);

  if (!visible) return null;
  return <>
    <div className="folio-opening" data-writing={writing} data-written={written} aria-hidden="true" />
    <button type="button" className="folio-raised-control folio-raised-control-primary folio-opening-skip" onClick={() => skip.current()}>Skip intro <span aria-hidden="true">↗</span></button>
  </>;
}
