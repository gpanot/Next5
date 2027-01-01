'use client';

import { ImpersonationBanner } from '../../../../src/components/admin/shared/ImpersonationBanner';
import { ConnectClaude } from '../../../../src/components/admin/autoSlideshow/mcp/ConnectClaude';
import { ConnectEntry } from '../../../../src/components/admin/autoSlideshow/mcp/ConnectEntry';
import { ConnectSkeleton } from '../../../../src/components/admin/autoSlideshow/mcp/ConnectFrame';
import { sessionTokenStore } from '../../../../src/lib/localStore';

/**
 * /oauth/authorize — the connect screen for Claude and ChatGPT (OAuth authorization endpoint). Signed out: an email box
 * that connects a new user at once, or asks an existing one for the code we email. Signed in: Allow or Cancel.
 */
export default function AuthorizePage() {
  const token = sessionTokenStore.useValue();
  if (token === undefined) return <ConnectSkeleton />;
  if (!token) return <ConnectEntry />;
  return (
    <>
      <ConnectClaude token={token} />
      <ImpersonationBanner />
    </>
  );
}
