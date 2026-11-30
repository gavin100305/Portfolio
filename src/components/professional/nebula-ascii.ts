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

function createOpeningBackdrop() {
  const canvas = document.createElement("canvas");
  canvas.width = 96;
  canvas.height = 54;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // The lower ridge appears first, followed by independent patches in the sky.
  const origins = [[.24, .78, .015], [.76, .69, .11], [.22, .25, .23], [.74, .23, .36]];
  const feather = .18;
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  const arrivals = new Float32Array(canvas.width * canvas.height);
  let finishedAt = 0;
  for (let i = 0; i < arrivals.length; i++) {
    const x = (i % canvas.width + .5) / canvas.width;
    const y = (Math.floor(i / canvas.width) + .5) / canvas.height;
    const driftX = x + .027 * Math.sin(y * 13 + x * 7);
    const driftY = y + .036 * Math.sin(x * 14 - y * 5);
    let delay = 1 - feather;
    for (const [originX, originY, start] of origins) {
      delay = Math.min(delay, start + 1.26 * Math.hypot((driftX - originX) * 1.12, driftY - originY));
    }
    arrivals[i] = delay;
    finishedAt = Math.max(finishedAt, delay + feather);
    const pixel = i * 4;
    pixels.data[pixel] = 7;
    pixels.data[pixel + 1] = 11;
    pixels.data[pixel + 2] = 21;
  }

  return {
    finishedAt,
    frame(assembly: number) {
      for (let i = 0; i < arrivals.length; i++) {
        pixels.data[i * 4 + 3] = 255 * smooth(clamp((assembly - arrivals[i]) / feather));
      }
      ctx.putImageData(pixels, 0, 0);
      return canvas;
    },
  };
}

export function createNebulaAscii(canvas: HTMLCanvasElement, sky: HTMLImageElement, ridge: HTMLImageElement, whiteOpening: boolean) {
  const display = canvas.getContext("2d", { alpha: false });
  const grid = document.createElement("canvas");
  const sample = grid.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!display || !sample) return null;
  const backdrop = whiteOpening ? createOpeningBackdrop() : null;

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
    const revealBackdrop = backdrop && assembly < backdrop.finishedAt;
    display!.fillStyle = revealBackdrop ? "#fff" : night;
    display!.fillRect(0, 0, width, height);
    if (revealBackdrop) display!.drawImage(backdrop.frame(assembly), 0, 0, width, height);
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
      // Lift the colored midtones and leave headroom for highlights.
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
