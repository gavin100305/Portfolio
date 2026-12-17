import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createDuneAssembly } from "./dune-assembly";
import { darkOpeningScene, lightOpeningScene } from "./artwork-scenes";

import { touchMotionQuery } from "./motion-preferences";

const assemblyDuration = 3900;

function loadPlate(src: string) {
  const image = new window.Image();
  image.src = src;
  return image.decode().then(() => image);
}

export function DuneArtwork({ active, light }: { active: boolean; light: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [assembleOnMount] = useState(active);
  const assembled = useRef(!assembleOnMount);
  const [renderedTheme, setRenderedTheme] = useState<boolean | null>(null);

  useEffect(() => {
    const host = scene.current, surface = canvas.current;
    if (!host || !surface) return;
    const slot = host.closest(".ascii-frame-slot")?.querySelector<HTMLElement>(".ascii-stage-slot") ?? host;
    const root = document.documentElement;
    const touch = matchMedia(touchMotionQuery).matches;
    // On touch screens only render the opening assembly, then use the poster.
    if (touch && root.dataset.folioIntro !== "pending") {
      assembled.current = true;
      host.dataset.assembly = "complete";
      return;
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false, disposed = false;
    let renderer: ReturnType<typeof createDuneAssembly> = null;
    let frame = 0, lastFrame = 0, elapsed = 0;
    let assembly = assembled.current ? 1 : 0;

    function finishAssembly() {
      assembly = 1;
      assembled.current = true;
      host!.dataset.assembly = "complete";
      host!.style.removeProperty("--dune-name-progress");
      if (touch) {
        renderer = null;
        setRenderedTheme(null);
      }
    }

    function sync() {
      const selected = host!.dataset.active === "true";
      if (assembly < 1 && (reduced.matches || !selected || (touch && root.dataset.folioIntro !== "pending"))) {
        finishAssembly();
        renderer?.draw(assembly);
      }
      const introPreview = root.dataset.folioIntroPreview === "true";
      const play = renderer && visible && !document.hidden && !reduced.matches && selected &&
        (root.dataset.folioIntro !== "pending" || introPreview);
      if (play && !frame) frame = requestAnimationFrame(tick);
      if (!play) {
        cancelAnimationFrame(frame);
        frame = 0;
        lastFrame = 0;
      }
    }

    function tick(now: number) {
      frame = 0;
      if (!lastFrame || now - lastFrame >= (assembly < 1 ? (touch ? 15 : 26) : 36)) {
        const step = lastFrame ? Math.min(now - lastFrame, 70) : 0;
        if (assembly < 1) {
          assembly = Math.min(1, assembly + step / assemblyDuration);
          if (assembly === 1) finishAssembly();
          else if (assembly > .74) {
            const p = (assembly - .74) / .26;
            host!.style.setProperty("--dune-name-progress", String(p * p * (3 - 2 * p)));
          }
        } else {
          elapsed += step / 1000;
        }
        lastFrame = now;
        renderer?.draw(assembly, elapsed);
      }
      sync();
    }

    function handleMotionPreference() {
      sync();
      if (reduced.matches && assembly === 1) renderer?.draw(assembly);
    }

    function resize() {
      if (!renderer || !slot.clientWidth) return;
      // Keep the same canvas raster while the full-screen stage contracts into its slot.
      renderer.resize(slot.clientWidth, slot.clientHeight);
      renderer.draw(assembly, reduced.matches ? 0 : elapsed);
      setRenderedTheme(light);
    }

    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const size = new ResizeObserver(resize);
    const opening = new MutationObserver(sync);
    viewport.observe(host);
    size.observe(slot);
    opening.observe(root, { attributes: true, attributeFilter: ["data-folio-intro", "data-folio-intro-preview"] });
    opening.observe(host, { attributes: true, attributeFilter: ["data-active"] });
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", handleMotionPreference);
    sync();

    const fallback = window.setTimeout(finishAssembly, 3500);

    const artwork = light ? lightOpeningScene : darkOpeningScene;
    void loadPlate(artwork.image).then(image => {
      if (disposed) return;
      clearTimeout(fallback);
      if (touch && assembled.current) return;
      renderer = createDuneAssembly(surface, image, artwork.ground, light);
      if (renderer && assembly < 1) host.dataset.assembly = "running";
      if (!renderer) finishAssembly();
      resize();
      sync();
    }).catch(() => {
      if (disposed) return;
      clearTimeout(fallback);
      finishAssembly();
    });

    return () => {
      disposed = true;
      clearTimeout(fallback);
      cancelAnimationFrame(frame);
      opening.disconnect();
      viewport.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", sync);
      reduced.removeEventListener("change", handleMotionPreference);
    };
  }, [light]);

  return <div className="artwork-scenic artwork-dunes" ref={scene} data-opening-artwork
    data-live={renderedTheme === light} data-active={active}
    data-artwork-theme={light ? "light" : "dark"}
    data-assembly={assembleOnMount ? "pending" : "complete"}>
    <Image className="dunes-poster" data-dune-poster="light" fill unoptimized sizes="(max-width: 750px) 100vw, 675px"
      src={lightOpeningScene.image} alt={lightOpeningScene.description} />
    <div className="dunes-night">
      <Image className="dunes-poster" data-dune-poster="dark" fill unoptimized sizes="(max-width: 750px) 100vw, 675px"
      src={darkOpeningScene.image} alt={darkOpeningScene.description} />
    </div>
    <canvas ref={canvas} aria-hidden="true" />
  </div>;
}
