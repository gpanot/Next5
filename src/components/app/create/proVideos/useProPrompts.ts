'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useApi } from '../../../../hooks/useApi';
import { apiFetch, getStoredToken } from '../../../../lib/apiClient';
import { lastProPromptStore } from '../../../../lib/localStore';
import { PRO_DEFAULT_PROMPT, PRO_PROMPT_SLOTS } from '../../../../lib/proVideo';
import type { ProPromptsResponse } from '../../../../types/business/proVideos';

const PATH = '/api/app/pro-prompts';
const SAVE_AFTER_MS = 700;

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';
export type ProPrompts = ReturnType<typeof useProPrompts>;

const EMPTY = Array.from({ length: PRO_PROMPT_SLOTS }, (_, i) => (i === 0 ? PRO_DEFAULT_PROMPT : ''));

/** Saves go out one after the other, so an older text never lands on top of a newer one. */
let lastSave: Promise<unknown> = Promise.resolve();
const send = (slot: number, text: string): Promise<unknown> => {
  const next = lastSave.catch(() => undefined).then(() => apiFetch(PATH, { method: 'PUT', json: { slot, text }, keepalive: true }));
  lastSave = next;
  return next;
};

type Text = { slot: number; text: string };

/** What she typed since the page loaded, per session. It outlives the panel, so another home shows the same prompts at once. */
const typed = new Map<string, Record<number, string>>();
const typedNow = (): Record<number, string> => typed.get(getStoredToken() ?? '') ?? {};

const slotOf = (value: string | null | undefined): number => {
  const slot = Number(value ?? 0);
  return Number.isInteger(slot) && slot >= 0 && slot < PRO_PROMPT_SLOTS ? slot : 0;
};

/** Her 5 prompt tabs. Typing saves by itself; switching tabs or homes saves what is left first. */
export const useProPrompts = () => {
  const api = useApi<ProPromptsResponse>(PATH, { cached: true });
  const active = slotOf(lastProPromptStore.useValue());
  const [edits, setEdits] = useState<Record<number, string>>(typedNow);
  const [state, setState] = useState<SaveState>('idle');
  const waiting = useRef<(Text & { timer: ReturnType<typeof setTimeout> }) | null>(null);
  const failed = useRef<Text | null>(null);

  const save = useCallback(async ({ slot, text }: Text) => {
    setState('saving');
    try {
      await send(slot, text);
      if (failed.current?.slot === slot) failed.current = null;
      // Another tab is still not saved: keep saying so. Newer typing is waiting: it will say "Saved" itself.
      if (failed.current) setState('error');
      else if (!waiting.current) setState('saved');
    } catch {
      failed.current = { slot, text };
      setState('error');
    }
  }, []);

  const flush = useCallback(() => {
    const left = waiting.current;
    if (!left) return;
    clearTimeout(left.timer);
    waiting.current = null;
    void save({ slot: left.slot, text: left.text });
  }, [save]);

  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);

  const texts = EMPTY.map((fallback, i) => edits[i] ?? api.data?.prompts[i] ?? fallback);
  const text = texts[active];

  const change = (value: string) => {
    const next = { ...edits, [active]: value };
    typed.set(getStoredToken() ?? '', next);
    setEdits(next);
    setState('saving');
    if (waiting.current) clearTimeout(waiting.current.timer);
    waiting.current = { slot: active, text: value, timer: setTimeout(flush, SAVE_AFTER_MS) };
  };

  const pick = (slot: number) => {
    flush();
    lastProPromptStore.set(String(slot));
  };

  const retry = () => { if (failed.current) void save(failed.current); };

  return { texts, text, active, pick, change, flush, state, retry, loading: api.loading && !api.data };
};
