// server-only — never import from a 'use client' file.
// The workspaces a chat app (Claude, ChatGPT) can connect to: the user's Real Estate studio and their post workspaces.

import { HttpError } from '../http';
import { listSlideshowWorkspaces, requireSlideshowWorkspace } from '../autoSlideshow/workspaces';
import { getWorkspaceForUser, type StudioWorkspace } from '../workspaces/workspaces';
import { appUrl } from '../email/layout';

/** What the consent screen lists. */
export type Connectable = { id: string; name: string; note: string | null };

export const realEstateWorkspace = (userId: string): Promise<StudioWorkspace | null> => getWorkspaceForUser(userId, 'brand');

/** The studio the home video tools work in: one per user, whichever workspace the connection was made for. */
export const requireRealEstate = async (userId: string): Promise<StudioWorkspace> => {
  const ws = await realEstateWorkspace(userId);
  if (!ws) throw new HttpError(404, 'workspace_not_found', `Set up Real Estate in Next5 first: ${appUrl('/start/brand')}`);
  return ws;
};

export const listConnectable = async (userId: string): Promise<Connectable[]> => {
  const [realEstate, posts] = await Promise.all([realEstateWorkspace(userId), listSlideshowWorkspaces(userId)]);
  return [
    ...(realEstate ? [{ id: realEstate.id, name: realEstate.name, note: 'Real Estate' }] : []),
    ...posts.map((w) => ({ id: w.id, name: w.name, note: w.websiteUrl?.replace(/^https?:\/\//, '') ?? null })),
  ];
};

/** Throws unless the workspace belongs to this user and can be connected. */
export const requireConnectable = async (userId: string, workspaceId: string): Promise<void> => {
  if ((await realEstateWorkspace(userId))?.id === workspaceId) return;
  await requireSlideshowWorkspace(userId, workspaceId);
};
