import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function PageContours({ variant = "orbit" }: { variant?: "orbit" | "grooves" }) {
  const textures = join(process.cwd(), "public", "textures");
  const artwork = variant === "grooves"
    ? [
      "M -.13 -.09 C .57 .01 .98 .27 .95 .48 C .92 .70 .52 .91 -.17 1",
      "M -.15 .10 C .59 .19 .99 .42 .96 .63 C .91 .83 .49 .99 -.20 1.12",
    ].map(path => ({
      paths: Array.from({ length: 8 }, () => path),
      transform: undefined,
    }))
    : await Promise.all(["orbit-contours.svg", "orbit-contours-lower.svg"].map(async file => {
      const svg = await readFile(join(textures, file), "utf8");
      return {
        paths: Array.from(svg.matchAll(/<path d="([^"]+)"/g), ([, path]) => path),
        transform: svg.match(/<g transform="([^"]+)"/)?.[1],
      };
    }));

  return <>
    <svg className="folio-contour-masks" width="0" height="0" aria-hidden="true">
      <defs>
        {artwork.map(({ paths, transform }, side) => (
          <mask key={side} id={side === 0 ? "folio-contour-left" : "folio-contour-right"}
            maskContentUnits="objectBoundingBox">
            <g transform={variant === "orbit" ? "scale(.0015625 .0003125)" : undefined}
              fill="none" stroke="white" strokeWidth={variant === "grooves" ? .0024 : 1.2}>
              <g transform={transform}>
                {paths.map((path, index) => <path key={index} d={path} pathLength={1}
                  transform={variant === "grooves" ? `translate(${index * -.095} 0)` : undefined} />)}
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
