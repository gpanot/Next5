// server-only — never import from a 'use client' file.
// Photos added on the card in a chat (Claude, ChatGPT). They are saved like photos uploaded in Next5.
// They arrive one by one and may be sent twice, so the id comes from the photo itself: the same photo is saved once.

import { createHash } from 'node:crypto';
import { Prisma, type Workspace } from '@prisma/client';
import { prisma } from '../../lib/db';
import { HttpError } from '../http';
import { materialKey } from '../storage/keys';
import { normalizeUpload } from '../storage/images';
import { putObject } from '../storage/objectStore';
import { storeThumbQuietly } from '../storage/thumbs';
import { MAX_ROOMS_PER_LISTING, brandOnly, getListing } from './listings';

const PENDING = 'pending';

const photoId = (listingId: string, bytes: Buffer): string =>
  `chat${createHash('sha256').update(listingId).update(bytes).digest('hex').slice(0, 28)}`;

/** Takes the photo's place on the home. A photo removed before and added again gets its place back. */
const claimRow = async (ws: Workspace, listingId: string, id: string, createdAt: Date): Promise<void> => {
  try {
    await prisma.postMaterial.create({ data: { id, workspaceId: ws.id, listingId, r2Key: PENDING, kind: 'listing', createdAt } });
  } catch (err) {
    if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002') throw err;
    await prisma.postMaterial.updateMany({ where: { id, listingId }, data: { archivedAt: null } });
  }
};

/** Saves one photo on a home. `createdAt` keeps the order the user picked them in. */
export const saveChatPhoto = async (ws: Workspace, listingId: string, bytes: Buffer, createdAt: Date): Promise<void> => {
  brandOnly(ws);
  const listing = await getListing(ws.id, listingId);
  const id = photoId(listing.id, bytes);
  const known = listing.materials.find((m) => m.id === id);
  if (known && known.r2Key !== PENDING) return;
  if (!known && listing.materials.length >= MAX_ROOMS_PER_LISTING) {
    throw new HttpError(400, 'too_many_rooms', `A home can hold up to ${MAX_ROOMS_PER_LISTING} photos.`);
  }
  // Read it before it takes a place, so a file that is not a photo leaves nothing behind.
  const image = await normalizeUpload(new File([new Uint8Array(bytes)], 'photo'), 'photo');
  await claimRow(ws, listing.id, id, createdAt);
  const key = materialKey(ws.id, id);
  await Promise.all([putObject(key, image), storeThumbQuietly(key, image)]);
  await prisma.postMaterial.update({ where: { id }, data: { r2Key: key } });
};
