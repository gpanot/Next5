import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ListingDto } from '../../../src/types/business/listings';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));
vi.mock('../../../src/lib/apiClient', () => ({ apiFetch, ApiError: class ApiError extends Error {} }));

import { importLink, removeLink, resumeLink } from '../../../src/components/app/videoBox/boxActions';
import { patchDraft, readBox, restoreBox } from '../../../src/components/app/videoBox/boxStore';

const URL = 'https://www.zillow.com/homedetails/3136-Prairie-Ave-Miami-Beach-FL-33140/43896070_zpid/';
const home = (importStatus: string) => ({ id: 'home', importStatus, rooms: [] }) as unknown as ListingDto;

let ws = '';
let count = 0;
beforeEach(() => {
  ws = `ws-${(count += 1)}`;
  apiFetch.mockReset();
  apiFetch.mockResolvedValue({ listing: home('fetching') });
});

describe('I represent this property', () => {
  it('sends nothing to Zillow before it is checked, whoever asks', async () => {
    patchDraft(ws, { url: URL });
    restoreBox(ws, []);
    resumeLink(ws);
    await importLink(ws, URL);
    expect(apiFetch).not.toHaveBeenCalled();
    patchDraft(ws, { attested: true });
    await importLink(ws, URL);
    expect(apiFetch).toHaveBeenCalledWith(expect.stringContaining('/import'), expect.anything());
  });

  it('is asked again for the next home', () => {
    patchDraft(ws, { url: URL, linkId: 'home', attested: true });
    restoreBox(ws, [home('ready')]);
    removeLink(ws);
    expect(readBox(ws).draft.attested).toBe(false);
  });
});

describe('resumeLink', () => {
  it('gets the home again when the page lost it while the link was being sent', async () => {
    patchDraft(ws, { url: URL, attested: true });
    restoreBox(ws, [home('fetching')]);
    resumeLink(ws);
    expect(readBox(ws).linking).toBe(true);
    await vi.waitFor(() => expect(readBox(ws).link?.id).toBe('home'));
    expect(readBox(ws).draft.linkId).toBe('home');
  });

  it('keeps following a home it still knows, without asking for it again', () => {
    patchDraft(ws, { url: URL, linkId: 'home' });
    restoreBox(ws, [home('fetching')]);
    resumeLink(ws);
    expect(readBox(ws).link?.importStatus).toBe('fetching');
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('does not bring back a home she removed', () => {
    patchDraft(ws, { url: URL, linkId: 'home' });
    restoreBox(ws, []);
    resumeLink(ws);
    expect(readBox(ws).draft.url).toBe('');
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it('waits for "Try again" after a failed import', () => {
    patchDraft(ws, { url: URL, linkId: 'home' });
    restoreBox(ws, [home('failed')]);
    resumeLink(ws);
    expect(readBox(ws).linkError).toBeTruthy();
    expect(apiFetch).not.toHaveBeenCalled();
  });
});
