"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArtworkHint } from "./pond-glass";
import { startGrove } from "./grove-motion";

export function FireflyGrove() {
  const trigger = useRef<HTMLButtonElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [shell, setShell] = useState<HTMLElement | null>(null);
  const [closing, setClosing] = useState(false);
  const distance = useRef(0);
  function wake() {
    if (!shell) setShell(trigger.current?.closest<HTMLElement>(".professional-shell") ?? null);
  }
  useEffect(() => {
    const frame = trigger.current,
      host = layer.current;
    if (!shell || !frame || !host) return;
    return startGrove(shell, host, frame);
  }, [shell]);
  useEffect(() => {
    if (!closing) return;
    const id = setTimeout(
      () => {
        distance.current = 0;
        setShell(null);
        setClosing(false);
      },
      matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 840,
    );
    return () => clearTimeout(id);
  }, [closing]);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="dune-brush"
        aria-label="Wake the fireflies"
        disabled={!!shell}
        onClick={wake}
        onPointerLeave={() => {
          distance.current = 0;
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || shell) return;
          distance.current += Math.min(30, Math.hypot(e.movementX, e.movementY));
          if (distance.current > e.currentTarget.clientWidth * 0.64) wake();
        }}
      />
      {!shell ? (
        <ArtworkHint label="Don’t wake the forest" />
      ) : (
        <button
          className="artwork-glass-control dune-restore"
          type="button"
          disabled={closing}
          onClick={() => setClosing(true)}
        >
          Let them sleep
        </button>
      )}
      {shell &&
        createPortal(
          <div className="grove-forest" aria-hidden="true" data-closing={closing} ref={layer}>
            <canvas />
            <canvas />
            <canvas />
            <canvas className="grove-lanterns" />
          </div>,
          shell,
        )}
    </>
  );
}
