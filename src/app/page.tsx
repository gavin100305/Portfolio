import Link from "next/link";
import { ExpandableDotMonogram } from "@/components/professional/brand";
import { OpeningIntro } from "@/components/professional/opening-intro";
import { PageArtwork } from "@/components/professional/page-artwork";
import { PageArtworkPalette } from "@/components/professional/page-artwork-palette";
import { ArtworkFrame } from "@/components/professional/artwork-frame";
import { PageContours } from "@/components/professional/page-contours";
import { ThemeToggle } from "@/components/professional/theme-toggle";
import { TechStack } from "@/components/professional/tech-stack";
import { ProjectGallery } from "@/components/professional/project-gallery";
import { Achievements } from "@/components/professional/achievements";
import { GitHubCalendar } from "@/components/professional/github-calendar";
import { Experience } from "@/components/professional/experience";
import { ContactSection } from "@/components/professional/contact-section";
import { SectionDock } from "@/components/professional/section-dock";
import { SpaceInvitation } from "@/components/professional/space-invitation";
import { PortfolioFooter, PortfolioSocialLinks } from "@/components/professional/portfolio-footer";
import { ResumeButton } from "@/components/professional/resume-button";
import { ButtonSoundEffects } from "@/components/professional/button-sound-effects";
import { ScrollReveals } from "@/components/professional/scroll-reveals";
import "./professional.css";


export default function Home() {
  return <div className="professional-shell folio-home-page min-h-svh bg-folio-background font-folio-sans text-folio-foreground antialiased">
    <PageContours />
    <PageArtworkPalette>
      <PageArtwork />
      <ButtonSoundEffects />
      <ScrollReveals />
      <OpeningIntro />
      <a href="#main" className="folio-skip">Skip to content</a>
      <SectionDock />
      <div className="relative mx-auto bg-transparent max-w-[800px] px-6 sm:px-8">
        <header id="home" className="flex h-20 items-center justify-between sm:h-24">
          <Link href="/" className="folio-home-mark" aria-label="Gavin Soares home">
            <ExpandableDotMonogram />
          </Link>
          <div className="folio-header-actions">
            <ThemeToggle />
          </div>
        </header>
        <main id="main" className="pb-14 pt-2 sm:pb-20">
          <ArtworkFrame />
          <section aria-labelledby="intro-name" className="folio-introduction">
            <h1 id="intro-name" className="sr-only">Gavin Soares</h1>
            <p className="text-sm leading-snug text-folio-muted">
              21, full-stack developer <span className="mx-1" aria-hidden="true">·</span>
              <span className="whitespace-nowrap">
                <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true" className="mr-1 inline-block align-[-2px] text-folio-accent">
                  <circle cx="8" cy="8" r="4.5" />
                  <path d="M8 1.5V4m0 8v2.5M1.5 8H4m8 0h2.5" />
                  <circle cx="8" cy="8" r="1" fill="currentColor" stroke="none" />
                </svg>
                <span className="text-folio-accent">Mumbai</span>, India
              </span>
            </p>
            <p className="mx-auto mt-2 max-w-[66ch] text-base leading-relaxed text-balance text-folio-muted">I study computer engineering in Mumbai, build full-stack apps, and experiment with AI. I like figuring out how to make things work well and feel good to use.</p>
            <div className="folio-intro-actions">
              <div className="folio-intro-primary-actions">
                <ResumeButton compact className="folio-raised-control-primary" />
                <a href="#contact" className="folio-text-link">Say hi</a>
              </div>
              <PortfolioSocialLinks compact />
            </div>
          </section>
          <TechStack />
          <ProjectGallery />
          <Experience />
          <Achievements />
          <GitHubCalendar />
          <ContactSection />
          <SpaceInvitation />
        </main>
        <PortfolioFooter showListeningRoom />
      </div>
    </PageArtworkPalette>
  </div>;
}
