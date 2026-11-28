import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function RetroContours() {
  const textures = join(process.cwd(), "public", "textures");
  const artwork = await Promise.all([
    readFile(join(textures, "orbit-contours.svg"), "utf8"),
    readFile(join(textures, "orbit-contours-lower.svg"), "utf8"),
  ]);

  return artwork.map((svg, side) => (
    <svg key={side} className="folio-retro-contours" data-side={side === 0 ? "left" : "right"}
      viewBox="0 0 640 3200" preserveAspectRatio="none" aria-hidden="true" fill="none">
      <g stroke="currentColor" strokeWidth="1.2" transform={svg.match(/<g transform="([^"]+)"/)?.[1]}>
        {Array.from(svg.matchAll(/<path d="([^"]+)"/g), ([, path]) => (
          <path key={path} d={path} pathLength={1} />
        ))}
      </g>
    </svg>
  ));
}
