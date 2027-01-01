import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { parseAccountInput, startAccount } from '../../../src/server/onboarding/account';
import { resetBusinessTables } from '../../helpers/db';

beforeEach(resetBusinessTables);
afterAll(() => prisma.$disconnect());

const PERSONAL = 'sample@yahoo.com';
const signUp = () => startAccount(parseAccountInput({ product: 'brand', email: PERSONAL, firstName: 'Sample' }));

describe('business emails only, on the realtor sign-up too', () => {
  it('refuses a new personal email and creates nothing', async () => {
    await expect(signUp()).rejects.toMatchObject({ status: 400, code: 'business_email_only' });
    expect(await prisma.user.count({ where: { email: PERSONAL } })).toBe(0);
  });

  it('still lets in an account made before the rule', async () => {
    await prisma.user.create({ data: { email: PERSONAL } });
    expect(await signUp()).toMatchObject({ status: 'session' });
  });
});
