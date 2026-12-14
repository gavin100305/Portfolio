const smooth = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

type Flight = {
  progress: number;
  night: boolean;
  blooms: string[];
  leaders: Set<object>;
};
const flights = new WeakMap<HTMLCanvasElement, Flight>();

// The normal scene loop supplies live coordinates and identity. The offset
// starts and ends at zero, so drift and perching carry on uninterrupted.
export function fireflyShift(
  canvas: HTMLCanvasElement,
  fly: object,
  x: number,
  y: number,
  phase: number,
  brightness: number,
) {
  const flight = flights.get(canvas);
  if (!flight) return;
  const { progress: t, night, leaders, blooms } = flight;
  if (
    t < 0.18 &&
    brightness > 0.2 &&
    leaders.size < 7 &&
    x >= 0 &&
    x <= innerWidth &&
    y >= 0 &&
    y <= innerHeight
  )
    leaders.add(fly);
  const delay = 0.055 * (1 + Math.sin(phase));
  const age = Math.max(0, (t - delay) / (1 - delay));
  const strength = Math.sin(Math.PI * age) ** 2;
  const dx = strength * ((innerWidth * 0.5 - x) * 0.34 + Math.sin(phase + age * 5) * 34);
  const dy = strength * ((night ? 18 : -52) + Math.cos(phase + age * 4) * 35);
  if (leaders.has(fly) && t < 0.84) {
    const radius = smooth((t - 0.12 - delay) / 0.65) * Math.hypot(innerWidth, innerHeight) * 0.72;
    const edge = Math.max(0, radius - Math.min(245, innerWidth * 0.31));
    blooms.push(
      `radial-gradient(circle at ${Math.round(x + dx)}px ${Math.round(y + dy)}px, rgb(0 0 0 / ${smooth(radius / 120)}) ${Math.round(edge)}px, transparent ${Math.round(radius)}px)`,
    );
  }
  return { dx, dy, strength, leading: leaders.has(fly) };
}

export async function groveTransition(
  shell: HTMLElement,
  night: boolean,
  apply: () => void,
  signal: AbortSignal,
) {
  const root = document.documentElement;
  const canvas = shell.querySelector<HTMLCanvasElement>(
    shell.dataset.forest ? ".grove-lanterns" : ".folio-page-artwork",
  );
  if (!canvas || !document.startViewTransition) return apply();
  const duration = 2250;
  const flight: Flight = { progress: 0, night, blooms: [], leaders: new Set() };
  flights.set(canvas, flight);
  canvas.style.viewTransitionName = "grove-lights";
  root.dataset.groveTransition = night ? "night" : "day";
  root.style.setProperty("--grove-duration", duration + "ms");
  let frame = 0;
  let transition: ViewTransition | undefined;
  const stop = () => transition?.skipTransition();
  signal.addEventListener("abort", stop, { once: true });
  try {
    transition = document.startViewTransition(apply);
    await transition.ready;
    const start = performance.now();
    function paint(now: number) {
      const t = Math.min(1, (now - start) / duration);
      flight.progress = t;
      // The grove renders at 30 fps. Keep its previous mask between draws.
      if (t >= 0.84) root.style.setProperty("--grove-blooms", "none");
      else if (flight.blooms.length || !flight.leaders.size) {
        const rest = flight.leaders.size ? smooth((t - 0.55) / 0.28) : smooth((t - 0.17) / 0.56);
        const mask = flight.blooms.splice(0);
        mask.push(`linear-gradient(rgb(0 0 0 / ${rest}),rgb(0 0 0 / ${rest}))`);
        root.style.setProperty("--grove-blooms", mask.join(","));
      }
      if (t < 1) frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
    await transition.finished;
  } catch {
    if (!transition) apply();
    stop();
  } finally {
    signal.removeEventListener("abort", stop);
    cancelAnimationFrame(frame);
    flights.delete(canvas);
    canvas.style.removeProperty("view-transition-name");
    delete root.dataset.groveTransition;
    root.style.removeProperty("--grove-duration");
    root.style.removeProperty("--grove-blooms");
  }
}
