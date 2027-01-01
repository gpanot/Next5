import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const sendEmail = vi.hoisted(() => vi.fn<(mail: { to: string; subject: string }) => Promise<string>>(async () => 'test'));
vi.mock('../../../src/lib/maileroo', () => ({ sendEmail }));

import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { POST as connect } from '../../../app/api/oauth/connect/route';
import { POST as checkCode } from '../../../app/api/oauth/connect/code/route';
import { GET as info } from '../../../app/api/oauth/authorize/route';
import { prisma } from '../../../src/lib/db';
import { signMagicToken, signSessionToken, verifySessionToken } from '../../../src/lib/studio-auth';
import { exchangeCode, registerClient } from '../../../src/server/mcp/oauthStore';
import { resetBusinessTables } from '../../helpers/db';

const CALLBACK = 'https://claude.ai/api/mcp/auth_callback';
const CONSENTS = ['terms', 'ai_labeling'];
const verifier = randomBytes(32).toString('base64url');
let query: Record<string, string>;
let ip: string;

const post = (route: (req: Request) => Promise<Response>, body: unknown) =>
  route(new Request('https://next5.test/api', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) }));
const join = async (email: string, extra: Record<string, unknown> = {}) => {
  const res = await post(connect, { ...query, email, consents: CONSENTS, ...extra });
  return { status: res.status, body: (await res.json()) as Record<string, string> };
};
const tryCode = async (challenge: string, code: string) => {
  const res = await post(checkCode, { challenge, code });
  return { status: res.status, body: (await res.json()) as Record<string, string> };
};
const sentCode = () => /^(\d{6}) /.exec(sendEmail.mock.lastCall![0].subject)![1]!;
const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

beforeEach(async () => {
  await resetBusinessTables();
  await prisma.rateLimit.deleteMany({ where: { key: { startsWith: 'magic:connect-' } } });
  sendEmail.mockClear();
  ip = randomUUID();
  const { client_id } = await registerClient({ client_name: 'Claude', redirect_uris: [CALLBACK] });
  query = { client_id, redirect_uri: CALLBACK, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256', response_type: 'code', state: 'st8' };
});
afterAll(() => prisma.$disconnect());

describe('a new email', () => {
  it('is connected at once, with a Real Estate workspace and no email to open', async () => {
    const { status, body } = await join(' Connect-Jane.Doe@Gmail.com ');
    expect(status).toBe(200);
    expect(sendEmail.mock.calls.filter(([mail]) => mail.subject.includes('code'))).toEqual([]);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'connect-jane.doe@gmail.com' }, include: { workspaces: true } });
    expect(user.workspaces).toMatchObject([{ product: 'brand' }]);
    expect(user.workspaces[0]!.onboardingCompletedAt).not.toBeNull();
    expect(await prisma.consentRecord.count({ where: { userId: user.id } })).toBe(2);
    expect(verifySessionToken(body.token!).userId).toBe(user.id);
    const back = new URL(body.redirectTo!);
    expect(back.origin + back.pathname).toBe(CALLBACK);
    expect(back.searchParams.get('state')).toBe('st8');
    const tokens = await exchangeCode({ code: back.searchParams.get('code')!, codeVerifier: verifier, redirectUri: CALLBACK, clientId: query.client_id! });
    expect(tokens.access_token).toMatch(/^n5at_/);
  });

  it('creates nothing without the terms, with a bad address or a bad request', async () => {
    expect((await join('connect-a@acme.com', { consents: [] })).body.error).toBe('consent_required');
    expect((await join('connect-a@mailinator.com')).body.error).toBe('temporary_email');
    expect((await join('nope')).body.error).toBe('invalid_email');
    expect((await join('connect-a@acme.com', { redirect_uri: 'https://evil.test/cb' })).status).toBe(400);
    expect(await prisma.user.count()).toBe(0);
  });

  it('is limited to 5 accounts an hour per connection', async () => {
    // A fixed clock: the limit counts per clock hour.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date() });
    for (let i = 0; i < 5; i += 1) expect((await join(`connect-${i}@acme.com`)).status).toBe(200);
    expect((await join('connect-6@acme.com')).status).toBe(429);
    vi.useRealTimers();
  });
});

describe('an existing account', () => {
  const email = 'connect-owner@acme.com';
  beforeEach(async () => void (await prisma.user.create({ data: { email } })));

  it('never opens from the email alone, and opens once with the code', async () => {
    const { body } = await join(email);
    expect(Object.keys(body).sort()).toEqual(['challenge', 'status']);
    const code = sentCode();
    expect(JSON.stringify(body) + Buffer.from(body.challenge!.split('.')[1]!, 'base64url').toString()).not.toContain(code);
    expect((await tryCode(body.challenge!, wrong(code))).body.error).toBe('code_wrong');
    const ok = await tryCode(body.challenge!, code);
    expect(verifySessionToken(ok.body.token!).email).toBe(email);
    expect((await tryCode(body.challenge!, code)).body.error).toBe('code_expired');
  });

  it('stops after 5 tries, even with the right code', async () => {
    const { body } = await join(email);
    const code = sentCode();
    for (let i = 0; i < 5; i += 1) expect((await tryCode(body.challenge!, wrong(code))).body.error).toBe('code_wrong');
    expect((await tryCode(body.challenge!, code)).body.error).toBe('code_expired');
  });

  it('refuses a code after 10 minutes, and other kinds of token', async () => {
    const { body } = await join(email);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60_000 });
    expect((await tryCode(body.challenge!, sentCode())).body.error).toBe('code_expired');
    vi.useRealTimers();
    for (const token of [signMagicToken(email), signSessionToken('u', email), 'x']) expect((await tryCode(token, sentCode())).body.error).toBe('code_expired');
    expect(() => verifySessionToken(body.challenge!)).toThrow();
  });
});

describe('the connect screen info', () => {
  const ask = (headers: Record<string, string> = {}) => info(new Request(`https://next5.test/api?${new URLSearchParams(query)}`, { headers: { 'x-forwarded-for': ip, ...headers } }));

  it('names the app when signed out, and answers 401 to an expired session', async () => {
    expect(await (await ask()).json()).toEqual({ clientName: 'Claude', redirectHost: 'claude.ai' });
    expect((await ask({ authorization: 'Bearer old' })).status).toBe(401);
  });
});
