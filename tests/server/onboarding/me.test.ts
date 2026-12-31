import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { buildMe } from '../../../src/server/me';

afterAll(() => prisma.$disconnect());

describe('buildMe', () => {
  it('asks to sign in again when the account of the session is gone', async () => {
    await expect(buildMe('deleted-user', 'brand')).rejects.toMatchObject({ status: 401, code: 'session_expired' });
  });
});
