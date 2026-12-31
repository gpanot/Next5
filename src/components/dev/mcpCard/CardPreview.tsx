'use client';

import { useRef, useState } from 'react';
import type { CardQuestion } from '../../../lib/videoCard';
import { CASES, type Case } from './sampleServer';
import { useCardHost, type Theme } from './useCardHost';

type Props = { html: string; questions: CardQuestion[] };

function CardFrame({ html, questions, sample, theme }: Props & { sample: Case; theme: Theme }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const { height, log } = useCardHost(frame, html, sample, questions, theme);
  const dark = theme === 'dark';
  return (
    <>
      <div className={`rounded-2xl p-3 sm:p-6 ${dark ? 'bg-[#262624] text-[#faf9f5]' : 'bg-[#faf9f5] text-[#141413]'}`}>
        <p className={`mb-4 ml-auto w-fit max-w-[85%] rounded-2xl px-4 py-3 ${dark ? 'bg-black/40' : 'bg-black/5'}`}>{sample === 'ownPhotos' ? 'Make a video of 3400 Fieldwood Dr SE. I have my own photos.' : 'Make a video of this home. [your Zillow link]'}</p>
        <iframe ref={frame} title="Next5 card" sandbox="allow-scripts" className="block w-full border-0" style={{ height: height || 160, colorScheme: theme }} />
      </div>
      <section className="mt-6">
        <h2 className="text-sm font-semibold">What the card does</h2>
        {log.length === 0 ? <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">Nothing sent yet. Answer the questions.</p> : (
          <ol className="mt-1 list-inside list-decimal space-y-1 text-sm break-words text-neutral-600 dark:text-neutral-400">
            {log.map((line, i) => <li key={i}>{line}</li>)}
          </ol>
        )}
      </section>
    </>
  );
}

const chip = (on: boolean) =>
  `min-h-11 rounded-xl border px-4 text-sm transition-colors ${on ? 'border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900' : 'border-neutral-300 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800'}`;

/** The home video card as a chat shows it, with sample answers. */
export function CardPreview({ html, questions }: Props) {
  const [sample, setSample] = useState<Case>('normal');
  const [theme, setTheme] = useState<Theme>('light');
  const [run, setRun] = useState(0);
  const pick = (next: Case) => {
    setSample(next);
    setRun((n) => n + 1);
  };
  return (
    <main className="min-h-dvh bg-white px-4 py-8 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-semibold">Home video card</h1>
        <p className="mt-1 text-neutral-600 dark:text-neutral-400">What Claude shows in the chat. This is a test page: no video is made and no credit is used.</p>
        <div className="my-6 flex flex-wrap gap-2">
          {(Object.keys(CASES) as Case[]).map((key) => (
            <button key={key} type="button" aria-pressed={sample === key} onClick={() => pick(key)} className={chip(sample === key)}>{CASES[key]}</button>
          ))}
          <button type="button" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} className={chip(false)}>{theme === 'light' ? 'Dark chat' : 'Light chat'}</button>
        </div>
        <CardFrame key={`${sample}-${run}`} html={html} questions={questions} sample={sample} theme={theme} />
      </div>
    </main>
  );
}
