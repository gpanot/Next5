// server-only — never import from a 'use client' file.
// The photo step of the home video card: opens it for a home, then saves each photo on that home.
// Photos come straight to /api/mcp/photos. When the chat app blocks that, the card sends them through a tool instead.

import { after } from 'next/server';
import { PRO_MIN_PHOTOS } from '../../lib/proVideo';
import type { CardPhotos } from '../../lib/videoCard';
import { HttpError } from '../http';
import { saveChatPhoto } from '../listings/chatPhotos';
import { MAX_ROOMS_PER_LISTING, getListing, roomsFor, tagUntaggedRooms } from '../listings/listings';
import { enforceRateLimit } from '../rateLimit';
import { requireRealEstate } from './connectable';
import { homeUrl } from './homeVideos';
import type { McpCaller } from './oauthStore';
import { mintUploadPass, readUploadPass } from './uploadTokens';

export const PHOTO_UPLOAD_PATH = '/api/mcp/photos';
/** The card shrinks photos to about 1 MB. Vercel refuses a body over 4.5 MB. */
export const MAX_PHOTO_BYTES = 4_000_000;
const MAX_PHOTOS_PER_DAY = 300;

export type PhotoStep = Omit<CardPhotos, 'status' | 'continue_token'>;

/** What the card needs to add photos to this home. */
export async function openPhotoStep(caller: McpCaller, homeId: string, origin: string): Promise<PhotoStep> {
  const ws = await requireRealEstate(caller.userId);
  const home = await getListing(ws.id, homeId);
  return {
    home: home.label, have: roomsFor(home).length, min: PRO_MIN_PHOTOS, max: MAX_ROOMS_PER_LISTING, home_url: homeUrl(home.id),
    upload_url: `${origin}${PHOTO_UPLOAD_PATH}`, upload_token: mintUploadPass({ userId: caller.userId, homeId: home.id, startedAt: Date.now() }),
  };
}

/** Finds what room each photo shows, in the background, like after an upload in the app. */
export async function tagPhotosLater(caller: McpCaller, homeId: string): Promise<void> {
  const ws = await requireRealEstate(caller.userId);
  after(() => tagUntaggedRooms(ws.id, homeId).catch((err: unknown) => console.error('[mcp] tagging failed:', err)));
}

/** Saves one photo. `position` is its place in what the user picked. `userId`: who is calling, when we know. */
export async function savePhoto(token: string, bytes: Buffer, position: number, userId?: string): Promise<void> {
  const pass = readUploadPass(token);
  if (userId && userId !== pass.userId) throw new HttpError(403, 'not_yours', 'This photo step belongs to someone else.');
  if (bytes.length > MAX_PHOTO_BYTES) throw new HttpError(413, 'file_too_large', 'This photo is too large.');
  await enforceRateLimit(`chat-photos:${pass.userId}`, MAX_PHOTOS_PER_DAY, 86_400);
  const ws = await requireRealEstate(pass.userId);
  const place = Number.isInteger(position) && position >= 0 && position < 1_000 ? position : 0;
  await saveChatPhoto(ws, pass.homeId, bytes, new Date(pass.startedAt + place));
}
