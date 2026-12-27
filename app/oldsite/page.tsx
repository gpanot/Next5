import type { Metadata } from 'next';
import { BusinessHome } from '../../src/components/marketing/home/BusinessHome';
import { MarketingShell } from '../../src/components/marketing/shared/MarketingShell';
import { assertBusinessEnabled } from '../../src/server/guards';

/**
 * Archived homepage (v1/v2 design). Preserved at /oldsite for reference.
 * The live realtor / TikTok Shop home is app/TTZillow/page.tsx (v3 design).
 */
export const metadata: Metadata = {
  title: 'Next5 — Photos and videos for realtors (archived)',
  description:
    'New photos of you in your real listings. Plus UGC videos made by our team, every month, without a photoshoot.',
};

export default function OldSitePage() {
  assertBusinessEnabled();
  return (
    <MarketingShell>
      <BusinessHome />
    </MarketingShell>
  );
}
