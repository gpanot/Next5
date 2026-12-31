// server-only — never import from a 'use client' file.
// The home box takes a Zillow link and her own photos together. The photos wait on a property of their own
// until Zillow has answered, then move here, so one home stays one property.

import type { Workspace } from '@prisma/client';
import { prisma } from '../../lib/db';
import { HttpError } from '../http';
import { MAX_ROOMS_PER_LISTING, brandOnly, getListing, roomsFor } from './listings';

/**
 * Moves every photo of `fromId` to `toId`, then takes the empty property off the list.
 * On a full property the last Zillow photos make room: she can add those back from Zillow, but not her own.
 */
export const mergeListings = async (ws: Workspace, toId: string, fromId: string): Promise<void> => {
  brandOnly(ws);
  if (toId === fromId) throw new HttpError(400, 'same_listing', 'These photos are already on this property.');
  const [to, from] = await Promise.all([getListing(ws.id, toId), getListing(ws.id, fromId)]);
  if (from.source !== 'upload') throw new HttpError(400, 'not_uploaded', 'Only your own photos can move to another property.');
  // A property with work made from it stays whole.
  const used = (await prisma.listingVideo.count({ where: { listingId: from.id } })) + (await prisma.batch.count({ where: { listingId: from.id } }));
  if (used > 0) throw new HttpError(409, 'listing_in_use', 'That property already has videos or photos made from it.');

  const moving = roomsFor(from).map((m) => m.id);
  const over = to.materials.length + moving.length - MAX_ROOMS_PER_LISTING;
  const spare = over > 0 ? to.materials.filter((m) => m.sourceUrl !== null).slice(-over).map((m) => m.id) : [];
  if (spare.length < over) throw new HttpError(400, 'too_many_rooms', `A property can hold up to ${MAX_ROOMS_PER_LISTING} photos. Remove some first.`);

  const now = new Date();
  await prisma.$transaction([
    prisma.postMaterial.updateMany({ where: { id: { in: spare } }, data: { archivedAt: now } }),
    prisma.postMaterial.updateMany({ where: { id: { in: moving } }, data: { listingId: to.id } }),
    prisma.listing.update({ where: { id: from.id }, data: { archivedAt: now } }),
  ]);
};
