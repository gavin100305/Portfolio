"use client";

import { elaborateMotionDisabledQuery } from "./motion-preferences";
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { animatePalette, snapshotPalette } from "./artwork-palette";
import { PondWater } from "./pond-water";
import { openingArtwork, type ArtworkId } from "./artwork-scenes";

type ArtworkSelection = { artwork: ArtworkId; selectArtwork: (scene: ArtworkId) => void };

const defaultSelection: ArtworkSelection = { artwork: openingArtwork, selectArtwork: () => {} };
const SharedArtworkSelection = createContext(defaultSelection);
type PondGlass = "intact" | "cracked" | "fractured" | "broken" | "repairing";
const nextGlass: Record<PondGlass, PondGlass> = {
  intact: "cracked",
  cracked: "fractured",
  fractured: "broken",
  broken: "repairing",
  repairing: "repairing",
};
export const PageArtworkSelection = createContext<ArtworkSelection & {
  glass: PondGlass;
  toggleGlass: () => void;
}>({ ...defaultSelection, glass: "intact", toggleGlass: () => {} });

export function ArtworkSelectionProvider({ children }: { children: ReactNode }) {
  const [artwork, setArtwork] = useState<ArtworkId>(openingArtwork);
  return <SharedArtworkSelection.Provider value={{ artwork, selectArtwork: setArtwork }}>
    {children}
  </SharedArtworkSelection.Provider>;
}

export function PageArtworkPalette({ children, revealOnEntry = false }: { children: ReactNode; revealOnEntry?: boolean }) {
  const { artwork, selectArtwork: setArtwork } = useContext(SharedArtworkSelection);
  const [glass, setGlass] = useState<PondGlass>("intact");
  const marker = useRef<HTMLSpanElement>(null);
  const previousPalette = useRef<ReturnType<typeof snapshotPalette> | null>(null);

  function selectArtwork(scene: ArtworkId) {
    if (scene === artwork) return;
    const shell = marker.current?.closest<HTMLElement>(".professional-shell");
    if (shell && !matchMedia(elaborateMotionDisabledQuery).matches) previousPalette.current = snapshotPalette(shell, artwork);
    setGlass("intact");
    setArtwork(scene);
  }

  useLayoutEffect(() => {
    let previous = previousPalette.current;
    const element = marker.current;
    const shell = element?.closest<HTMLElement>(".professional-shell");
    previousPalette.current = null;
    if (!element || !shell) return;
    if (!previous && revealOnEntry && artwork !== openingArtwork && !matchMedia(elaborateMotionDisabledQuery).matches) {
      // Read the opening palette before paint so the inherited scene can sweep in on this page.
      element.dataset.folioArtwork = openingArtwork;
      previous = snapshotPalette(shell, openingArtwork);
      element.dataset.folioArtwork = artwork;
    }
    if (previous) return animatePalette(shell, previous);
  }, [artwork, revealOnEntry]);

  return <PageArtworkSelection.Provider value={{
    artwork, selectArtwork, glass,
    toggleGlass: () => setGlass(previous => nextGlass[previous]),
  }}>
    <span ref={marker} data-folio-artwork={artwork} hidden />
    <PondWater
      active={artwork === "pond" && glass === "broken"}
      onDrained={() => setGlass(previous => previous === "repairing" ? "intact" : previous)}
    />
    {children}
  </PageArtworkSelection.Provider>;
}
