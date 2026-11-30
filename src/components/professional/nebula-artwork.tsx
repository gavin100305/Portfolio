import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createDuneAssembly, createOpeningAscii } from "./nebula-ascii";
import { lightOpeningScene, openingScene } from "./artwork-scenes";

const assemblyDuration = 3900;

const asciiName = ` ###                #                ####
#                                   #
#      ###  #   #  ##   ####        #      ###   ###  # ##   ###   ####
# ###     # #   #   #   #   #        ###  #   #     # ##  # #   # #
#   #  #### #   #   #   #   #           # #   #  #### #     #####  ###
#   # #   #  # #    #   #   #           # #   # #   # #     #         #
 ###   ####   #    ###  #   #       ####   ###   #### #      ###  ####`;

function loadPlate(src: string) {
  const image = new window.Image();
  image.src = src;
  return image.decode().then(() => image);
}

export function NebulaArtwork({ active, light }: { active: boolean; light: boolean }) {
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
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false, disposed = false;
    let renderer: ReturnType<typeof createOpeningAscii> = null;
    let frame = 0, lastFrame = 0, elapsed = 0;
    let assembly = assembled.current ? 1 : 0;

    function finishAssembly() {
      assembly = 1;
      assembled.current = true;
      host!.dataset.assembly = "complete";
      host!.style.removeProperty("--nebula-name-progress");
    }

    function sync() {
      const selected = host!.dataset.active === "true";
      if (assembly < 1 && (reduced.matches || !selected)) {
        finishAssembly();
        renderer?.draw(elapsed, assembly);
      }
      const introPreview = root.dataset.folioIntroPreview === "true";
      const play = renderer && visible && !document.hidden && !reduced.matches && selected && (!light || assembly < 1) &&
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
      if (!lastFrame || now - lastFrame >= (assembly < 1 ? 26 : 37)) {
        const step = lastFrame ? Math.min(now - lastFrame, 70) : 0;
        if (assembly < 1) {
          assembly = Math.min(1, assembly + step / assemblyDuration);
          if (!light) {
            const nameProgress = Math.max(0, (assembly - .82) / .18);
            host!.style.setProperty("--nebula-name-progress", String(1 - (1 - nameProgress) ** 2));
          }
          if (assembly === 1) finishAssembly();
        } else {
          elapsed += step / 1000;
        }
        lastFrame = now;
        renderer?.draw(elapsed, assembly);
      }
      sync();
    }

    function resize() {
      if (!renderer || !slot.clientWidth) return;
      // Keep the same canvas raster while the full-screen stage contracts into its slot.
      renderer.resize(slot.clientWidth, slot.clientHeight);
      renderer.draw(elapsed, assembly);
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
    reduced.addEventListener("change", sync);
    sync();

    const fallback = window.setTimeout(finishAssembly, 3500);

    const plates = light ? Promise.all([loadPlate(lightOpeningScene.image)]) : Promise.all([
      loadPlate("/artwork/cosmic-cliffs-sky.webp"), loadPlate("/artwork/cosmic-cliffs-ridge.webp"),
    ]);
    void plates.then(([sky, ridge]) => {
      if (disposed) return;
      clearTimeout(fallback);
      renderer = ridge ? createOpeningAscii(surface, sky, ridge) : createDuneAssembly(surface, sky);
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
      reduced.removeEventListener("change", sync);
    };
  }, [light]);

  return <div className="artwork-scenic artwork-nebula" ref={scene} data-opening-artwork
    data-live={renderedTheme === light} data-active={active}
    data-artwork-theme={light ? "light" : "dark"}
    data-assembly={assembleOnMount ? "pending" : "complete"}>
    <Image className="nebula-poster" fill unoptimized sizes="(max-width: 750px) 100vw, 675px"
      src={openingScene.image} alt={openingScene.description} />
    <Image className="dunes-poster nebula-poster" fill unoptimized sizes="(max-width: 750px) 100vw, 675px"
      src={lightOpeningScene.image} alt={lightOpeningScene.description} />
    <canvas ref={canvas} aria-hidden="true" />
    <pre className="nebula-name" role="img" aria-label="Gavin Soares">{asciiName}</pre>
  </div>;
}
