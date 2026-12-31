'use client';

import { Check, RotateCcw } from 'lucide-react';
import { useId, useRef, type KeyboardEvent } from 'react';
import { PRO_DEFAULT_PROMPT, PRO_PROMPT_MAX } from '../../../../lib/proVideo';
import { AppButton } from '../../../ui/AppButton';
import { Textarea } from '../../../ui/Textarea';
import type { ProPrompts, SaveState } from './useProPrompts';

const KEY_STEP: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1 };

const SaveNote = ({ state, onRetry }: { state: SaveState; onRetry: () => void }) => (
  <span role="status" className="flex min-h-5 items-center gap-1 text-[12px] text-app-muted">
    {state === 'saving' && 'Saving…'}
    {state === 'saved' && <><Check aria-hidden className="h-3.5 w-3.5" /> Saved</>}
    {state === 'error' && (
      <>
        <span className="text-app-danger">Not saved.</span>
        <button type="button" onClick={onRetry} className="font-medium text-app-accent underline-offset-2 hover:underline">Try again</button>
      </>
    )}
  </span>
);

/** The prompt, with 5 small tabs to keep up to 5 of them. A dot marks the tabs that hold one. */
export const PromptTabs = ({ prompts }: { prompts: ProPrompts }) => {
  const id = useId();
  const bar = useRef<HTMLDivElement>(null);
  const { texts, text, active, pick, change, flush, state, retry, loading } = prompts;

  const onKeyDown = (event: KeyboardEvent) => {
    const step = KEY_STEP[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (active + step + texts.length) % texts.length;
    pick(next);
    bar.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-3">
          <label htmlFor={`${id}-text`} className="text-[13px] font-medium text-app-ink">Prompt</label>
          <div ref={bar} role="tablist" aria-label="Saved prompts" onKeyDown={onKeyDown} className="flex gap-1 rounded-xl bg-app-sunken p-1">
            {texts.map((saved, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-controls={`${id}-panel`}
                aria-label={`Prompt ${i + 1}${saved.trim() ? '' : ', empty'}`}
                tabIndex={i === active ? 0 : -1}
                onClick={() => pick(i)}
                className={`relative flex h-9 w-9 items-center justify-center rounded-lg text-[13px] font-semibold tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${i === active ? 'bg-app-panel text-app-ink shadow-sm' : 'text-app-muted hover:text-app-ink'}`}
              >
                {i + 1}
                {saved.trim() && <span aria-hidden className="absolute bottom-1 h-1 w-1 rounded-full bg-app-accent" />}
              </button>
            ))}
          </div>
        </div>
        {text !== PRO_DEFAULT_PROMPT && !loading && (
          <AppButton size="sm" variant="ghost" onClick={() => change(PRO_DEFAULT_PROMPT)} iconLeft={<RotateCcw aria-hidden className="h-3.5 w-3.5" />}>Use ours</AppButton>
        )}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-label={`Prompt ${active + 1}`}>
        <Textarea
          id={`${id}-text`}
          rows={3}
          maxLength={PRO_PROMPT_MAX}
          value={text}
          disabled={loading}
          placeholder="Write a prompt. It saves here by itself."
          onChange={(e) => change(e.target.value)}
          onBlur={flush}
          className="max-sm:min-h-56 max-sm:!text-[16px]"
        />
      </div>
      <SaveNote state={state} onRetry={retry} />
    </div>
  );
};
