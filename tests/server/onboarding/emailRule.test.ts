import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { parseAccountInput, startAccount } from '../../../src/server/onboarding/account';
import { mayOpenAccount } from '../../../src/server/onboarding/emailRule';
import { resetBusinessTables } from '../../helpers/db';

beforeEach(resetBusinessTables);
afterAll(() => prisma.$disconnect());

const signUp = (email: string) => startAccount(parseAccountInput({ product: 'brand', email, firstName: 'Sample' }));

describe('who may open an account', () => {
  it('lets realtors use a personal email, and nobody else', () => {
    expect(mayOpenAccount('sample@gmail.com', 'realtor')).toBe(true);
    expect(mayOpenAccount('sample@gmail.com', 'business')).toBe(false);
    for (const door of ['realtor', 'business'] as const) {
      expect(mayOpenAccount('sample@acme.com', door)).toBe(true);
      expect(mayOpenAccount('sample@mailinator.com', door)).toBe(false);
    }
  });

  it('opens a new realtor account on Gmail', async () => {
    expect(await signUp('sample@gmail.com')).toMatchObject({ status: 'session' });
    expect(await prisma.user.count({ where: { email: 'sample@gmail.com' } })).toBe(1);
  });

  it('refuses a throwaway inbox and creates nothing', async () => {
    await expect(signUp('sample@mailinator.com')).rejects.toMatchObject({ status: 400, code: 'temporary_email' });
    expect(await prisma.user.count({ where: { email: 'sample@mailinator.com' } })).toBe(0);
  });
});
