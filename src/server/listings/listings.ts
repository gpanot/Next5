// server-only — never import from a 'use client' file.
// Listings: a property she represents, and the photos of it we may place her into.
// The rule this file exists to enforce: we never invent a room.
// Plan: docs/business-studios/12-listing-mode-plan.md.

import type { Listing, PostMaterial, Workspace } from '@prisma/client';
import type { CandidateDto, ListingDto, ListingImportStatus } from '../../types/business/listings';
import { occasionForStatus } from '../../lib/listingOccasions';
import { LISTING_STATUSES, factsLine, isLowRes, isWeakTag, statusLabel, tagLabel } from '../../lib/listingPhotos';
import { prisma } from '../../lib/db';
import { HttpError } from '../http';
import { materialKey } from '../storage/keys';
import { imageDataUrl } from '../ai/imageInput';
import { putObject } from '../storage/objectStore';
import { storeThumbQuietly, thumbUrl } from '../storage/thumbs';
import { mapLimit } from './mapLimit';
import { MAX_TAGGED, tagPhotos } from './photoTags';

/** Looks she can get from one room photo. More than this and the poses start repeating. */
export const MIN_VARIATIONS = 1;
export const MAX_VARIATIONS = 3;
export const DEFAULT_VARIATIONS = 2;
/** A Zillow gallery is usually 20–60 photos; she removes the ones she doesn't want. */
export const MAX_ROOMS_PER_LISTING = 60;

export type ListingWithMaterials = Listing & { materials: PostMaterial[] };

export const brandOnly = (ws: Workspace): void => {
  if (ws.product !== 'brand') throw new HttpError(400, 'wrong_product', 'Listings are part of Brand Studio.');
};

export const clampVariations = (value: unknown): number => {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return DEFAULT_VARIATIONS;
  return Math.min(MAX_VARIATIONS, Math.max(MIN_VARIATIONS, n));
};

export const listListings = async (workspaceId: string): Promise<ListingWithMaterials[]> =>
  prisma.listing.findMany({
    // Includes Zillow imports still loading or failed, so she sees their progress and can retry.
    where: { workspaceId, archivedAt: null },
    include: { materials: { where: { archivedAt: null }, orderBy: { createdAt: 'asc' } } },
    orderBy: { createdAt: 'desc' },
    take: 40,
  });

/** A property whose photos are ready to use or change. A Zillow import still loading is not. */
export const getListing = async (workspaceId: string, listingId: string): Promise<ListingWithMaterials> => {
  const listing = await prisma.listing.findFirst({
    where: { id: listingId, workspaceId, archivedAt: null, importStatus: 'ready' },
    include: { materials: { where: { archivedAt: null }, orderBy: { createdAt: 'asc' } } },
  });
  if (!listing) throw new HttpError(404, 'listing_not_found', 'That property is no longer in your list.');
  return listing;
};

/**
 * Creating a listing requires her to confirm she represents the property —
 * the same attestation shape Shop uses for a store.
 */
export const createListing = async (
  ws: Workspace,
  input: { id?: string; label: string; attest: boolean; visibleAiTag: boolean },
): Promise<Listing> => {
  brandOnly(ws);
  const label = input.label.trim().slice(0, 120);
  if (!label) throw new HttpError(400, 'invalid_label', 'Give the property a name, like the street address.');
  if (!input.attest) throw new HttpError(400, 'attest_required', 'Confirm you represent this property.');
  return prisma.listing.create({ data: { id: input.id, workspaceId: ws.id, label, visibleAiTag: input.visibleAiTag, attestedAt: new Date() } });
};

/** Home facts she types for an uploaded property (Zillow ones come from the import). */
export type ListingDetailsInput = { status: string | null; city: string; state: string; priceUsd: number | null; beds: number | null; baths: number | null; sqft: number | null };

