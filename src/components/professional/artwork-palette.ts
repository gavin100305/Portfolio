import { elaborateMotionDisabledQuery } from "./motion-preferences";
import type { ArtworkId } from "./artwork-scenes";

const duration = 6000;
const channels = {
  light: "--folio-accent-light",
  dark: "--folio-accent-dark",
  button: "--folio-button-tone",
} as const;
const contourColor = {
  desk: "",
  pond: "var(--folio-contour-pond)",
  plateau: "var(--folio-contour-meadow)",
  grove: "var(--folio-contour-gold)",
  snow: "var(--folio-contour-snow)",
} satisfies Record<ArtworkId, string>;
const tintable = [
  "button:not(.folio-keycap-face)", "a", "input", "textarea",
  '[class*="text-folio-accent"]', '[class*="bg-folio-accent"]',
  ".folio-keycap", ".folio-section-indicator", ".folio-career-details",
  ".folio-career-card-header", ".folio-career-category", ".folio-contribution-readout",
  ".folio-contribution-swatch", ".folio-contact-actions", ".folio-contact-feedback",
  ".folio-space-eyebrow", ".sk-vinyl-deck", ".sk-vinyl-rack",
].join(", ");

function readPalette(element: HTMLElement) {
  const style = getComputedStyle(element);
  return Object.fromEntries(Object.entries(channels).map(([channel, property]) => [
    channel, style.getPropertyValue(property).trim(),
  ]));
}

export function snapshotPalette(shell: HTMLElement, scene: ArtworkId) {
  const local = new Map(
    Array.from(shell.querySelectorAll<HTMLElement>("[data-folio-palette]"), element => [
      element, readPalette(element),
    ] as const),
  );
  return { scene, colors: readPalette(shell), local };
}

export function animatePalette(shell: HTMLElement, previous: ReturnType<typeof snapshotPalette>) {
  const motion = matchMedia(elaborateMotionDisabledQuery);
  if (motion.matches) return;

  const destination = readPalette(shell);
  const elements = Array.from(shell.querySelectorAll<HTMLElement>(tintable));
  const floating = elements.filter(element => element.closest(".folio-section-dock, dialog"));
  const panel = shell.querySelector(".folio-contours") ?? shell;
  shell.style.setProperty("--folio-contour-source", contourColor[previous.scene]);
  let band = 48;
  for (const channel of Object.keys(channels)) {
    shell.style.setProperty(`--folio-origin-${channel}`, previous.colors[channel]);
    shell.style.setProperty(`--folio-target-${channel}`, destination[channel]);
  }

  function place(items: HTMLElement[], panelBounds: DOMRect) {
    const span = panelBounds.height + band;
    const positions = items.map(element => {
      const bounds = element.getBoundingClientRect();
      const center = bounds.top + bounds.height / 2 - panelBounds.top;
      return (Math.max(0, Math.min(panelBounds.height, center)) + band / 2) / span;
    });
    items.forEach((element, i) => element.style.setProperty("--folio-palette-position", String(positions[i])));
  }

  function resize() {
    const bounds = panel.getBoundingClientRect();
    band = Math.max(48, bounds.height * .045);
    shell.style.setProperty("--folio-palette-band", `${band}px`);
    shell.style.setProperty("--folio-palette-scale", String((bounds.height + band) / band));
    place(elements, bounds);
  }

  function scroll() { place(floating, panel.getBoundingClientRect()); }

  resize();
  for (const element of elements) {
    const origin = previous.local.get(element);
    if (origin) for (const [channel, color] of Object.entries(origin)) {
      element.style.setProperty(`--folio-from-${channel}`, color);
    }
    element.dataset.folioPalette = "";
  }

  const paletteFrames = (colors: Record<string, string>, progress: string) => ({
    ...Object.fromEntries(Object.entries(channels).map(([channel, property]) => [property, colors[channel]])),
    "--folio-palette-progress": progress,
  });
  // Controls use the same sweep as the contours, sampling it at their centers.
  const animation = shell.animate([
    paletteFrames(previous.colors, "0"),
    paletteFrames(destination, "1"),
  ], { duration, easing: "linear" });

  const bounds = new ResizeObserver(resize);
  bounds.observe(panel);
  window.addEventListener("scroll", scroll, { passive: true });
  motion.addEventListener("change", preferenceChanged);

  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    animation.cancel();
    bounds.disconnect();
    window.removeEventListener("scroll", scroll);
    motion.removeEventListener("change", preferenceChanged);
    for (const element of elements) {
      delete element.dataset.folioPalette;
      element.style.removeProperty("--folio-palette-position");
      for (const channel of Object.keys(channels)) element.style.removeProperty(`--folio-from-${channel}`);
    }
    for (const channel of Object.keys(channels)) {
      shell.style.removeProperty(`--folio-origin-${channel}`);
      shell.style.removeProperty(`--folio-target-${channel}`);
    }
    shell.style.removeProperty("--folio-contour-source");
    shell.style.removeProperty("--folio-palette-band");
    shell.style.removeProperty("--folio-palette-scale");
  }

  function preferenceChanged() { if (motion.matches) stop(); }

  animation.onfinish = stop;
  return stop;
}
