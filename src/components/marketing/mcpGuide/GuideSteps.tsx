import type { ReactNode } from 'react';

export type GuideStep = { title: string; body: ReactNode };

/** Numbered steps, one action each. */
export function GuideSteps({ steps }: { steps: readonly GuideStep[] }) {
  return (
    <ol className="flex list-none flex-col gap-8 p-0">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-4">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--ink) text-[15px] font-bold text-(--paper)">{i + 1}</span>
          <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
            <h3>{step.title}</h3>
            <div className="flex flex-col gap-3">{step.body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
