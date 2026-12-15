"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArtworkHint } from "./pond-glass";
import { PageArtwork } from "./page-artwork";
import { startGrove } from "./grove-motion";
import { startMeadow } from "./meadow-motion";

export function LivingArtwork({ scene }: { scene: "plateau" | "grove" | "snow" }) {
  const snow = scene === "snow";
  const meadow = scene === "plateau";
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
    if (snow) {
      shell.setAttribute("data-alpine", "open");
      return () => {
        shell.removeAttribute("data-alpine");
      };
    }
    return meadow ? startMeadow(shell, host.querySelector("canvas")!, frame) : startGrove(shell, host, frame);
  }, [shell, meadow, snow]);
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
        aria-label={snow ? "Start the snowfall" : meadow ? "Grow the meadow" : "Wake the fireflies"}
        disabled={!!shell}
        onClick={wake}
        onPointerLeave={() => {
          distance.current = 0;
        }}
        onPointerMove={(e) => {
          if (snow || meadow || e.pointerType !== "mouse" || shell) return;
          distance.current += Math.min(30, Math.hypot(e.movementX, e.movementY));
          if (distance.current > e.currentTarget.clientWidth * 0.64) wake();
        }}
      />
      {!shell ? (
        <ArtworkHint
          label={
            snow ? "Don’t let the cold in" : meadow ? "Don’t disturb the meadow" : "Don’t wake the forest"
          }
        />
      ) : (
        <button
          className="artwork-glass-control dune-restore"
          type="button"
          disabled={closing}
          onClick={() => setClosing(true)}
        >
          {snow ? "Shelter from the snow" : meadow ? "Reset meadow" : "Let them sleep"}
        </button>
      )}
      {shell &&
        createPortal(
          <div
            className={snow ? "alpine-field" : meadow ? "meadow-field" : "grove-forest"}
            aria-hidden="true"
            data-closing={closing}
            ref={layer}
          >
            {snow ? <PageArtwork /> : <canvas />}
            {!snow && !meadow && (
              <>
                <canvas />
                <canvas />
                <canvas className="grove-lanterns" />
              </>
            )}
          </div>,
          shell,
        )}
    </>
  );
}
