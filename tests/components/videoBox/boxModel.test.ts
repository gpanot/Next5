import { describe, expect, it } from 'vitest';
import { EMPTY_DRAFT, arrange, missingLine, moveTo, needsPick, parseBoxDraft, photosForVideo } from '../../../src/components/app/videoBox/boxModel';

describe('parseBoxDraft', () => {
  it('reads back what was stored', () => {
    const draft = { url: 'https://z', represents: true, linkId: 'a', ownId: null, address: '12 Oak', order: ['1', '2'], sorted: true };
    expect(parseBoxDraft(JSON.stringify(draft))).toEqual(draft);
  });

  it('starts empty on anything odd', () => {
    for (const stored of [null, '', '{oops', 'null', '3']) expect(parseBoxDraft(stored)).toEqual(EMPTY_DRAFT);
    expect(parseBoxDraft('{"order":[1,"a"],"linkId":5}')).toEqual({ ...EMPTY_DRAFT, order: ['a'] });
  });

  it('starts checked, and only an answer of hers unchecks it', () => {
    expect(EMPTY_DRAFT.represents).toBe(true);
    expect(parseBoxDraft('{"url":"https://z","attested":false}').represents).toBe(true);
    expect(parseBoxDraft('{"url":"https://z","represents":false}').represents).toBe(false);
  });
});

describe('arrange', () => {
  it('puts her photos before the Zillow ones', () => {
    expect(arrange([], ['m1', 'm2'], ['z1', 'z2'])).toEqual(['m1', 'm2', 'z1', 'z2']);
    expect(arrange(['z1', 'z2'], ['m1'], ['z1', 'z2'])).toEqual(['m1', 'z1', 'z2']);
  });

  it('keeps the order she made, adds new photos after her last one and forgets removed ones', () => {
    expect(arrange(['z1', 'm1', 'gone', 'z2'], ['m1', 'm2'], ['z1', 'z2', 'z3'])).toEqual(['z1', 'm1', 'm2', 'z2', 'z3']);
  });
});

describe('moveTo', () => {
  it('moves a photo either way', () => {
    expect(moveTo(['a', 'b', 'c'], 'a', 'c')).toEqual(['b', 'c', 'a']);
    expect(moveTo(['a', 'b', 'c'], 'c', 'a')).toEqual(['c', 'a', 'b']);
  });

  it('leaves the order alone for a photo that is not there', () => {
    expect(moveTo(['a', 'b'], 'x', 'a')).toEqual(['a', 'b']);
  });
});

describe('photosForVideo', () => {
  it('uses hers first, then the pick, then the rest', () => {
    expect(photosForVideo(['m1', 'z1', 'z2', 'z3', 'z4'], ['m1'], ['z3', 'z1'], 4)).toEqual(['m1', 'z3', 'z1', 'z2']);
  });

  it('lets the pick choose among hers when she has too many, and never sends an unknown photo', () => {
    expect(photosForVideo(['m1', 'm2', 'm3', 'z1'], ['m1', 'm2', 'm3'], ['gone', 'm3', 'z1'], 2)).toEqual(['m3', 'm1']);
  });

  it('asks for a pick only when there are too many and she did not sort', () => {
    expect([needsPick(6, 5, false), needsPick(6, 5, true), needsPick(5, 5, false)]).toEqual([true, false, false]);
  });
});

it('says how many photos are missing', () => {
  expect(missingLine(0)).toBeNull();
  expect(missingLine(1)).toBe('Add 1 more photo. A video needs at least 2.');
  expect(missingLine(2)).toBeNull();
});
