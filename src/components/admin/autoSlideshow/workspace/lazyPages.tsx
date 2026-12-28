'use client';

/**
 * The workspace pages, each in its own script: opening the Calendar does not wait for the code of Campaigns, Library,
 * Brand and Analytics. The page being opened loads first; the others follow a moment later, so moving between
 * pages stays instant.
 */
import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import { pageOf, type WorkspacePageId as PageId } from './workspaceNav';
import { WorkspaceContentSkeleton } from './WorkspaceShellSkeleton';

/** Ideas and Calendar are two views of one mounted page: they share the ideas deck and the day plan it fills. */
export type Slot = Exclude<PageId, 'ideas'>;
export const slotOf = (page: PageId): Slot => (page === 'ideas' ? 'calendar' : page);

type PageProps = { token: string; workspaceId: string };
type Loader = () => Promise<ComponentType<PageProps>>;

const LOADERS: Record<Slot, Loader> = {
  calendar: () => import('./WorkspaceApp').then((m) => m.WorkspaceApp),
  campaigns: () => import('../campaigns/CampaignsPage').then((m) => m.CampaignsPage),
  content: () => import('../content/ContentPage').then((m) => m.ContentPage),
  brand: () => import('../brand/BrandPage').then((m) => m.BrandPage),
  analytics: () => import('../analytics/AnalyticsPage').then((m) => m.AnalyticsPage),
  credits: () => import('../settings/credits/CreditsPage').then((m) => m.CreditsPage),
};

/** next/dynamic only accepts options written in the call itself. */
export const LAZY_PAGES: Record<Slot, ComponentType<PageProps>> = {
  calendar: dynamic(LOADERS.calendar, { loading: WorkspaceContentSkeleton }),
  campaigns: dynamic(LOADERS.campaigns, { loading: WorkspaceContentSkeleton }),
  content: dynamic(LOADERS.content, { loading: WorkspaceContentSkeleton }),
  brand: dynamic(LOADERS.brand, { loading: WorkspaceContentSkeleton }),
  analytics: dynamic(LOADERS.analytics, { loading: WorkspaceContentSkeleton }),
  credits: dynamic(LOADERS.credits, { loading: WorkspaceContentSkeleton }),
};

/** A failed preload is not an error: the page asks for its script again when it opens. */
const preload = (slot: Slot) => LOADERS[slot]().then(() => undefined, () => undefined);

/** Leaves the network to the opened page's data and images first. */
const OTHERS_AFTER_MS = 2_500;

/** Loads the script of the page at `pathname` now, and the other pages' scripts a little later. */
export const preloadPages = (pathname: string): void => {
  const first = slotOf(pageOf(pathname));
  const others = (Object.keys(LOADERS) as Slot[]).filter((slot) => slot !== first);
  void preload(first).then(() => window.setTimeout(() => others.forEach((slot) => void preload(slot)), OTHERS_AFTER_MS));
};
