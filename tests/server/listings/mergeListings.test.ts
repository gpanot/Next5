import type { Workspace } from '@prisma/client';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { MAX_ROOMS_PER_LISTING, createListing, getListing, listListings } from '../../../src/server/listings/listings';
import { mergeListings } from '../../../src/server/listings/mergeListings';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

beforeEach(resetBusinessTables);
afterAll(() => prisma.$disconnect());

const home = async (ws: Workspace, name: string, photos: number, zillow = false) => {
  const listing = await createListing(ws, { label: name, attest: true, visibleAiTag: false });
  if (zillow) await prisma.listing.update({ where: { id: listing.id }, data: { source: 'zillow', zpid: name } });
  await prisma.postMaterial.createMany({
    data: Array.from({ length: photos }, (_, i) => ({
      id: `${name}-${i}`, workspaceId: ws.id, listingId: listing.id, r2Key: `${name}-${i}.jpg`,
      sourceUrl: zillow ? `https://z/${i}` : null, createdAt: new Date(1_000 + i),
    })),
  });
  return listing;
};
const ids = async (ws: Workspace, id: string) => (await getListing(ws.id, id)).materials.map((m) => m.id);

describe('mergeListings', () => {
  it('moves her photos onto the Zillow property and takes the empty one off the list', async () => {
    const ws = await createTestWorkspace('brand');
    const [to, from] = [await home(ws, 'zillow', 2, true), await home(ws, 'mine', 2)];
    await mergeListings(ws, to.id, from.id);
    expect((await ids(ws, to.id)).sort()).toEqual(['mine-0', 'mine-1', 'zillow-0', 'zillow-1']);
    expect((await listListings(ws.id)).map((l) => l.id)).toEqual([to.id]);
  });

  it('makes room on a full property with the last Zillow photos, never with hers', async () => {
    const ws = await createTestWorkspace('brand');
    const [to, from] = [await home(ws, 'zillow', MAX_ROOMS_PER_LISTING, true), await home(ws, 'mine', 2)];
    await mergeListings(ws, to.id, from.id);
    const now = await ids(ws, to.id);
    expect(now).toHaveLength(MAX_ROOMS_PER_LISTING);
    expect(now).toEqual(expect.arrayContaining(['mine-0', 'mine-1', 'zillow-57']));
    expect(now).not.toContain('zillow-58');
  });

  it('refuses a Zillow source, the same property, one with videos, and another workspace', async () => {
    const [ws, other] = [await createTestWorkspace('brand'), await createTestWorkspace('brand')];
    const [to, from] = [await home(ws, 'zillow', 2, true), await home(ws, 'mine', 2)];
    const theirs = await home(other, 'theirs', 2);
    await expect(mergeListings(ws, from.id, to.id)).rejects.toMatchObject({ code: 'not_uploaded' });
    await expect(mergeListings(ws, to.id, to.id)).rejects.toMatchObject({ code: 'same_listing' });
    await expect(mergeListings(ws, to.id, theirs.id)).rejects.toMatchObject({ status: 404 });
    await prisma.listingVideo.create({ data: { workspaceId: ws.id, listingId: from.id, preset: 'pro', status: 'preparing', durationS: 10, props: {} } });
    await expect(mergeListings(ws, to.id, from.id)).rejects.toMatchObject({ code: 'listing_in_use' });
  });
});
