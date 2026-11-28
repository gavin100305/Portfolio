import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { openingScene } from "./artwork-scenes";

const sizes = "(max-width: 750px) 100vw, 675px";

export function NebulaArtwork({ active }: { active: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  const [posterReady, setPosterReady] = useState(false);
  const [plates, setPlates] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!scene.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(scene.current);
    return () => observer.disconnect();
  }, []);

  return <div className="artwork-scenic artwork-nebula" ref={scene} data-opening-artwork
    data-ready={posterReady} data-plates-ready={plates === 3} data-moving={active && visible}>
    <Image className="nebula-poster" fill unoptimized preload sizes={sizes}
      src={openingScene.image} alt={openingScene.description} onLoad={() => setPosterReady(true)} />
    <div className="nebula-plates" aria-hidden="true">
      <Image className="nebula-sky" fill unoptimized sizes={sizes}
        src="/artwork/cosmic-cliffs-sky.webp" alt="" onLoad={() => setPlates(mask => mask | 1)} />
      <Image className="nebula-ridge" fill unoptimized sizes={sizes}
        src="/artwork/cosmic-cliffs-ridge.webp" alt="" onLoad={() => setPlates(mask => mask | 2)} />
    </div>
    <p className="nebula-name">Gavin Soares</p>
  </div>;
}
