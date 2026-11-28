import type { ArtworkId } from "./artwork-scenes";

const paletteDuration = 6000;
const paletteColors = ["--folio-accent-light", "--folio-accent-dark", "--folio-button-tone"] as const;
const contourColor = {
  desk: "",
  pond: "var(--folio-contour-pond)",
  plateau: "var(--folio-contour-meadow)",
  grove: "var(--folio-contour-gold)",
  snow: "var(--folio-contour-snow)",
} satisfies Record<ArtworkId, string>;

export function readPalette(shell: HTMLElement) {
  const computed = getComputedStyle(shell);
  return Object.fromEntries(paletteColors.map(name => [name, computed.getPropertyValue(name).trim()]));
}

export function animatePalette(shell: HTMLElement, previous: { colors: ReturnType<typeof readPalette>; scene: ArtworkId }) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches) return;

  const destination = readPalette(shell);
  shell.style.setProperty("--folio-contour-source", contourColor[previous.scene]);
  // The same animation moves the contour front and blends both modes'
  // accent values, even if the user toggles light/dark during the sweep.
  const palette = shell.animate([
    { ...previous.colors, "--folio-palette-progress": "0" },
    { ...destination, "--folio-palette-progress": "1" },
  ], { duration: paletteDuration, easing: "linear" });
  function stop() {
    palette.cancel();
    shell?.style.removeProperty("--folio-contour-source");
  }
  function preferenceChanged() { if (motion.matches) stop(); }
  palette.onfinish = stop;
  motion.addEventListener("change", preferenceChanged);
  return () => {
    motion.removeEventListener("change", preferenceChanged);
    stop();
  };
}
