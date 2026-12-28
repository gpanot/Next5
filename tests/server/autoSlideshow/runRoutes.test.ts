import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@vercel/functions', () => ({ waitUntil: () => undefined }));
vi.mock('../../../src/server/autoSlideshow/send', () => ({ tickFromPage: () => Promise.resolve() }));

import { NextRequest } from 'next/server';
import { GET as getRun } from '../../../app/api/admin/auto-slideshow/runs/[runId]/route';
import { GET as getRuns } from '../../../app/api/admin/auto-slideshow/runs/route';
import { prisma } from '../../../src/lib/db';
import { signSessionToken } from '../../../src/lib/studio-auth';
import { STUCK_AFTER_MS } from '../../../src/server/autoSlideshow/stuck';
import { listSlideshowWorkspaces } from '../../../src/server/autoSlideshow/workspaces';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

const req = (path: string, userId: string) => new NextRequest(`http://test${path}`, { headers: { authorization: `Bearer ${signSessionToken(userId, 'test@example.com')}` } });
const openRun = (runId: string, userId: string) => getRun(req(`/api/admin/auto-slideshow/runs/${runId}`, userId), { params: Promise.resolve({ runId }) });
const createRun = (workspaceId: string, status = 'COMPLETED') =>
  prisma.autoSlideshowRun.create({ data: { url: 'https://acme.com', count: 1, workspaceId, status, profile: { brandName: 'Acme' } } });

beforeEach(async () => {
  await prisma.autoSlideshowRun.deleteMany();
  await resetBusinessTables();
});
afterAll(() => prisma.autoSlideshowRun.deleteMany());

describe('run routes', () => {
  it('marks a run that stopped moving as failed before answering', async () => {
    const ws = await createTestWorkspace('slideshow');
    const run = await createRun(ws.id, 'STEP_1_RUNNING');
    await prisma.$executeRaw`UPDATE auto_slideshow_runs SET updated_at = ${new Date(Date.now() - 2 * STUCK_AFTER_MS)} WHERE id = ${run.id}`;
    const body = (await (await openRun(run.id, ws.ownerUserId)).json()) as { run: { status: string } };
    expect(body.run.status).toBe('FAILED');
  });

  it('gives a run to its owner only', async () => {
    const mine = await createTestWorkspace('slideshow');
    const other = await createTestWorkspace('slideshow');
    const run = await createRun(mine.id);
    expect((await openRun(run.id, mine.ownerUserId)).status).toBe(200);
    const denied = await openRun(run.id, other.ownerUserId);
    expect(denied.status).toBe(404);
    expect(await denied.text()).not.toContain('acme.com');
  });

  it('lists the runs of the asked workspace, and refuses someone else\'s', async () => {
    const mine = await createTestWorkspace('slideshow');
    const other = await createTestWorkspace('slideshow');
    const run = await createRun(mine.id);
    const path = `/api/admin/auto-slideshow/runs?workspace=${mine.id}`;
    const body = (await (await getRuns(req(path, mine.ownerUserId), undefined)).json()) as { runs: { id: string; brandName: string }[] };
    expect(body.runs).toMatchObject([{ id: run.id, brandName: 'Acme' }]);
    expect((await getRuns(req(path, other.ownerUserId), undefined)).status).toBe(404);
  });
});

describe('listSlideshowWorkspaces', () => {
  it('gives each workspace its own connected accounts', async () => {
    const a = await createTestWorkspace('slideshow');
    const b = await prisma.workspace.create({ data: { ownerUserId: a.ownerUserId, product: 'slideshow', name: 'Second' } });
    await prisma.socialConnection.create({ data: { workspaceId: b.id, provider: 'tiktok', externalId: 't1', username: 'second', accessToken: 'x' } });
    const list = await listSlideshowWorkspaces(a.ownerUserId);
    expect(list.map((w) => [w.id, w.tiktokUsername])).toEqual([[a.id, null], [b.id, 'second']]);
  });
});
