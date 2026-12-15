"use client";

import { playDialTick, unlockDialSound } from "@/lib/button-sound";
import gsap from "gsap";
import { useContext, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { artworkOrder, darkOpeningScene, lightOpeningScene, scenicArtworks, type ArtworkId, type Scene, type ScenicId } from "./artwork-scenes";
import { PageArtworkSelection } from "./page-artwork-palette";
import { DuneDrift } from "./dune-drift";
import { LivingArtwork } from "./living-artwork";
import { DuneArtwork } from "./dune-artwork";
import { PondGlass, ArtworkHint } from "./pond-glass";
import { ScenicArtwork } from "./scenic-artwork";
import { touchMotionQuery } from "./motion-preferences";

type Display = {
  active: ArtworkId;
  outgoing: ArtworkId | null;
  reveal: { sequence: number; direction: -1 | 1 } | null;
};

const glassLabels = {
  intact: "Don’t break the glass",
  cracked: "Careful…",
  fractured: "Last chance",
  broken: "Fix frame",
  repairing: "Fixing frame…",
};

function subscribeToTheme(change: () => void) {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-professional-theme"] });
  return () => observer.disconnect();
}

export function ArtworkFrame() {
  const light = useSyncExternalStore(subscribeToTheme,
    () => document.documentElement.dataset.professionalTheme !== "dark", () => false);
  const { artwork, selectArtwork: selectPageArtwork, glass, toggleGlass } = useContext(PageArtworkSelection);
  const [display, setDisplay] = useState<Display>({
    active: artwork, outgoing: null, reveal: artwork === "desk" ? null : { sequence: 0, direction: 1 },
  });
  const navigation = useRef<{ sequence: number; active: ArtworkId; outgoing: ArtworkId | null }>({
    sequence: 0, active: artwork, outgoing: null,
  });
  const stageRef = useRef<HTMLDivElement>(null);

  function selectArtwork(id: ArtworkId, direction: -1 | 1) {
    const pending = navigation.current;
    if (id === pending.active) return;
    const sequence = ++pending.sequence;
    const incoming = stageRef.current?.querySelector<HTMLElement>('[data-artwork-layer="entering"]');
    // During fast turns, carry forward the scene that is still most visible.
    const visible = pending.outgoing && incoming && Number(getComputedStyle(incoming).opacity) < .5
      ? pending.outgoing : pending.active;
    const animate = visible !== id && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    pending.active = id;
    pending.outgoing = animate ? visible : null;
    selectPageArtwork(id);
    playDialTick(artworkOrder.indexOf(id));
    setDisplay({ active: id, outgoing: pending.outgoing, reveal: animate ? { sequence, direction } : null });
  }

  function step(direction: -1 | 1) {
    const index = artworkOrder.indexOf(navigation.current.active);
    selectArtwork(artworkOrder[(index + direction + artworkOrder.length) % artworkOrder.length], direction);
  }

  const drag = useRef<{ x: number; previousX: number; index: number; moved: boolean } | null>(null);
  function handleArrowKey(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    step(event.key === "ArrowRight" ? 1 : -1);
  }

  const { active, outgoing, reveal } = display;
  const photo: Scene = active === "desk" ? (light ? lightOpeningScene : darkOpeningScene) : scenicArtworks[active];
  const title = photo.title;
  const scenes = [outgoing, active].filter((artwork): artwork is ScenicId =>
    !!artwork && artwork !== "desk");

  function layerFor(id: ArtworkId) {
    if (active === id) return reveal ? "entering" : "current";
    return outgoing === id ? "outgoing" : "hidden";
  }

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const incoming = stage?.querySelector<HTMLElement>('[data-artwork-layer="entering"]');
    if (!reveal || !incoming) return;
    const sequence = reveal.sequence;
    const onComplete = () => {
      if (navigation.current.sequence !== sequence) return;
      navigation.current.outgoing = null;
      setDisplay(current => current.reveal?.sequence === sequence
        ? { ...current, outgoing: null, reveal: null }
        : current);
    };
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) {
      queueMicrotask(onComplete);
      return;
    }

    const touch = matchMedia(touchMotionQuery).matches;
    if (sequence > 0 || touch) {
      const outgoingLayer = stage?.querySelector<HTMLElement>('[data-artwork-layer="outgoing"]');
      const timeline = gsap.timeline({ paused: true, onComplete });
      const transition = gsap.context(() => {
        if (touch) {
          timeline.fromTo(incoming, { opacity: 0 }, { opacity: 1, duration: .28, ease: "sine.inOut" });
        } else {
          gsap.set(incoming, { opacity: 0, xPercent: 4.2 * reveal.direction, scale: 1.12 });
          timeline.to(incoming, { opacity: 1, duration: .58, ease: "sine.inOut" }, .04);
          timeline.to(incoming, { xPercent: 0, scale: 1, duration: .8, ease: "power3.out" }, 0);
          if (outgoingLayer) timeline.to(outgoingLayer, {
            xPercent: -2.4 * reveal.direction, scale: 1.065, duration: .72, ease: "sine.inOut",
          }, 0);
        }
      });
      const poster = incoming.querySelector("img");
      const begin = () => { timeline.play(); };
      const preferenceChanged = () => { if (motion.matches) onComplete(); };
      // Keep the outgoing scene in view while a cold poster is loading.
      const timeout = window.setTimeout(begin, 600);
      if (!poster || poster.complete) begin();
      else {
        poster.addEventListener("load", begin, { once: true });
        poster.addEventListener("error", begin, { once: true });
      }
      motion.addEventListener("change", preferenceChanged);
      return () => {
        window.clearTimeout(timeout);
        poster?.removeEventListener("load", begin);
        poster?.removeEventListener("error", begin);
        motion.removeEventListener("change", preferenceChanged);
        transition.revert();
        timeline.kill();
      };
    }
    const forward = reveal.direction === 1;
    const art = incoming.querySelector(".artwork-scenic");
    const timeline = gsap.timeline({ paused: true, onComplete });
    const animation = gsap.context(() => {
      gsap.set(incoming, {
        maskImage: `linear-gradient(${forward ? 105 : 255}deg, #000 39%, transparent 61%)`,
        maskSize: "285% 100%",
        maskRepeat: "no-repeat",
        maskPosition: forward ? "100% 0%" : "0% 0%",
      });
      timeline.to(incoming, {
        maskPosition: forward ? "0% 0%" : "100% 0%",
        duration: reveal.sequence === 0 ? 1 : .84,
        ease: "power2.inOut",
      });
      if (art) timeline.fromTo(art, { scale: 1.045, filter: "blur(3px)" },
        { scale: 1, filter: "blur(0px)", duration: .98, ease: "power3.out" }, .02);
    });
    const root = document.documentElement;
    const begin = () => {
      if (root.dataset.folioIntro !== "pending") timeline.play();
    };
    const opening = new MutationObserver(begin);
    opening.observe(root, { attributes: true, attributeFilter: ["data-folio-intro"] });
    begin();
    return () => {
      opening.disconnect();
      timeline.kill();
      animation.revert();
    };
  }, [reveal]);

  return <figure className="artwork-frame" data-pond-glass={active === "pond" ? glass : undefined}>
    <div className="ascii-frame-slot">
      {active === "desk" && <DuneDrift />}
      {(active === "grove" || active === "plateau" || active === "snow") && <LivingArtwork key={active} scene={active} />}
      {active === "pond" && glass !== "broken" && glass !== "repairing" &&
        <ArtworkHint key={glass} label={glassLabels[glass]} />}
      <div className="ascii-stage-slot" aria-hidden="true" />
      <div className="ascii-art-frame">
        <div className="ascii-stage" ref={stageRef}>
          <div
            className="artwork-layer"
            data-artwork-layer={layerFor("desk")}
            hidden={layerFor("desk") === "hidden"}
            aria-hidden={active !== "desk"}
          >
            <DuneArtwork active={active === "desk"} light={light} />
          </div>
          {scenes.map(artwork => <div
            key={artwork}
            className="artwork-layer"
            data-artwork-layer={layerFor(artwork)}
            aria-hidden={artwork !== active}
            inert={artwork !== active}
          >
            <ScenicArtwork id={artwork} active={artwork === active} />
          </div>)}
          {active === "pond" && <PondGlass stage={glass} hit={toggleGlass} />}
        </div>
      </div>
    </div>
    <figcaption className="artwork-caption">
      <div className="artwork-controls" role="group" aria-label="Choose artwork" onKeyDown={handleArrowKey}>
        <div className="artwork-dial" role="slider" tabIndex={0} aria-label="Artwork dial" aria-describedby="artwork-dial-hint"
          aria-valuemin={1} aria-valuemax={artworkOrder.length}
          aria-valuenow={artworkOrder.indexOf(active) + 1} aria-valuetext={title}
          onKeyDown={event => {
            if (event.key === "Home" || event.key === "End") {
              event.preventDefault();
              const first = event.key === "Home";
              selectArtwork(artworkOrder[first ? 0 : artworkOrder.length - 1], first ? -1 : 1);
            }
          }}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0) return;
            unlockDialSound();
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { x: event.clientX, previousX: event.clientX, index: artworkOrder.indexOf(navigation.current.active), moved: false };
          }}
          onPointerMove={event => {
            const start = drag.current;
            if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const dx = event.clientX - start.x;
            if (Math.abs(dx) > 3) start.moved = true;
            event.currentTarget.style.setProperty("--roll", `${start.index * 18 + dx}px`);
            const index = start.index + Math.round(dx / 18);
            const direction = event.clientX < start.previousX ? -1 : 1;
            start.previousX = event.clientX;
            selectArtwork(artworkOrder[((index % artworkOrder.length) + artworkOrder.length) % artworkOrder.length], direction);
          }}
          onPointerUp={event => {
            if (!drag.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
            unlockDialSound();
            if (!drag.current.moved) {
              const rect = event.currentTarget.getBoundingClientRect();
              step(event.clientX < rect.left + rect.width / 2 ? -1 : 1);
            }
          }}
          onLostPointerCapture={event => {
            drag.current = null;
            event.currentTarget.style.removeProperty("--roll");
          }}
        >
          <span aria-hidden="true" className="artwork-barrel"
            style={{ backgroundPositionX: `0px, var(--roll, ${artworkOrder.indexOf(active) * 18}px), 0px` }} />
        </div>
        <span className="artwork-title" role="status">{title}</span>
        <span id="artwork-dial-hint" className="artwork-dial-hint">Drag to change artwork</span>
      </div>
      {active === "pond" && (glass === "broken" || glass === "repairing") &&
        <button type="button" className="artwork-glass-control" disabled={glass === "repairing"} onClick={toggleGlass}>
          <span aria-hidden="true">↶</span>{glassLabels[glass]}
        </button>}
      {photo?.source && <div className="artwork-credit">
          Images by <a href={photo.source}>{photo.creator}</a>
          {photo.additionalCredits?.map((credit, index, credits) => <span key={credit.source}>
            {index === credits.length - 1 ? " and " : ", "}<a href={credit.source}>{credit.creator}</a>
          </span>)}
      </div>}
    </figcaption>
  </figure>;
}
