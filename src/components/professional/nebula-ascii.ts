const ramp = " .,:-+*xoO#%@";
const night = "#070b15";
const channel = (value: number) => Math.max(0, Math.min(31, Math.round(value / 8)));
const luma = (r: number, g: number, b: number) => (r * .24 + g * .63 + b * .13) / 255;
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
      delay: regionDelay + seed * .105,
      dx: (seed - .5) * 1.1,
      dy: (Math.sin(seed * 93) - .2) * .8,
    };
  });
}

export function createOpeningAscii(canvas: HTMLCanvasElement, sky: HTMLImageElement, ridge: HTMLImageElement) {
  const display = canvas.getContext("2d", { alpha: false });
  const grid = document.createElement("canvas");
  const sample = grid.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!display || !sample) return null;

  let width = 0, height = 0, cellWidth = 0, cellHeight = 0;
  let flights: ReturnType<typeof buildGlyphFlights> = [];
  const inks = new Map<number, string>();

  function resize(w: number, h: number) {
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    display!.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    const columns = Math.max(58, Math.min(152, Math.round(w / 5.25)));
    const rows = Math.max(1, Math.round(h / (w / columns * 1.35)));
    grid.width = columns * 2;
    grid.height = rows * 2;
    flights = buildGlyphFlights(columns, rows);
    cellWidth = w / columns;
    cellHeight = h / rows;
    display!.font = `650 ${cellWidth * 1.54}px ui-monospace, Menlo, Consolas, monospace`;
    display!.textAlign = "center";
    display!.textBaseline = "middle";
    sample!.imageSmoothingQuality = "high";
  }

  function draw(elapsed: number, assembly: number) {
    if (!width || !height) return;
    const { width: sampleWidth, height: sampleHeight } = grid;
    // Smoothly reverse the flyby without jumping back to the starting frame.
    const motion = (1 - Math.cos(elapsed * Math.PI / 10)) / 2;

    function place(image: HTMLImageElement, scale: number, x: number, y: number) {
      const factor = Math.max(sampleWidth / image.width, sampleHeight / image.height) * scale;
      const w = image.width * factor, h = image.height * factor;
      sample!.drawImage(image, (sampleWidth - w) / 2 + sampleWidth * x, (sampleHeight - h) / 2 + sampleHeight * y, w, h);
    }

    place(sky, 1.095 + motion * .045, motion * .021, motion * -.01);
    place(ridge, 1.095 + motion * .085, motion * -.049, motion * .014);
    const { data } = sample!.getImageData(0, 0, sampleWidth, sampleHeight);
    display!.fillStyle = night;
    display!.fillRect(0, 0, width, height);
    const stride = sampleWidth * 4;
    for (let y = 0; y < sampleHeight; y += 2) for (let x = 0; x < sampleWidth; x += 2) {
      const i = y * stride + x * 4;
      const average = (c: number) => (data[c] + data[c + 4] + data[c + stride] + data[c + stride + 4]) / 4;
      const [r, g, b] = [average(i), average(i + 1), average(i + 2)];
      const light = luma(r, g, b);
      // Preserve small stellar peaks that would disappear in the cell average.
      const peak = Math.max(luma(data[i], data[i + 1], data[i + 2]),
        luma(data[i + 4], data[i + 5], data[i + 6]),
        luma(data[i + stride], data[i + stride + 1], data[i + stride + 2]),
        luma(data[i + stride + 4], data[i + stride + 5], data[i + stride + 6]));
      const star = peak > .51 && peak - light > .17;
      const tone = clamp((light - .047) / .83);
      const level = Math.round(tone ** .68 * (ramp.length - 1));
      if (!level && !star) continue;
      let atX = (x / 2 + .5) * cellWidth;
      let atY = (y / 2 + .52) * cellHeight;
      if (assembly < 1) {
        const flight = flights[(y / 2) * (sampleWidth / 2) + x / 2];
        const progress = clamp((assembly - flight.delay) / (star ? .56 : .7));
        if (!progress) continue;
        const remaining = 1 - smooth(progress);
        atX += flight.dx * width * remaining;
        atY += flight.dy * height * remaining;
        display!.globalAlpha = Math.min(1, progress * 2);
      }
      const brightest = Math.max(1, r, g, b);
      const exposure = Math.min(2.18, 218 / brightest);
      const lift = star ? 30 + (peak - light) * 245 : 36;
      const red = channel(r * exposure + (r - g) * .23 + lift);
      const green = channel(g * exposure + lift);
      const blue = channel(b * exposure + (b - g) * .27 + lift);
      const key = (red << 10) | (green << 5) | blue;
      let ink = inks.get(key);
      if (!ink) {
        ink = `rgb(${red * 8} ${green * 8} ${blue * 8})`;
        inks.set(key, ink);
      }
      display!.fillStyle = ink;
      display!.fillText(star ? "*" : ramp[level], atX, atY);
    }
    display!.globalAlpha = 1;
  }

  return { resize, draw };
}

export function createDuneAssembly(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const display = canvas.getContext("2d", { alpha: false });
  if (!display) return null;

  const columns = 106;
  const rows = 57;
  const flights = buildGlyphFlights(columns, rows);
  const sourceWidth = image.naturalWidth / columns;
  const sourceHeight = image.naturalHeight / rows;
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
    },
    draw(_elapsed: number, assembly: number) {
      if (!width || !height) return;
      if (assembly >= 1) {
        display.drawImage(image, 0, 0, width, height);
        return;
      }

      display.fillStyle = "#faf8f2";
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
