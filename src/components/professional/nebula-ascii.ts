const ramp = " .,:-+*xoO#%@";
const ground = "#070b15";
const channel = (value: number) => Math.max(0, Math.min(31, Math.round(value / 8)));
const luma = (r: number, g: number, b: number) => (r * .24 + g * .63 + b * .13) / 255;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function buildGlyphArrivals(columns: number, rows: number) {
  const anchors = [[.22, .24], [.73, .29], [.43, .76], [.83, .8]];
  return Array.from({ length: rows * columns }, (_, index) => {
    const x = (index % columns + .5) / columns;
    const y = (Math.floor(index / columns) + .5) / rows;
    let distance = Infinity;
    let offsetX = 0, offsetY = 0;
    for (const [anchorX, anchorY] of anchors) {
      const dx = x - anchorX, dy = y - anchorY;
      const radius = Math.hypot(dx, dy * .7);
      if (radius >= distance) continue;
      distance = radius;
      offsetX = dx;
      offsetY = dy;
    }
    const seed = (Math.imul(index + 1, 0x9e3779b1) >>> 0) / 4294967296;
    const drift = seed - .5;
    return {
      delay: Math.min(distance * 1.3, .38) + seed * .16,
      dx: offsetX * .34 + drift * .12,
      dy: offsetY * .28 + drift * .09 + (y > .53 ? .07 : -.025),
    };
  });
}

export function createNebulaAscii(canvas: HTMLCanvasElement, sky: HTMLImageElement, ridge: HTMLImageElement) {
  const display = canvas.getContext("2d", { alpha: false });
  const grid = document.createElement("canvas");
  const sample = grid.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!display || !sample) return null;

  let width = 0, height = 0, cellWidth = 0, cellHeight = 0;
  let arrivals: ReturnType<typeof buildGlyphArrivals> = [];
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
    arrivals = buildGlyphArrivals(columns, rows);
    cellWidth = w / columns;
    cellHeight = h / rows;
    display!.font = `650 ${cellWidth * 1.54}px ui-monospace, Menlo, Consolas, monospace`;
    display!.textAlign = "center";
    display!.textBaseline = "middle";
    sample!.imageSmoothingQuality = "high";
  }

  function draw(elapsed: number, assembly = 1) {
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
    display!.fillStyle = ground;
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
      const tone = Math.min(1, Math.max(0, (light - .047) / .86));
      const level = Math.round(tone ** .78 * (ramp.length - 1));
      if (!level && !star) continue;
      let atX = (x / 2 + .5) * cellWidth;
      let atY = (y / 2 + .52) * cellHeight;
      if (assembly < 1) {
        const arrival = arrivals[y / 2 * (sampleWidth / 2) + x / 2];
        const delay = star ? arrival.delay * .48 : .04 + arrival.delay;
        const progress = clamp((assembly - delay) / .4);
        if (!progress) continue;
        const remaining = (1 - progress) ** 3;
        atX += arrival.dx * width * remaining;
        atY += arrival.dy * height * remaining;
        display!.globalAlpha = 1 - (1 - progress) ** 2;
      }
      // Open up the midtones while keeping bright clouds from losing their hue.
      const brightest = Math.max(1, r, g, b);
      const exposure = Math.min(1.83, 224 / brightest);
      const lift = star ? 25 + (peak - light) * 245 : 28;
      const red = channel(r * exposure + (r - g) * .14 + lift);
      const green = channel(g * exposure + lift);
      const blue = channel(b * exposure + (b - g) * .19 + lift);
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
