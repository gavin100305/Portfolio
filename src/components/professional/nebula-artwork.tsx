import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { createNebulaAscii } from "./nebula-ascii";
import { openingScene } from "./artwork-scenes";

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

export function NebulaArtwork({ active }: { active: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [assembleOnMount] = useState(active);
  const [posterReady, setPosterReady] = useState(false);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    const host = scene.current, surface = canvas.current;
    if (!host || !surface) return;
    const slot = host.closest(".ascii-frame-slot")?.querySelector<HTMLElement>(".ascii-stage-slot") ?? host;
    const root = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false, disposed = false;
    let renderer: ReturnType<typeof createNebulaAscii> = null;
    let frame = 0, lastFrame = 0, elapsed = 0;
    let assembly = assembleOnMount ? 0 : 1;
    let dark = root.dataset.professionalTheme === "dark";

    function finishAssembly() {
      assembly = 1;
      host!.dataset.assembly = "complete";
      host!.style.removeProperty("--nebula-name-progress");
    }

    function sync() {
      const selected = host!.dataset.active === "true";
      const wasDark = dark;
      dark = root.dataset.professionalTheme === "dark";
      if (assembly < 1 && (reduced.matches || !selected)) {
        finishAssembly();
        renderer?.draw(elapsed, assembly, dark);
      } else if (wasDark !== dark) {
        renderer?.draw(elapsed, assembly, dark);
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
      if (!lastFrame || now - lastFrame >= (assembly < 1 ? 26 : 37)) {
        const step = lastFrame ? Math.min(now - lastFrame, 70) : 0;
        if (assembly < 1) {
          assembly = Math.min(1, assembly + step / assemblyDuration);
          const nameProgress = Math.max(0, (assembly - .82) / .18);
          host!.style.setProperty("--nebula-name-progress", String(1 - (1 - nameProgress) ** 2));
          if (assembly === 1) finishAssembly();
        } else {
          elapsed += step / 1000;
        }
        lastFrame = now;
        renderer?.draw(elapsed, assembly, dark);
      }
      sync();
    }

    function resize() {
      if (!renderer || !slot.clientWidth) return;
      // Keep the same canvas raster while the full-screen stage contracts into its slot.
      renderer.resize(slot.clientWidth, slot.clientHeight);
      renderer.draw(elapsed, assembly, dark);
      setRendered(true);
    }

    const viewport = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const size = new ResizeObserver(resize);
    const opening = new MutationObserver(sync);
    viewport.observe(host);
    size.observe(slot);
    opening.observe(root, { attributes: true, attributeFilter: ["data-folio-intro", "data-folio-intro-preview", "data-professional-theme"] });
    opening.observe(host, { attributes: true, attributeFilter: ["data-active"] });
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    sync();

    const fallback = window.setTimeout(finishAssembly, 3500);

    void Promise.all([
      loadPlate("/artwork/cosmic-cliffs-sky.webp"),
      loadPlate("/artwork/cosmic-cliffs-ridge.webp"),
    ]).then(([sky, ridge]) => {
      if (disposed) return;
      clearTimeout(fallback);
      renderer = createNebulaAscii(surface, sky, ridge);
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
  }, [assembleOnMount]);

  return <div className="artwork-scenic artwork-nebula" ref={scene} data-opening-artwork
    data-ready={posterReady || rendered} data-live={rendered} data-active={active}
    data-assembly={assembleOnMount ? "pending" : "complete"}>
    <Image className="nebula-poster" fill unoptimized preload sizes="(max-width: 750px) 100vw, 675px"
      src={openingScene.image} alt={openingScene.description} onLoad={() => setPosterReady(true)} />
    <canvas ref={canvas} aria-hidden="true" />
    <pre className="nebula-name" role="img" aria-label="Gavin Soares">{asciiName}</pre>
  </div>;
}
