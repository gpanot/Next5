'use client';

import { UserGate } from '../../../../src/components/admin/autoSlideshow/UserGate';
import { ConnectClaude } from '../../../../src/components/admin/autoSlideshow/mcp/ConnectClaude';

/**
 * /oauth/authorize — Claude's sign-in screen for the Next5 connector (OAuth authorization endpoint). Signed out: the
 * email link comes back here with the same query. Signed in: pick a workspace and allow, or cancel. New users get
 * their Real Estate workspace when they allow.
 */
export default function AuthorizePage() {
  const returnTo = typeof window === 'undefined' ? undefined : `${window.location.pathname}${window.location.search}`;
  return (
    <UserGate destination="app" title="Log in to connect Next5" returnTo={returnTo}>
      {(token) => <ConnectClaude token={token} />}
    </UserGate>
  );
}
