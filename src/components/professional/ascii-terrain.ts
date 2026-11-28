import { DESK_HEIGHT, DESK_WIDTH } from "./ascii-scene";

const layers = [
  { speed: 42, base: 304, relief: 119, spacing: 112, seed: 8 },
  { speed: 112, base: 361, relief: 86, spacing: 72, seed: 31 },
];

function noise(index: number, seed: number) {
  const value = Math.sin(index * 127.1 + seed * 53.7) * 43758.5453;
  return value - Math.floor(value);
}

function ridge(x: number, seed: number) {
  const left = Math.floor(x);
  const blend = x - left;
  return noise(left, seed) * (1 - blend) + noise(left + 1, seed) * blend;
}

export function createAsciiTerrain() {
  const backdrop = new Path2D();
  backdrop.rect(0, 0, DESK_WIDTH, DESK_HEIGHT);

  function cutout(points: readonly (readonly [number, number])[]) {
    backdrop.moveTo(...points[0]);
    for (const point of points.slice(1)) backdrop.lineTo(...point);
    backdrop.closePath();
  }

  // Solid silhouettes keep the hills behind the stipple, including the
  // dark spaces between the foreground dots.
  cutout([[232, 186], [289, 152], [514, 152], [514, 338], [454, 374], [389, 374],
    [410, 400], [292, 400], [312, 373], [232, 373]]);
  cutout([[601, 48], [884, 48], [885, 323], [899, 339], [899, 353], [588, 353], [588, 337], [601, 321]]);
  cutout([[115, 274], [151, 302], [166, 271], [191, 270], [189, 318], [199, 323],
    [193, 337], [182, 350], [182, 390], [129, 390], [129, 348], [148, 340], [121, 317]]);
  backdrop.rect(684, 354, 65, 38);

  return function paintTerrain(ctx: CanvasRenderingContext2D, width: number, height: number,
    time: number, palette: readonly [string, string]) {
    const scale = width / DESK_WIDTH;
    const step = width < 460 ? 12 : 10;
    ctx.save();
    ctx.scale(scale, height / DESK_HEIGHT);
    ctx.clip(backdrop, "evenodd");
    ctx.font = `600 ${step * 1.28}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const [index, layer] of layers.entries()) {
      const offset = time * layer.speed;
      const heightAt = (x: number) => layer.base - layer.relief * (
        ridge(x / layer.spacing, layer.seed) * .78 + ridge(x / (layer.spacing * .27), layer.seed + 1) * .22
      );
      ctx.fillStyle = palette[index];
      for (let column = Math.floor(offset / step); column * step < offset + DESK_WIDTH + step; column++) {
        const world = column * step;
        const x = world - offset;
        const peak = heightAt(world);
        const slope = heightAt(world + step) - heightAt(world - step);
        const top = Math.ceil(peak / step);
        ctx.globalAlpha = index ? .76 : .59;
        ctx.fillText(slope < -4 ? "/" : slope > 4 ? "\\" : "_", x, top * step);
        for (let row = top + 1; row * step < 388; row++) {
          const grain = noise(column * 17 + row * 31, layer.seed);
          const depth = (row * step - peak) / (388 - peak);
          if (grain > .75 - depth * .45) continue;
          ctx.globalAlpha = (index ? .46 : .27) * (1 - depth * .82);
          ctx.fillText(grain < .18 ? "#" : grain < .37 ? "+" : ":", x, row * step);
        }
      }
    }
    ctx.restore();
  };
}
