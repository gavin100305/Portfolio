import { createDuneMotion } from "./dune-motion";

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

function buildGlyphFlights(columns: number, rows: number) {
  return Array.from({ length: rows * columns }, (_, index) => {
    const x = (index % columns + .5) / columns;
    const y = (Math.floor(index / columns) + .5) / rows;
    // Match the old desk reveal's scattered origins and staggered arrivals.
    const noise = Math.sin(index * 127.1 + 311.7) * 43758.5453;
    const seed = noise - Math.floor(noise);
    const regionDelay = y > .68 ? 0 : x < .55 ? .095 : .18;
    return {
      // Settle the lettering before its crop starts expanding over the sky.
      delay: y < .12 && Math.abs(x - .5) < .135 ? seed * .04 : regionDelay + seed * .105,
      dx: (seed - .5) * 1.1,
      dy: (Math.sin(seed * 93) - .2) * .8,
    };
  });
}

export function createDuneAssembly(canvas: HTMLCanvasElement, image: HTMLImageElement, ground: string, light: boolean) {
  const display = canvas.getContext("2d", { alpha: false });
  if (!display) return null;

  const compact = canvas.clientWidth < 600;
  const columns = compact ? 64 : 106;
  const rows = compact ? 34 : 57;
  const flights = buildGlyphFlights(columns, rows);
  const sourceWidth = image.naturalWidth / columns;
  const sourceHeight = image.naturalHeight / rows;
  let motion: ReturnType<typeof createDuneMotion> | undefined;
  let width = 0, height = 0;

  return {
    resize(w: number, h: number) {
      if (!w || !h || (w === width && h === height)) return;
      width = w;
      height = h;
      const scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      display.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      display.imageSmoothingQuality = "high";
      motion?.resize(canvas.width, canvas.height);
    },
    draw(assembly: number, time = 0) {
      if (!width || !height) return;
      if (assembly >= 1) {
        display.drawImage(image, 0, 0, width, height);
        if (time > 0) {
          if (!motion) {
            motion = createDuneMotion(image, light);
            motion.resize(canvas.width, canvas.height);
          }
          motion.draw(display, width, height, time);
        }
        return;
      }

      display.fillStyle = ground;
      display.fillRect(0, 0, width, height);
      const tileWidth = width / columns;
      const tileHeight = height / rows;
      // Fly pieces of the approved image into place so the final frame keeps its original glyphs.
      for (let index = 0; index < flights.length; index++) {
        const { delay, dx, dy } = flights[index];
        const progress = clamp((assembly - delay) / .7);
        if (!progress) continue;
        const remaining = 1 - smooth(progress);
        const column = index % columns;
        const row = Math.floor(index / columns);
        display.globalAlpha = Math.min(1, progress * 2);
        display.drawImage(image, column * sourceWidth, row * sourceHeight, sourceWidth, sourceHeight,
          column * tileWidth + dx * width * remaining, row * tileHeight + dy * height * remaining, tileWidth, tileHeight);
      }
      display.globalAlpha = 1;
    },
  };
}
