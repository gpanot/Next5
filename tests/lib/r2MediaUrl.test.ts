import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'acct');
  vi.stubEnv('R2_ACCESS_KEY_ID', 'id');
  vi.stubEnv('R2_SECRET_ACCESS_KEY', 'secret');
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const urlAt = async (time: string) => {
  vi.setSystemTime(new Date(time));
  const { getCachedMediaUrl } = await import('../../src/lib/r2');
  return new URL((await getCachedMediaUrl('listing-videos/1/video.mp4'))!);
};

describe('getCachedMediaUrl', () => {
  it('keeps the same URL inside a 12-hour window and changes it after', async () => {
    const first = await urlAt('2026-12-28T00:00:05Z');
    expect((await urlAt('2026-12-28T11:59:00Z')).href).toBe(first.href);
    expect((await urlAt('2026-12-28T12:00:05Z')).href).not.toBe(first.href);
  });

  it('is valid for at least 12 more hours and asks the browser to keep the file', async () => {
    const { searchParams } = await urlAt('2026-12-28T11:59:00Z');
    expect(searchParams.get('X-Amz-Date')).toBe('20261228T000000Z');
    expect(searchParams.get('X-Amz-Expires')).toBe('86400');
    expect(searchParams.get('response-cache-control')).toContain('immutable');
  });
});
