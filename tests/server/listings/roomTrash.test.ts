import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Workspace } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { MAX_ROOMS_PER_LISTING, addRoom, createListing, getListing } from '../../../src/server/listings/listings';
import { ROOM_RESTORE_DAYS, purgeRemovedRooms, removeRoom, restoreRoom } from '../../../src/server/listings/roomTrash';
import { deleteObject, getObject } from '../../../src/server/storage/objectStore';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

let dir = '';
beforeAll(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'next5-room-trash-'));
  process.env.NEXT5_STORAGE = 'local';
  process.env.NEXT5_STORAGE_DIR = dir;
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
  await prisma.$disconnect();
});
beforeEach(resetBusinessTables);

const DAY_MS = 24 * 60 * 60 * 1000;
const later = (days: number) => new Date(Date.now() + days * DAY_MS);
const png = Buffer.from('89504e470d0a1a0a', 'hex');

const home = async (ws: Workspace, count = 3) => {
  const listing = await createListing(ws, { label: '2720 Ashford Dr', attest: true, visibleAiTag: false });
  const rooms = [];
  for (let i = 0; i < count; i += 1) rooms.push(await addRoom(ws, listing.id, png, `room-${i}`));
  return { listing, rooms };
};
const ids = async (ws: Workspace, listingId: string) => (await getListing(ws.id, listingId)).materials.map((m) => m.id);

describe('removed property photos', () => {
  it('come back in their old place, file included', async () => {
    const ws = await createTestWorkspace('brand');
    const { listing, rooms } = await home(ws);
    const middle = rooms[1]!;
    await removeRoom(ws.id, listing.id, middle.id);
    expect(await ids(ws, listing.id)).toEqual([rooms[0]!.id, rooms[2]!.id]);
    expect(await getObject(middle.r2Key)).toEqual(png);

    await restoreRoom(ws.id, listing.id, middle.id);
    await restoreRoom(ws.id, listing.id, middle.id);
    expect(await ids(ws, listing.id)).toEqual(rooms.map((r) => r.id));
  });

  it('lose their file only after the restore window', async () => {
    const ws = await createTestWorkspace('brand');
    const { listing, rooms } = await home(ws, 2);
    await removeRoom(ws.id, listing.id, rooms[0]!.id);
    expect(await purgeRemovedRooms(later(ROOM_RESTORE_DAYS - 1))).toBe(0);
    expect(await getObject(rooms[0]!.r2Key)).toEqual(png);

    expect(await purgeRemovedRooms(later(ROOM_RESTORE_DAYS + 1))).toBe(1);
    expect(await purgeRemovedRooms(later(ROOM_RESTORE_DAYS + 1))).toBe(0);
    expect(await getObject(rooms[0]!.r2Key)).toBeNull();
    expect(await getObject(rooms[1]!.r2Key)).toEqual(png);
    await expect(restoreRoom(ws.id, listing.id, rooms[0]!.id)).rejects.toMatchObject({ code: 'room_not_restorable' });
  });

  it('cannot be restored after the window, or when the file is already gone', async () => {
    const ws = await createTestWorkspace('brand');
    const { listing, rooms } = await home(ws, 1);
    await removeRoom(ws.id, listing.id, rooms[0]!.id);
    await expect(restoreRoom(ws.id, listing.id, rooms[0]!.id, later(ROOM_RESTORE_DAYS + 1))).rejects.toMatchObject({ status: 404 });
    await deleteObject(rooms[0]!.r2Key);
    await expect(restoreRoom(ws.id, listing.id, rooms[0]!.id)).rejects.toMatchObject({ status: 404 });
  });

  it('stay out of reach of another workspace', async () => {
    const mine = await createTestWorkspace('brand');
    const theirs = await createTestWorkspace('brand');
    const { listing, rooms } = await home(theirs, 1);
    const own = await home(mine, 1);
    await expect(removeRoom(mine.id, listing.id, rooms[0]!.id)).rejects.toMatchObject({ status: 404 });
    await removeRoom(theirs.id, listing.id, rooms[0]!.id);
    await expect(restoreRoom(mine.id, listing.id, rooms[0]!.id)).rejects.toMatchObject({ status: 404 });
    await expect(restoreRoom(mine.id, own.listing.id, rooms[0]!.id)).rejects.toMatchObject({ status: 404 });
  });

  it('do not come back twice when she re-added the same Zillow photo', async () => {
    const ws = await createTestWorkspace('brand');
    const { listing, rooms } = await home(ws, 2);
    const sourceUrl = 'https://photos.example.com/1.jpg';
    await prisma.postMaterial.updateMany({ where: { listingId: listing.id }, data: { sourceUrl } });
    await removeRoom(ws.id, listing.id, rooms[0]!.id);
    await restoreRoom(ws.id, listing.id, rooms[0]!.id);
    expect(await ids(ws, listing.id)).toEqual([rooms[1]!.id]);
  });

  it('respect the photo limit', async () => {
    const ws = await createTestWorkspace('brand');
    const { listing, rooms } = await home(ws, 1);
    await removeRoom(ws.id, listing.id, rooms[0]!.id);
    await prisma.postMaterial.createMany({
      data: Array.from({ length: MAX_ROOMS_PER_LISTING }, (_, i) => ({ workspaceId: ws.id, listingId: listing.id, r2Key: `k-${i}`, kind: 'listing' })),
    });
    await expect(restoreRoom(ws.id, listing.id, rooms[0]!.id)).rejects.toMatchObject({ code: 'too_many_rooms' });
  });
});
