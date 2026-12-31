import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { CONSENT_VERSION, type ConsentType } from '../../../src/config/consents';
import { addStudio, parseAccountInput, setupWorkspace, startAccount } from '../../../src/server/onboarding/account';
import { resetBusinessTables } from '../../helpers/db';

/** The one account that may have Shop Studio while TikTok Shop is hidden. */
const SHOP_OWNER = 'giompanot@gmail.com';

beforeEach(resetBusinessTables);
afterAll(() => prisma.$disconnect());

describe('onboarding account', () => {
  it('does not require a business name and names the workspace after the person', async () => {
    const input = parseAccountInput({ product: 'brand', email: 'Emma@Example.com', firstName: 'Emma' });
    expect(input.businessName).toBe('');
    expect(await startAccount(input)).toMatchObject({ status: 'session' });
    const ws = await prisma.workspace.findFirstOrThrow({ where: { owner: { email: 'emma@example.com' } } });
    expect(ws).toMatchObject({ name: 'Emma', product: 'brand', onboardingStep: 1 });
  });

  it('asks an existing account to confirm by email, then finishes setup for the signed-in user without a loop', async () => {
    await startAccount(parseAccountInput({ product: 'shop', email: SHOP_OWNER, firstName: 'Kate', businessName: 'Kate Closet' }));
    expect(await startAccount(parseAccountInput({ product: 'brand', email: SHOP_OWNER, firstName: 'Kate' }))).toEqual({ status: 'check_email' });

    const user = await prisma.user.findUniqueOrThrow({ where: { email: SHOP_OWNER } });
    await setupWorkspace(user.id, { product: 'brand', firstName: 'Kate', businessName: '', industry: 'coach', handle: null });
    await setupWorkspace(user.id, { product: 'brand', firstName: 'Kate', businessName: '', industry: 'coach', handle: null });
    const workspaces = await prisma.workspace.findMany({ where: { ownerUserId: user.id }, orderBy: { product: 'asc' } });
    expect(workspaces.map((w) => [w.product, w.name, w.onboardingStep])).toEqual([['brand', 'Kate', 1], ['shop', 'Kate Closet', 1]]);
  });

  it('adds a second studio from the existing profile and skips consent only when this studio needs nothing new', async () => {
    await startAccount(parseAccountInput({ product: 'shop', email: SHOP_OWNER, firstName: 'An', businessName: 'An Lingerie', handle: '@anlingerie' }));
    const user = await prisma.user.findUniqueOrThrow({ where: { email: SHOP_OWNER } });
    const consent = (type: string) => ({ userId: user.id, type, version: CONSENT_VERSION });
    await prisma.consentRecord.createMany({ data: [consent('terms'), consent('ai_labeling')] });

    // Realtors need only these two, so the new studio is ready at once.
    await addStudio(user.id, 'brand');
    const brand = await prisma.workspace.findFirstOrThrow({ where: { ownerUserId: user.id, product: 'brand' } });
    expect(brand).toMatchObject({ name: 'An Lingerie', handle: '@anlingerie', industry: 'realtor', onboardingStep: 9 });
    expect(brand.onboardingCompletedAt).not.toBeNull();
  });

  const agreement = { types: ['terms', 'ai_labeling'] as ConsentType[], ip: '1.2.3.4', userAgent: 'test' };
  const emma = () => parseAccountInput({ product: 'brand', email: 'emma@example.com', firstName: 'Emma' });
  const emmaConsents = () => prisma.consentRecord.findMany({ where: { user: { email: 'emma@example.com' } }, orderBy: { type: 'asc' } });

  it('finishes a realtor sign-up in one step when both boxes are checked', async () => {
    expect(await startAccount(emma(), agreement)).toMatchObject({ status: 'session' });
    const ws = await prisma.workspace.findFirstOrThrow({ where: { owner: { email: 'emma@example.com' } } });
    expect(ws).toMatchObject({ onboardingStep: 9, industry: 'realtor', audienceType: 'b2c' });
    expect(ws.onboardingCompletedAt).not.toBeNull();
    expect(await emmaConsents()).toMatchObject([{ type: 'ai_labeling', ip: '1.2.3.4', version: CONSENT_VERSION }, { type: 'terms', ip: '1.2.3.4' }]);
  });

  it('leaves the studio unfinished without the consents, and finishes it once they are given', async () => {
    await startAccount(emma(), { ...agreement, types: ['terms'] });
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'emma@example.com' } });
    const find = () => prisma.workspace.findFirstOrThrow({ where: { ownerUserId: user.id } });
    expect((await find()).onboardingCompletedAt).toBeNull();
    await addStudio(user.id, 'brand', agreement);
    expect((await find()).onboardingCompletedAt).not.toBeNull();
    // "terms" was already saved: no second record.
    expect((await emmaConsents()).map((c) => c.type)).toEqual(['ai_labeling', 'terms']);
  });

  it('saves no consent for an existing account until its email is confirmed', async () => {
    await startAccount(emma());
    expect(await startAccount(emma(), agreement)).toEqual({ status: 'check_email' });
    expect(await emmaConsents()).toEqual([]);
  });

  it('keeps Shop Studio closed to every other account', async () => {
    await expect(startAccount(parseAccountInput({ product: 'shop', email: 'emma@example.com', firstName: 'Emma' }))).rejects.toMatchObject({ status: 403, code: 'shop_closed' });
    expect(await prisma.user.count({ where: { email: 'emma@example.com' } })).toBe(0);

    await startAccount(parseAccountInput({ product: 'brand', email: 'emma@example.com', firstName: 'Emma' }));
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'emma@example.com' } });
    await expect(addStudio(user.id, 'shop')).rejects.toMatchObject({ status: 403, code: 'shop_closed' });
    expect(await prisma.workspace.count({ where: { ownerUserId: user.id, product: 'shop' } })).toBe(0);
  });
});
