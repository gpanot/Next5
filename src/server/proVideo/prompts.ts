// server-only — never import from a 'use client' file.
// The prompts she keeps for Pro Videos: up to 5, one per small tab, shared by all her homes.
// One small file per tab, so saving one tab never touches another.

import type { Workspace } from '@prisma/client';
import { PRO_DEFAULT_PROMPT, PRO_OLD_DEFAULT_PROMPT, PRO_PROMPT_MAX, PRO_PROMPT_SLOTS } from '../../lib/proVideo';
import { HttpError } from '../http';
import { proPromptKey } from '../storage/keys';
import { getObject, putObject } from '../storage/objectStore';

type OwnerId = Pick<Workspace, 'id'>;

/** One entry per tab. The first tab is never empty: it starts with, and falls back to, our own prompt. */
export const readPrompts = (ws: OwnerId): Promise<string[]> =>
  Promise.all(
    Array.from({ length: PRO_PROMPT_SLOTS }, async (_, slot) => {
      const saved = (await getObject(proPromptKey(ws.id, slot)))?.toString('utf8') ?? '';
      if (slot > 0) return saved;
      return saved && saved !== PRO_OLD_DEFAULT_PROMPT ? saved : PRO_DEFAULT_PROMPT;
    }),
  );

export const savePrompt = async (ws: OwnerId, body: Record<string, unknown>): Promise<void> => {
  const { slot, text } = body;
  if (typeof slot !== 'number' || !Number.isInteger(slot) || slot < 0 || slot >= PRO_PROMPT_SLOTS) {
    throw new HttpError(400, 'invalid_slot', `You can save up to ${PRO_PROMPT_SLOTS} prompts.`);
  }
  if (typeof text !== 'string' || text.length > PRO_PROMPT_MAX) throw new HttpError(400, 'invalid_prompt', `Keep the prompt under ${PRO_PROMPT_MAX} characters.`);
  await putObject(proPromptKey(ws.id, slot), Buffer.from(text.trim(), 'utf8'), 'text/plain; charset=utf-8');
};
