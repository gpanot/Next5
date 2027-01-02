import { describe, expect, it } from 'vitest';
import { canSeeVideosTab } from '../../../src/server/videosTab';

describe('canSeeVideosTab', () => {
  it('shows the Videos tab to the owner account only', () => {
    expect(canSeeVideosTab('giompanot@gmail.com')).toBe(true);
    expect(canSeeVideosTab('GiomPanot@gmail.com')).toBe(true);
    expect(canSeeVideosTab('realtor@example.com')).toBe(false);
  });
});
