'use client';

import { Plus } from 'lucide-react';
import { AppLink as Link } from './AppLink';
import { usePathname, useRouter } from 'next/navigation';
import { prefetchApi } from '../../../hooks/useApi';
import { useEffect, type ReactNode } from 'react';
import { studioHref } from '../../../lib/studioPaths';
import type { ProductLineDto } from '../../../types/business/me';
import { ErrorState } from '../../ui/ErrorState';
import { SkeletonCard, SkeletonText } from '../../ui/Skeleton';
import { BannerStack } from './BannerStack';
import { BottomTabBar } from './BottomTabBar';
import { CreditsPill } from './CreditsPill';
import { AddStudio } from './AddStudio';
import { NoWorkspace } from './NoWorkspace';
import { StudioSwitcher } from './StudioSwitcher';
import { SidebarNav } from './SidebarNav';
import { useWorkspace } from './WorkspaceProvider';
import { VideoProgressPill } from '../listingVideos/VideoProgressPill';

/** Header shortcut for shops. Realtors (brand) add a property from the list on their home. */
const CreateButton = () => {
  const { product } = useWorkspace();
  if (product === 'brand') return null;
  return (
    <Link href="/app/create" className="hidden h-9 items-center gap-1.5 rounded-xl bg-app-cta px-3 text-[13px] font-medium text-app-cta-ink transition-opacity duration-200 hover:opacity-90 sm:flex">
      <Plus aria-hidden className="h-4 w-4" /> Create
    </Link>
  );
};

type PageFrameProps = {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  /** Show the studio switcher on phones (the sidebar has it on desktop). */
  studioSwitcher?: boolean;
  /** Page tabs shown beside the title. They take the title's place on phones, where there is no room for both. */
  tabs?: ReactNode;
  /** A step tracker shown in the top bar (wizards). */
  progress?: ReactNode;
  /** Use the whole pane instead of a centered column. */
  wide?: boolean;
};

/** Page chrome inside the shell: title row, credits pill, banner, content. */
export const AppPage = ({ title, actions, children, studioSwitcher = false, tabs, progress, wide = false }: PageFrameProps) => (
  <div className="flex min-w-0 flex-1 flex-col">
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-app-line bg-app-bg/90 px-5 backdrop-blur-md sm:px-8">
      <h1 className={`truncate text-[20px] font-semibold text-app-ink sm:text-[22px] ${tabs ? 'max-sm:sr-only' : ''}`}>{title}</h1>
      {/* Sits on the header's bottom line, so the picked tab underlines it. */}
      {tabs && <div className="-mb-px mr-auto min-w-0 self-end sm:ml-3">{tabs}</div>}
      {progress && <div className="flex min-w-0 flex-1 justify-center">{progress}</div>}
      <div className="flex shrink-0 items-center gap-2">
        {actions}
        <CreditsPill />
        <CreateButton />
      </div>
    </header>
    <div className={`flex w-full flex-col gap-6 px-5 pb-28 pt-6 sm:px-8 lg:pb-12 ${wide ? '' : 'mx-auto max-w-6xl'}`}>
      {studioSwitcher && <div className="lg:hidden"><StudioSwitcher compact /></div>}
      <BannerStack />
      {children}
    </div>
  </div>
);

/** Leaves a studio the account does not have for the one it does. */
const GoToStudio = ({ studio }: { studio: ProductLineDto }) => {
  const router = useRouter();
  useEffect(() => router.replace(studioHref(studio)), [router, studio]);
  return <div className="mx-auto w-full max-w-md px-5 py-24"><SkeletonText lines={3} /></div>;
};

export const AppShell = ({ children }: { children: ReactNode }) => {
  const { me, loading, error, refresh, routeStudio } = useWorkspace();
  const pathname = usePathname();
  // A realtor's home needs her properties: ask for them now, not after her account has loaded.
  useEffect(() => {
    if (pathname === '/app/brand') prefetchApi('/api/app/listings');
  }, [pathname]);
  const wrongStudio = Boolean(routeStudio && me?.workspace && me.workspace.product !== routeStudio);

  if ((!me || wrongStudio) && loading) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:px-8">
        <SkeletonText lines={2} />
        <div className="grid gap-4 md:grid-cols-2"><SkeletonCard /><SkeletonCard /></div>
      </div>
    );
  }
  if (!me) return <div className="mx-auto max-w-md px-5 py-24"><ErrorState message={error ?? 'Could not load your workspace.'} onRetry={refresh} /></div>;
  if (!me.workspace) return <NoWorkspace email={me.user.email} />;
  // Shop sign-up is closed: an account without a shop goes to the studio it has.
  if (wrongStudio && routeStudio === 'shop') return <GoToStudio studio={me.workspace.product} />;
  if (wrongStudio && routeStudio) return <AddStudio studio={routeStudio} />;

  return (
    <div className="flex min-h-screen">
      <SidebarNav />
      {children}
      <BottomTabBar />
      <VideoProgressPill />
    </div>
  );
};
