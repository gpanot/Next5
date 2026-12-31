import { describe, expect, it } from 'vitest';
import { maxProPhotos } from '../../../src/lib/proVideo';
import { readBatches, seenNote } from '../../../src/server/proVideo/batches';
import { EMPTY_DRAFT, adoptSaved, parseDraft } from '../../../src/components/app/create/proVideos/proDraft';
import type { SavedProSets } from '../../../src/types/business/proVideos';
import { averageTimes, parseProInput } from '../../../src/server/proVideo/jobs';
import { readMuseTask } from '../../../src/server/proVideo/museVideo';

const ids = Array.from({ length: 12 }, (_, i) => `p${i + 1}`);
const input = { photoIds: ['p1', 'p2', 'p3'], duration: 10, aspect: '9:16', prompt: ' Tour ' };

describe('photo limits', () => {
  it('keeps 2 s per photo and the 9 photo limit of the model', () => {
    expect(maxProPhotos(10)).toBe(5);
    expect(maxProPhotos(20)).toBe(9);
  });
});

describe('readBatches', () => {
  it('maps photo numbers to ids, drops unknown and repeated ones, and caps the set', () => {
    const [batch] = readBatches({ sets_10s: [{ title: 'Tour', reason: 'All rooms', photos: [3, 3, 99, 0, 1, 2, 4, 5, 6] }] }, ids, 10);
    expect(batch).toEqual({ title: 'Tour', reason: 'All rooms', photoIds: ['p3', 'p1', 'p2', 'p4', 'p5'] });
  });

  it('drops sets that are too small and survives junk', () => {
    expect(readBatches({ sets_20s: [{ photos: [1] }, null, 'x'] }, ids, 20)).toEqual([]);
    expect(readBatches(null, ids, 20)).toEqual([]);
  });

  it('returns at most 3 sets', () => {
    expect(readBatches({ sets_20s: Array(5).fill({ photos: [1, 2] }) }, ids, 20)).toHaveLength(3);
  });
});

describe('seenNote', () => {
  it('names the sets she has by photo number and ignores unknown ids', () => {
    expect(seenNote([['p3', 'p1', 'gone'], ['gone']], ids)).toContain('new ones: [3, 1].');
  });

  it.each([[undefined], ['x'], [[]], [[null, 4]]])('is empty without sets: %j', (seen) => {
    expect(seenNote(seen, ids)).toBe('');
  });
});

describe('parseDraft', () => {
  const batch = (n: number) => ({ title: 'Tour', reason: '', photoIds: ids.slice(0, n) });
  const draft = { aspect: '16:9', duration: 20, choices: { 10: { batches: [batch(4)], picked: 0, checked: true }, 20: { batches: [batch(8), batch(0)], picked: 1, checked: false } }, at: '2026-12-30T10:00:00.000Z' };

  it('gives back what was stored, per length', () => {
    expect(parseDraft(JSON.stringify(draft))).toEqual(draft);
  });

  it.each([[5, 10], [8, 20]] as const)('puts the sets of an old draft with %i photos under %i seconds', (photos, length) => {
    const { choices } = parseDraft(JSON.stringify({ aspect: '9:16', duration: 20, batches: [batch(photos)], picked: 0, checked: true }));
    expect(choices[length].batches).toEqual([batch(photos)]);
    expect(choices[length === 10 ? 20 : 10].batches).toEqual([]);
  });

  it.each([[null], ['{'], ['null'], ['{"batches":[null,1],"picked":4,"duration":15}'], ['{"choices":{"10":3}}']])('falls back on junk: %s', (stored) => {
    expect(parseDraft(stored)).toEqual(EMPTY_DRAFT);
  });
});

describe('adoptSaved', () => {
  const set = (title: string) => ({ batches: [{ title, reason: '', photoIds: ['p1', 'p2'] }], checked: true });
  const saved = { aspect: '16:9', duration: 20, sets: { 10: set('Short'), 20: set('Long') }, at: '2026-12-30T10:00:00.000Z' } as const satisfies SavedProSets;
  const mine = (at: string | null) => ({ ...EMPTY_DRAFT, choices: { ...EMPTY_DRAFT.choices, 10: { ...set('Mine'), picked: 0 } }, at });

  it('takes the sets suggested in chat, with their format and length', () => {
    expect(adoptSaved(EMPTY_DRAFT, saved)).toMatchObject({ aspect: '16:9', duration: 20, choices: { 20: { ...set('Long'), picked: 0 } }, at: saved.at });
    expect(adoptSaved(mine('2026-12-30T09:00:00.000Z'), saved)?.choices[10].batches[0]?.title).toBe('Short');
  });

  it('keeps hers when nothing newer is saved', () => {
    expect(adoptSaved(mine(null), null)).toBeNull();
    expect(adoptSaved(mine(saved.at), saved)).toBeNull();
  });

  it('shows the photos of the last video only when she has no sets', () => {
    expect(adoptSaved(EMPTY_DRAFT, { ...saved, fromVideo: true })).not.toBeNull();
    expect(adoptSaved(mine(null), { ...saved, fromVideo: true })).toBeNull();
  });
});

describe('parseProInput', () => {
  it('accepts a good request and trims the prompt', () => {
    expect(parseProInput(input, ids)).toEqual({ ...input, prompt: 'Tour' });
  });

  it.each([
    ['duration', { duration: 15 }],
    ['aspect', { aspect: '1:1' }],
    ['prompt', { prompt: ' ' }],
    ['another home', { photoIds: ['p1', 'other'] }],
    ['too few', { photoIds: ['p1', 'p1'] }],
    ['too many', { photoIds: ids.slice(0, 6) }],
  ])('refuses a bad request: %s', (_name, change) => {
    expect(() => parseProInput({ ...input, ...change }, ids)).toThrow();
  });
});

describe('readMuseTask', () => {
  it('reads each state', () => {
    expect(readMuseTask({ status: 'processing' }, 10)).toEqual({ state: 'generating' });
    expect(readMuseTask({ status: 'completed', output: { video_urls: ['https://v'] }, usage: { credits: 200 } }, 20)).toEqual({ state: 'done', videoUrl: 'https://v', costMicros: 200_000 });
    expect(readMuseTask({ status: 'completed', output: { video_urls: ['https://v'] } }, 10)).toMatchObject({ costMicros: 100_000 });
    expect(readMuseTask({ status: 'failed', error: 'no' }, 10).state).toBe('failed');
  });
});

describe('averageTimes', () => {
  it('averages measured videos per length, without the ones noticed late', () => {
    const row = (duration: number, genMs?: number) => ({ props: { duration, genMs } });
    expect(averageTimes([row(10, 100), row(10, 200), row(10), row(10, 26 * 60_000), row(20)])).toEqual({ 10: 150, 20: null });
  });
});
