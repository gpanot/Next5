import { describe, expect, it } from 'vitest';
import { lastToFinishLabel } from '../../src/components/app/autopilot/MakingTimer';

const NOW = Date.parse('2026-12-28T10:00:00Z');
const video = (agoS: number, expectedMs: number | null) => ({ createdAt: new Date(NOW - agoS * 1000).toISOString(), expectedMs });

describe('lastToFinishLabel', () => {
  it.each([
    ['uses the measured time', [video(30, 120_000)], '1:30 left'],
    ['falls back to 5 minutes', [video(60, null)], '4:00 left'],
    ['follows the video that finishes last', [video(100, 120_000), video(10, 200_000)], '3:10 left'],
    ['shows a percentage when late', [video(150, 120_000)], '83%'],
    ['is empty without videos', [], ''],
  ])('%s', (_name, videos, label) => {
    expect(lastToFinishLabel(videos, NOW)).toBe(label);
  });
});
