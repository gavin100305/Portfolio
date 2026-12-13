// Heights of the skyline in the shared day and night artwork, from left to right.
const skyline = [
  .644, .621, .601, .574, .563, .551, .531, .507, .487, .487, .472,
  .469, .466, .455, .446, .437, .426, .414, .388, .385, .391, .385,
  .370, .362, .350, .318, .312, .280, .259, .257, .233, .230, .242,
];

const trails = [
  { x: .08, y: .77, right: .33, rise: .14, spread: .041, duration: 6.7 },
  { x: .22, y: .56, right: .46, rise: .12, spread: .025, duration: 7.5 },
  { x: .39, y: .73, right: .66, rise: .19, spread: .049, duration: 8.1 },
  { x: .58, y: .90, right: .87, rise: .12, spread: .048, duration: 6.2 },
  { x: .71, y: .62, right: .97, rise: .16, spread: .035, duration: 7.1 },
];

// Both the artwork and its footer crops use the same sparse wind trails.
export const duneGrains = trails.flatMap(trail => Array.from({ length: 28 }, (_, index) => ({
  trail,
  start: (index * .61803398875) % 1,
  offset: Math.sin(index * 8.67) * trail.spread,
  speed: .85 + (index % 7) * .092,
  size: 1.2 + (index % 5) * .70,
  shadow: index % 3 === 0,
})));

function feather(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function makeCloudMask() {
  const mask = document.createElement("canvas");
  mask.width = 256;
  mask.height = 144;
  const context = mask.getContext("2d");
  if (!context) return null;
  const pixels = context.createImageData(mask.width, mask.height);

  for (let column = 0; column < mask.width; column++) {
    const x = column / (mask.width - 1);
    const point = x * (skyline.length - 1);
    const left = Math.min(skyline.length - 2, Math.floor(point));
    const ridge = skyline[left] + (skyline[left + 1] - skyline[left]) * (point - left);
    const edge = feather(Math.min(x, 1 - x) / .067);
    const nameWidth = feather((.20 - Math.abs(x - .5)) / .032);

    for (let row = 0; row < mask.height; row++) {
      const y = row / (mask.height - 1);
      const aboveRidge = feather((ridge - y - .025) / .063);
      const nameHeight = feather((.103 - Math.abs(y - .064)) / .042);
      pixels.data[(row * mask.width + column) * 4 + 3] = Math.round(
        255 * edge * aboveRidge * (1 - nameWidth * nameHeight),
      );
    }
  }

  context.putImageData(pixels, 0, 0);
  return mask;
}

export function createDuneMotion(image: HTMLImageElement, light: boolean) {
  const mask = makeCloudMask();
  const clouds = document.createElement("canvas");
  const context = clouds.getContext("2d");
  return {
    resize(pixelWidth: number, pixelHeight: number) {
      if (!context || !mask) return;
      const resolution = Math.min(1, 840 / pixelWidth);
      clouds.width = Math.max(1, Math.round(pixelWidth * resolution));
      clouds.height = Math.max(1, Math.round(pixelHeight * resolution));
    },
    draw(display: CanvasRenderingContext2D, width: number, height: number, time: number) {
      const entrance = feather(time / 1.5);
      if (context && mask) {
        const { width: cloudWidth, height: cloudHeight } = clouds;
        const sourceHeight = image.naturalHeight;
        context.clearRect(0, 0, cloudWidth, cloudHeight);
        // Upper and lower bands drift at different speeds. The mask holds the name and skyline still.
        const bands = 32;
        for (let band = 0; band < bands; band++) {
          const y = band / bands * .68;
          const start = Math.round(y * cloudHeight);
          const end = Math.round((band + 1) / bands * .68 * cloudHeight);
          const slip = Math.sin(time * (.13 + y * .16)) * .037;
          const curl = (Math.sin(time * .36 + y * 24) - Math.sin(y * 24)) * .0025;
          context.drawImage(image, 0, y * sourceHeight, image.naturalWidth, .68 / bands * sourceHeight,
            (slip + curl) * cloudWidth, start, cloudWidth, end - start);
        }
        context.globalCompositeOperation = "destination-in";
        context.drawImage(mask, 0, 0, cloudWidth, cloudHeight);
        context.globalCompositeOperation = "source-over";
        display.globalAlpha = entrance;
        display.drawImage(clouds, 0, 0, width, height);
      }

      // Short, staggered strokes follow the slope as wind lifts grains off the surface.
      const scale = Math.max(.68, width / 675);
      for (const { trail, start, offset, speed, size, shadow } of duneGrains) {
        const phase = (start + time * speed / trail.duration) % 1;
        const gust = .65 + .35 * Math.sin(time * .66 - trail.x * 13) ** 2;
        const life = Math.sin(phase * Math.PI) ** 2;
        const x = (trail.x + (trail.right - trail.x) * phase) * width;
        const y = (trail.y - trail.rise * phase + offset - Math.sin(phase * Math.PI) * .014) * height;
        const opacity = entrance * gust * life * (light ? .65 : .76);
        const length = size * scale;
        display.fillStyle = light ? (shadow ? "#ad5a22" : "#fff5d6") : "#ffe7ac";
        display.globalAlpha = opacity * .32;
        display.fillRect(x - length, y + .32 * scale, length, .68 * scale);
        display.globalAlpha = opacity;
        display.fillRect(x, y, length, 1.04 * scale);
      }
      display.globalAlpha = 1;
    },
  };
}
