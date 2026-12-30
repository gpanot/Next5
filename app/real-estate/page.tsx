import type { Metadata } from 'next';
import { HomePageV3 } from '../../src/components/marketing/home/HomePageV3';
import { REAL_ESTATE_HOME } from '../../src/components/marketing/shared/sitePaths';

export const metadata: Metadata = {
  title: 'Next5 | Your new listing on social media in 2 minutes',
  description:
    'Paste your Zillow link. In 2 minutes your listing is a video on proven real estate templates, ready for TikTok, Instagram and Facebook. Zero editing. $99/month, unlimited listings.',
  alternates: { canonical: REAL_ESTATE_HOME },
};

/** Realtor homepage (v3), at /real-estate (the site root is Auto Slideshow). /brand and /TTZillow redirect here. */
export default function HomePage() {
  return <HomePageV3 audience="realtor" />;
}