const detailsData = (current: Listing, d: ListingDetailsInput) => {
  const city = d.city.trim().slice(0, 80);
  const state = d.state.trim().toUpperCase().slice(0, 2);
  const old = (current.address ?? {}) as Record<string, unknown>;
  return {
    address: { ...old, city, state, full: [city, state].filter(Boolean).join(', ') },
    status: d.status && (LISTING_STATUSES as readonly string[]).includes(d.status) ? d.status : current.status,
    priceCents: d.priceUsd && d.priceUsd > 0 ? Math.round(d.priceUsd * 100) : null,
    beds: d.beds, baths: d.baths, sqft: d.sqft,
  };
};

export const updateListing = async (
  workspaceId: string,
  listingId: string,
  input: { label?: string; visibleAiTag?: boolean; details?: ListingDetailsInput },
): Promise<Listing> => {
  const current = await getListing(workspaceId, listingId);
  const label = input.label?.trim().slice(0, 120);
  return prisma.listing.update({
    where: { id: listingId },
    data: {
      ...(label ? { label } : {}),
      ...(input.visibleAiTag === undefined ? {} : { visibleAiTag: input.visibleAiTag }),
      ...(input.details ? detailsData(current, input.details) : {}),
    },
  });
};

/** Any state, so a failed Zillow import can be removed too. */
export const archiveListing = async (workspaceId: string, listingId: string): Promise<void> => {
  const { count } = await prisma.listing.updateMany({ where: { id: listingId, workspaceId, archivedAt: null }, data: { archivedAt: new Date() } });
  if (count === 0) throw new HttpError(404, 'listing_not_found', 'That property is no longer in your list.');
};

/** Adds one room photo. The row is created first so the key comes from a server id. */
export const addRoom = async (
  ws: Workspace,
  listingId: string,
  image: Buffer,
  label: string | null,
  createdAt = new Date(),
): Promise<PostMaterial> => {
  const listing = await getListing(ws.id, listingId);
  const count = await prisma.postMaterial.count({ where: { listingId: listing.id, archivedAt: null } });
  if (count >= MAX_ROOMS_PER_LISTING) {
    throw new HttpError(400, 'too_many_rooms', `A property can hold up to ${MAX_ROOMS_PER_LISTING} photos.`);
  }
  const material = await prisma.postMaterial.create({
    data: { workspaceId: ws.id, listingId: listing.id, r2Key: 'pending', kind: 'listing', label: label?.slice(0, 120) || null, createdAt },
  });
  const key = materialKey(ws.id, material.id);
  await Promise.all([putObject(key, image), storeThumbQuietly(key, image)]);
  return prisma.postMaterial.update({ where: { id: material.id }, data: { r2Key: key } });
};

/** Adds several photos, a few at a time, and answers their ids. A millisecond apart per photo keeps her order on the property. */
export const addRooms = async (ws: Workspace, listingId: string, photos: readonly { load: () => Promise<Buffer>; label: string | null }[]): Promise<string[]> => {
  const listing = await getListing(ws.id, listingId);
  const space = MAX_ROOMS_PER_LISTING - listing.materials.length;
  if (photos.length > space) {
    throw new HttpError(400, 'too_many_rooms', `A property can hold up to ${MAX_ROOMS_PER_LISTING} photos. You can add ${Math.max(0, space)} more.`);
  }
  const base = Date.now();
  const added = await mapLimit(photos.map((photo, i) => ({ photo, i })), 4, async ({ photo, i }) => addRoom(ws, listingId, await photo.load(), photo.label, new Date(base + i)));
  return added.map((m) => m.id);
};

/** "Replace with your original": same slot and key, her file instead of the Zillow copy. */
export const replaceRoom = async (workspaceId: string, listingId: string, materialId: string, image: Buffer, size: { width: number | null; height: number | null }): Promise<void> => {
  const listing = await getListing(workspaceId, listingId);
  const material = listing.materials.find((m) => m.id === materialId && m.r2Key !== 'pending');
  if (!material) throw new HttpError(404, 'room_not_found', 'That photo is no longer on this property.');
  await Promise.all([putObject(material.r2Key, image), storeThumbQuietly(material.r2Key, image)]);
  await prisma.postMaterial.update({ where: { id: material.id }, data: { sourceUrl: null, width: size.width, height: size.height } });
};

