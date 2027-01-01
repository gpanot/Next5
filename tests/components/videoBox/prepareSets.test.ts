import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListingDto } from '../../../src/types/business/listings';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('../../../src/lib/apiClient', () => ({ apiFetch, ApiError: class ApiError extends Error {} }));

import { prepareSets } from '../../../src/components/app/create/proVideos/useProDraft';
import { startVideo } from '../../../src/components/app/videoBox/boxActions';
import { writeBox } from '../../../src/components/app/videoBox/boxStore';

type Call = [string, { method?: string; json?: { photoIds?: string[] } } | undefined];
const PICK = ['r7', 'r1', 'r4', 'r2', 'r9'];
const both = { batches: [{ title: 'Tour', reason: '', photoIds: PICK }], checked: true };
const sets = { 10: both, 20: both };

let count = 0;
let home: ListingDto;
let saved: unknown;
const suggestions = () => (apiFetch.mock.calls as Call[]).filter(([url, options]) => url.endsWith('/suggest') && options?.method === 'POST').length;
const sent = () => (apiFetch.mock.calls as Call[]).find(([url, options]) => url.endsWith('/pro-videos') && options?.method === 'POST')?.[1]?.json?.photoIds;
const room = (i: number, fromZillow = true) => ({ id: `r${i}`, fromZillow });
const video = { duration: 10, aspect: '9:16', prompt: 'p' } as const;

beforeEach(() => {
  home = { id: `home-${(count += 1)}`, source: 'zillow', importStatus: 'ready', rooms: Array.from({ length: 12 }, (_, i) => room(i)) } as unknown as ListingDto;
  saved = null;
  apiFetch.mockReset();
  apiFetch.mockImplementation(async (url: string, options?: { method?: string }) => {
    if (!url.endsWith('/suggest')) return {};
    if (options?.method !== 'POST') return { saved };
    saved = { aspect: '9:16', duration: null, sets, at: '2027-01-01T00:00:00.000Z' };
    return { sets, at: '2027-01-01T00:00:00.000Z' };
  });
});

describe('prepareSets', () => {
  it('asks the AI once per home, however often it is called', async () => {
    await Promise.all([prepareSets(home), prepareSets(home)]);
    await prepareSets({ ...home });
    expect(suggestions()).toBe(1);
  });

  it('keeps the sets a home already has', async () => {
    saved = { aspect: '9:16', duration: null, sets, at: '2027-01-01T00:00:00.000Z' };
    await prepareSets(home);
    expect(suggestions()).toBe(0);
  });

  it('waits for the photos, and leaves uploaded homes alone', async () => {
    await prepareSets({ ...home, importStatus: 'fetching' });
    await prepareSets({ ...home, source: 'upload' });
    await prepareSets({ ...home, rooms: [] });
    expect(apiFetch).not.toHaveBeenCalled();
  });
});

describe('startVideo', () => {
  it('uses the photos picked early instead of asking again', async () => {
    void prepareSets(home);
    writeBox(home.id, { link: home });
    await startVideo(home.id, video);
    expect(suggestions()).toBe(1);
    expect(sent()).toEqual(PICK);
  });

  it('asks again when she added photos the early pick may not have seen', async () => {
    await prepareSets(home);
    writeBox(home.id, { link: { ...home, rooms: [...home.rooms, room(99, false)] } as unknown as ListingDto });
    await startVideo(home.id, video);
    expect(suggestions()).toBe(2);
    expect(sent()?.[0]).toBe('r99');
  });

  it('asks when the early pick failed', async () => {
    saved = { aspect: '9:16', duration: null, sets: { 10: { ...both, checked: false }, 20: both }, at: '2027-01-01T00:00:00.000Z' };
    writeBox(home.id, { link: home });
    await startVideo(home.id, video);
    expect(suggestions()).toBe(1);
  });
});
