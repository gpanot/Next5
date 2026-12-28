/**
 * Next5 Homepage v3
 * Source of truth: new website/next5-homepage-v3-final.html
 * Server component — no 'use client'. Audience is server-read from ?for= URL param.
 * Interactivity (audience toggle, demo animation, forms) is handled by the inline
 * vanilla script in v3/script.ts. Motion (hero intro, split headings, scroll
 * reveals, phone tilt) is GSAP via <PageMotion>; smooth scroll is Lenis.
 */
import { Schibsted_Grotesk } from 'next/font/google';
import Script from 'next/script';
import { MotionPrepaint } from '../../motion/MotionPrepaint';
import { PageMotion } from '../../motion/PageMotion';
import { SmoothScroll } from '../../motion/SmoothScroll';
import type { Audience } from './v3/copy';
import { BASE_CSS } from './v3/styles';
import { MOTION_CSS } from './v3/motionStyles';
import { ART_CSS } from './v3/artStyles';
import { LISTING_CSS } from './v3/listingStyles';
import { OUTCOME_CSS } from './v3/outcomeStyles';
import { ListingVideosSection } from './v3/ListingVideosSection';
import { MonthCalendar } from './v3/MonthCalendar';
import { buildHomeScript } from './v3/script';
import { SiteNav, SiteFooter, StickyCta } from './v3/SiteChrome';
import { HeroSection } from './v3/HeroSection';
import { PainSection, WaysSection } from './v3/ProblemSections';
import { AutopilotSection } from './v3/AutopilotSection';
import { OfferSection } from './v3/OfferSection';
import { GuaranteeSection, NumbersSection, FitSection } from './v3/TrustSections';
import { FaqSection, FinalCtaSection } from './v3/ClosingSections';

/** Served from our own domain, so the page does not wait for Google's servers. styles.ts reads the variable. Not preloaded: pages that link here would fetch it too. */
const schibsted = Schibsted_Grotesk({ variable: '--font-schibsted', subsets: ['latin'], display: 'swap', preload: false });

export type { Audience };

export function HomePageV3({ audience = 'realtor' }: { audience?: Audience }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: BASE_CSS + MOTION_CSS + ART_CSS + LISTING_CSS + OUTCOME_CSS }} />

      <MotionPrepaint />
      {/* data-aud is set server-side so CSS hides other audiences before any JS runs. */}
      <div id="home-v3-root" data-aud={audience} className={schibsted.variable}>
        <SiteNav />
        <main id="top">
          <HeroSection audience={audience} />
          <ListingVideosSection />
          <MonthCalendar />
          <PainSection audience={audience} />
          <WaysSection />
          <AutopilotSection />
          <OfferSection audience={audience} />
          <GuaranteeSection />
          <NumbersSection />
          <FitSection audience={audience} />
          <FaqSection />
          <FinalCtaSection audience={audience} />
        </main>
        <SiteFooter />
        <StickyCta />
      </div>

      <SmoothScroll />
      <PageMotion rootId="home-v3-root" tilt />
      <Script id="home-v3-js" strategy="afterInteractive" dangerouslySetInnerHTML={{ __html: buildHomeScript() }} />
    </>
  );
}
