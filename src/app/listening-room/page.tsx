import type { Metadata } from "next";
import Link from "next/link";
import { ButtonSoundEffects } from "@/components/professional/button-sound-effects";
import { ListeningRoom } from "@/components/professional/listening-room";
import { PageArtworkPalette } from "@/components/professional/page-artwork-palette";
import { PageContours } from "@/components/professional/page-contours";
import { ThemeToggle } from "@/components/professional/theme-toggle";
import { getSpotifyShelf } from "@/lib/spotify";
import "../professional.css";
import "./listening-room.css";

export const metadata: Metadata = {
  title: "Listening Room",
  description: "Flip through a small record collection in Gavin Soares’s Listening Room.",
  alternates: { canonical: "/listening-room" },
};

export default async function ListeningRoomPage() {
  const shelf = await getSpotifyShelf();
  return <div className="professional-shell folio-listening-page min-h-svh bg-folio-background font-folio-sans text-folio-foreground antialiased">
    <PageContours variant="grooves" />
    <PageArtworkPalette revealOnEntry>
      <ButtonSoundEffects />
      <div className="relative mx-auto max-w-[800px] px-5 pb-16 sm:px-8">
        <header className="flex h-20 items-center justify-between sm:h-24">
          <Link href="/#folio-footer" className="folio-raised-control folio-raised-control-primary">← Back to portfolio</Link>
          <ThemeToggle />
        </header>
        <main>
          <ListeningRoom shelf={shelf} />
        </main>
      </div>
    </PageArtworkPalette>
  </div>;
}
