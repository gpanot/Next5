'use client';

import Link from 'next/link';
import { sessionTokenStore } from '../../../lib/localStore';
import { BusinessLogo } from '../../marketing/shared/MarketingHeader';

type NoWorkspaceProps = { email: string };

export const NoWorkspace = ({ email }: NoWorkspaceProps) => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-8 px-5 py-12 text-center">
    <BusinessLogo />
    <div className="max-w-lg">
      <h1 className="font-display text-[36px] font-medium leading-tight text-app-ink">Set up your studio</h1>
      <p className="mt-2 text-[15px] text-app-muted">You’re signed in as {email}. Start here to set it up.</p>
    </div>
    <div className="w-full max-w-sm">
      <Link href="/start/brand" className="block rounded-2xl border border-app-line bg-app-panel p-5 text-left shadow-sm transition-colors duration-200 hover:border-app-accent">
        <p className="text-[16px] font-semibold text-app-ink">Brand Studio</p>
        <p className="mt-1 text-[14px] text-app-muted">On-brand photos and videos of you.</p>
      </Link>
    </div>
    <div className="flex flex-col gap-2 text-[14px]">
      <button type="button" onClick={() => sessionTokenStore.set(null)} className="text-app-muted hover:text-app-ink">Sign out</button>
    </div>
  </div>
);
