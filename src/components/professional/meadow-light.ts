// Cache soft-edged pools of light. Changing their position and reach gives
// the impression of passing cloud cover without a visible point of origin.
function glowPlate(colors: string[]) {
  const plate = document.createElement("canvas");
  plate.width = plate.height = 512;
  const c = plate.getContext("2d")!;
  const glow = c.createRadialGradient(256, 256, 0, 256, 256, 256);
  colors.forEach((color, i) => glow.addColorStop([0, 0.26, 0.64, 1][i], color));
  c.fillStyle = glow;
  c.fillRect(0, 0, 512, 512);
  return plate;
}

export function meadowLight() {
  const sun = glowPlate(["#ffba50", "#ffc561cc", "#ffce763e", "#ffde9700"]);
  const moon = glowPlate(["#acbfd0", "#96afc6ab", "#7993b135", "#637fa000"]);
  return (
    ctx: CanvasRenderingContext2D,
    width: number,
    view: number,
    scroll: number,
    time: number,
    night: number,
    exposure: number,
    reveal: number,
  ) => {
    ctx.save();
    ctx.translate(width / 2, -view * 0.13);
    if (night > 0) {
      const drift = time * 0.19 + scroll * 0.00042;
      const radius = Math.max(width * 0.82, view * 0.68);
      const depth = view * (1.08 + 0.045 * Math.cos(drift));
      ctx.globalAlpha = night * reveal * (0.145 + 0.035 * exposure);
      ctx.drawImage(moon, -radius, -depth, 2 * radius, 2 * depth);
      const half = radius * 0.68;
      const centre = width * 0.19 * Math.sin(drift);
      ctx.globalAlpha = night * reveal * (0.045 + 0.016 * Math.sin(drift * 1.47));
      ctx.drawImage(moon, centre - half, -depth * 0.48, half * 2, depth * 1.46);
    }
    if (night < 1) {
      const drift = time * 0.32 + scroll * 0.00066;
      const daylight = (1 - night) * reveal * (1 + exposure * 0.34);
      const spread = Math.max(width * 0.86, view * 0.56);
      ctx.globalAlpha = daylight * 0.13;
      ctx.drawImage(sun, -spread, -view, 2 * spread, view * 2);
      // Offset the two sides slightly so sunlight grazes the flowers at
      // different times while the central column stays close to white.
      for (const side of [-1, 1]) {
        const phase = drift + side * 1.3;
        const x = width * side * (0.34 + 0.062 * Math.sin(phase));
        const y = view * (0.41 + 0.086 * Math.sin(phase * 0.87));
        const radius = width * 0.24 + view * 0.06;
        const depth = view * (0.53 + 0.09 * Math.cos(phase));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-side * 0.36 + 0.065 * Math.sin(phase));
        ctx.globalAlpha = daylight * (0.12 + 0.052 * Math.cos(phase * 1.32));
        ctx.drawImage(sun, -radius, -depth, radius * 2, depth * 2);
        ctx.restore();
      }
    }
    ctx.restore();
  };
}
