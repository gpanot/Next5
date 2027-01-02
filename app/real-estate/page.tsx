import type { Metadata } from 'next';
import { HomePageV3 } from '../../src/components/marketing/home/HomePageV3';
import { REAL_ESTATE_HOME } from '../../src/components/marketing/shared/sitePaths';

export const metadata: Metadata = {
  title: 'Real Estate Video Maker: Zillow Link to Video | Next5',
  description:
    'Turn your Zillow link into a real estate video in 2 minutes, ready for TikTok, Instagram and Facebook. Zero editing. First video free, then $99 once. No subscription.',
  alternates: { canonical: REAL_ESTATE_HOME },
};

/** Realtor homepage (v3), at /real-estate (the site root is Auto Slideshow). /brand and /TTZillow redirect here. */
export default function HomePage() {
  return <HomePageV3 audience="realtor" />;
}