/** Room photos ready to be used — anything still uploading is not. */
export const roomsFor = (listing: ListingWithMaterials): PostMaterial[] =>
  listing.materials.filter((m) => m.r2Key !== 'pending');

/**
 * The small picture of a room photo. Thumb links are cached for a year, and a replaced photo keeps its key,
 * so her own file gets another link than the Zillow copy it took the place of.
 */
const roomThumbUrl = (m: PostMaterial): string => `${thumbUrl(m.r2Key)}${m.sourceUrl ? '?v=zillow' : ''}`;

type CandidateJson = { id: string; url: string; thumbUrl: string; tag: string | null };

const candidateDtos = (listing: Listing, materials: PostMaterial[]): CandidateDto[] => {
  const candidates = Array.isArray(listing.candidates) ? (listing.candidates as unknown as CandidateJson[]) : [];
  const imported = new Set(materials.map((m) => m.sourceUrl).filter(Boolean));
  return candidates.map((c) => ({
    id: c.id, thumbUrl: c.thumbUrl, tag: c.tag, tagLabel: tagLabel(c.tag), weak: isWeakTag(c.tag), imported: imported.has(c.url),
  }));
};

export const toListingDto = async (listing: Listing & { materials?: PostMaterial[] }): Promise<ListingDto> => {
  const materials = listing.materials ? roomsFor({ ...listing, materials: listing.materials }) : [];
  return {
    id: listing.id,
    label: listing.label,
    visibleAiTag: listing.visibleAiTag,
    createdAt: listing.createdAt.toISOString(),
    source: listing.source === 'zillow' ? ('zillow' as const) : ('upload' as const),
    sourceUrl: listing.sourceUrl,
    importStatus: listing.importStatus as ListingImportStatus,
    importError: listing.importError,
    syncing: listing.importStatus === 'ready' && listing.runId !== null,
    address: (listing.address as { full?: string } | null)?.full ?? null,
    city: (listing.address as { city?: string } | null)?.city ?? null,
    state: (listing.address as { state?: string } | null)?.state ?? null,
    beds: listing.beds, baths: listing.baths, sqft: listing.sqft,
    facts: listing.source === 'zillow' ? factsLine(listing) : null,
    status: listing.status,
    statusLabel: statusLabel(listing.status),
    priceUsd: listing.priceCents ? Math.round(Number(listing.priceCents) / 100) : null,
    openHouses: Array.isArray(listing.openHouses) ? (listing.openHouses as { start: string; end: string | null }[]) : [],
    occasion: listing.source === 'zillow' ? occasionForStatus(listing.status) : null,
    candidates: candidateDtos(listing, materials),
    rooms: materials.map((m) => ({
      id: m.id,
      label: m.label,
      url: roomThumbUrl(m),
      used: m.usedAt !== null,
      fromZillow: m.sourceUrl !== null,
      lowRes: isLowRes(m.width),
      weak: isWeakTag(m.tag),
    })),
  };
};

/**
 * Tags her uploaded photos by room so each gets a pose that fits it. Zillow imports are tagged on import;
 * uploads were not. Best effort: an untagged photo still works, with poses that fit any space.
 */
export const tagUntaggedRooms = async (workspaceId: string, listingId: string): Promise<void> => {
  const rooms = await prisma.postMaterial.findMany({
    where: { workspaceId, listingId, archivedAt: null, tag: null, r2Key: { not: 'pending' } },
    orderBy: { createdAt: 'asc' },
    take: MAX_TAGGED,
    select: { id: true, r2Key: true },
  });
  if (rooms.length === 0) return;
  // Data URLs, not signed links: the tagger must be able to read the photo from anywhere.
  const images = await Promise.all(rooms.map((r) => imageDataUrl(r.r2Key)));
  const readable = rooms.filter((_, i) => images[i]);
  const tags = await tagPhotos(images.filter((u): u is string => Boolean(u)));
  await Promise.all(
    readable.map((room, i) => (tags[i] ? prisma.postMaterial.update({ where: { id: room.id }, data: { tag: tags[i] } }) : null)),
  );
};
