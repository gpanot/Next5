'use client';

import Link from 'next/link';
import { BusinessLogo } from '../../../marketing/shared/MarketingHeader';
import { REAL_ESTATE_HOME } from '../../../marketing/shared/sitePaths';
import { GUIDES_HUB } from '../../../../content/guides';
import { sessionTokenStore } from '../../../../lib/localStore';
import { SLIDESHOW_HOME, SLIDESHOW_LOGIN, SLIDESHOW_PRICING } from './WorkspaceContext';

/** Top bar of the public pages (home, guides, pricing): For realtors, Guides, Pricing, then Log in, or My workspace when the user is signed in. Phones have no room for Guides: it is in the footer. */
export function PublicTopBar({ page }: { page?: 'home' | 'pricing' | 'guides' }) {
  const token = sessionTokenStore.useValue();
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-app-line bg-app-bg/90 px-5 backdrop-blur-md sm:px-8">
      <BusinessLogo href={SLIDESHOW_HOME} />
      <nav className="ml-auto flex items-center gap-1 text-sm font-medium sm:gap-2">
        <Link href={REAL_ESTATE_HOME} className="px-2 py-2 whitespace-nowrap text-app-muted transition-colors hover:text-app-ink sm:px-3">
          <span className="hidden sm:inline">For </span>
          <span className="capitalize sm:normal-case">realtors</span>
        </Link>
        <Link href={GUIDES_HUB} aria-current={page === 'guides' ? 'page' : undefined} className="hidden px-2 py-2 text-app-muted transition-colors hover:text-app-ink aria-[current=page]:text-app-ink sm:block sm:px-3">
          Guides
        </Link>
        <Link href={SLIDESHOW_PRICING} aria-current={page === 'pricing' ? 'page' : undefined} className="px-2 py-2 text-app-muted transition-colors hover:text-app-ink aria-[current=page]:text-app-ink sm:px-3">
          Pricing
        </Link>
        {token !== undefined && (
          <Link href={SLIDESHOW_LOGIN} className="flex min-h-10 items-center rounded-full border border-app-line px-3 whitespace-nowrap sm:px-4 text-app-ink transition-colors hover:bg-app-sunken">
            {token ? <><span className="hidden sm:inline">My&nbsp;</span><span className="capitalize sm:normal-case">workspace</span></> : 'Log in'}
          </Link>
        )}
      </nav>
    </header>
  );
}
