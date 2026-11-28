import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function PageContours() {
  const textures = join(process.cwd(), "public", "textures");
  const artwork = await Promise.all([
    readFile(join(textures, "orbit-contours.svg"), "utf8"),
    readFile(join(textures, "orbit-contours-lower.svg"), "utf8"),
  ]);

  return <>
    <svg className="folio-contour-masks" width="0" height="0" aria-hidden="true">
      <defs>
        {artwork.map((svg, side) => (
          <mask key={side} id={side === 0 ? "folio-contour-left" : "folio-contour-right"}
            maskContentUnits="objectBoundingBox">
            {/* Scale the source viewBox to the panel's bounds. */}
            <g transform="scale(.0015625 .0003125)" fill="none" stroke="white" strokeWidth="1.2">
              <g transform={svg.match(/<g transform="([^"]+)"/)?.[1]}>
                {Array.from(svg.matchAll(/<path d="([^"]+)"/g), ([, path]) => (
                  <path key={path} d={path} pathLength={1} />
                ))}
              </g>
            </g>
          </mask>
        ))}
      </defs>
    </svg>
    <div className="folio-contours" data-side="left" aria-hidden="true" />
    <div className="folio-contours" data-side="right" aria-hidden="true" />
  </>;
}
