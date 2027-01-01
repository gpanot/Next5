import { NextRequest } from 'next/server';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../../app/api/auth/studio/magic/route';
import { prisma } from '../../../src/lib/db';
import { BUSINESS_EMAIL_ONLY, TEMPORARY_EMAIL } from '../../../src/lib/emailDomain';
import { resetBusinessTables } from '../../helpers/db';

vi.mock('../../../src/lib/maileroo', () => ({ sendEmail: vi.fn(async () => 'test') }));

beforeEach(async () => {
  await resetBusinessTables();
  // Rate limits outlive the reset: without this, a few runs in an hour answer 429.
  await prisma.rateLimit.deleteMany({ where: { key: { startsWith: 'magic:door' } } });
});
afterAll(() => prisma.$disconnect());

const ask = async (email: string, destination: 'app' | 'slideshow') => {
  const res = await POST(new NextRequest('http://localhost/api/auth/studio/magic', { method: 'POST', body: JSON.stringify({ email, destination }) }));
  return { status: res.status, body: await res.json() };
};

describe('sign-in link for a new email', () => {
  it('opens a realtor account on Gmail', async () => {
    expect(await ask('door-app@gmail.com', 'app')).toEqual({ status: 200, body: { ok: true } });
    expect(await prisma.user.count({ where: { email: 'door-app@gmail.com' } })).toBe(1);
  });

  it('keeps the other doors shut and creates nothing', async () => {
    expect(await ask('door-slides@gmail.com', 'slideshow')).toEqual({ status: 400, body: { error: BUSINESS_EMAIL_ONLY } });
    expect(await ask('door@mailinator.com', 'app')).toEqual({ status: 400, body: { error: TEMPORARY_EMAIL } });
    expect(await prisma.user.count({ where: { email: { startsWith: 'door' } } })).toBe(0);
  });
});
