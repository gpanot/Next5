import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../../../src/lib/db';
import { PRO_DEFAULT_PROMPT, PRO_OLD_DEFAULT_PROMPT, PRO_PROMPT_MAX } from '../../../src/lib/proVideo';
import { readPrompts, savePrompt } from '../../../src/server/proVideo/prompts';
import { createTestWorkspace, resetBusinessTables } from '../../helpers/db';

beforeEach(resetBusinessTables);
afterAll(() => prisma.$disconnect());

describe('saved Pro Video prompts', () => {
  it('starts with our prompt and 4 empty tabs', async () => {
    expect(await readPrompts(await createTestWorkspace('brand'))).toEqual([PRO_DEFAULT_PROMPT, '', '', '', '']);
  });

  it('keeps each tab on its own, even when two are saved at once', async () => {
    const ws = await createTestWorkspace('brand');
    await Promise.all([savePrompt(ws, { slot: 4, text: 'Five' }), savePrompt(ws, { slot: 1, text: ' Two ' }), savePrompt(ws, { slot: 2, text: 'Three' })]);
    expect(await readPrompts(ws)).toEqual([PRO_DEFAULT_PROMPT, 'Two', 'Three', '', 'Five']);
    await savePrompt(ws, { slot: 1, text: '' });
    expect((await readPrompts(ws))[1]).toBe('');
  });

  it('replaces a saved copy of our old prompt, and keeps her own text', async () => {
    const ws = await createTestWorkspace('brand');
    await savePrompt(ws, { slot: 0, text: PRO_OLD_DEFAULT_PROMPT });
    expect((await readPrompts(ws))[0]).toBe(PRO_DEFAULT_PROMPT);
    await savePrompt(ws, { slot: 0, text: 'Mine' });
    expect((await readPrompts(ws))[0]).toBe('Mine');
  });

  it('refuses a sixth tab and a prompt that is too long', async () => {
    const ws = await createTestWorkspace('brand');
    await expect(savePrompt(ws, { slot: 5, text: 'x' })).rejects.toMatchObject({ code: 'invalid_slot' });
    await expect(savePrompt(ws, { slot: 0, text: 'x'.repeat(PRO_PROMPT_MAX + 1) })).rejects.toMatchObject({ code: 'invalid_prompt' });
  });
});
