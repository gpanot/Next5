import { describe, expect, it } from 'vitest';
import { linkErrorOf } from '../../src/components/app/shell/requestSignInLink';
import { BUSINESS_EMAIL_ONLY, TEMPORARY_EMAIL, WORK_EMAIL_ONLY } from '../../src/lib/emailDomain';

describe('linkErrorOf', () => {
  it('blames the email only when the email is the problem', () => {
    expect(linkErrorOf(400, BUSINESS_EMAIL_ONLY)).toEqual({ field: true, message: WORK_EMAIL_ONLY });
    expect(linkErrorOf(400, TEMPORARY_EMAIL)).toEqual({ field: true, message: TEMPORARY_EMAIL });
    expect(linkErrorOf(400, 'Invalid email address').field).toBe(true);
    for (const status of [null, 429, 500, 503]) {
      expect(linkErrorOf(status)).toMatchObject({ field: false, message: expect.not.stringContaining('address') });
    }
  });

  it('says offline and too many tries apart', () => {
    expect(linkErrorOf(null).message).toContain('offline');
    expect(linkErrorOf(429).message).toContain('Too many');
  });
});
