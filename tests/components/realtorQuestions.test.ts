import { describe, expect, it } from 'vitest';
import { REALTOR_QUESTIONS, openQuestions, parseHandled } from '../../src/components/app/onboarding/realtorQuestions';
import { REALTOR_QUESTION_IDS } from '../../src/types/business/me';

describe('realtor questions', () => {
  it('asks every question the server can save', () => {
    expect(REALTOR_QUESTIONS.map((q) => q.id)).toEqual([...REALTOR_QUESTION_IDS]);
  });

  it('leaves out what was answered, and what was answered on this device in this workspace only', () => {
    const ids = openQuestions('w1', ['role'], ['w1:listingCount', 'w2:contentStruggles']).map((q) => q.id);
    expect(ids).not.toContain('role');
    expect(ids).not.toContain('listingCount');
    expect(ids).toContain('contentStruggles');
  });

  it('reads odd storage as empty', () => {
    for (const stored of [null, undefined, '', '{oops', '3']) expect(parseHandled(stored)).toEqual([]);
    expect(parseHandled('["w1:role",4]')).toEqual(['w1:role']);
  });
});
