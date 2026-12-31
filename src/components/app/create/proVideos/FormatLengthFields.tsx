'use client';

import type { ReactNode } from 'react';
import { PRO_CREDITS, PRO_DURATIONS, PRO_RATIOS, PRO_RATIO_USE, creditsLabel, maxProPhotos, type ProDuration, type ProRatio } from '../../../../lib/proVideo';

type ChoiceProps = { active: boolean; onClick: () => void; children: ReactNode };

const Choice = ({ active, onClick, children }: ChoiceProps) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`flex min-h-14 items-center gap-3 rounded-xl border px-4 py-2 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${active ? 'border-app-accent bg-app-accent-soft' : 'border-app-line bg-app-panel hover:bg-app-sunken'}`}
  >
    {children}
  </button>
);

const Label = ({ title, sub }: { title: string; sub: string }) => (
  <span className="min-w-0">
    <span className="block text-[14px] font-semibold text-app-ink">{title}</span>
    <span className="block text-[12px] text-app-muted">{sub}</span>
  </span>
);

const RATIO_SHAPE: Record<ProRatio, string> = { '9:16': 'h-6 w-[14px]', '16:9': 'h-[14px] w-6' };

type Props = {
  aspect: ProRatio;
  duration: ProDuration;
  onAspect: (aspect: ProRatio) => void;
  onDuration: (duration: ProDuration) => void;
  /** One field per row, for narrow places such as a dialog. */
  stacked?: boolean;
};

/** Format and length of a Pro Video, with what each length costs. */
export const FormatLengthFields = ({ aspect, duration, onAspect, onDuration, stacked = false }: Props) => (
  <div className={`grid gap-4 ${stacked ? '' : 'sm:grid-cols-2'}`}>
    <fieldset>
      <legend className="mb-2 text-[13px] font-medium text-app-ink">Format</legend>
      <div className="grid grid-cols-2 gap-2">
        {PRO_RATIOS.map((ratio) => (
          <Choice key={ratio} active={ratio === aspect} onClick={() => onAspect(ratio)}>
            <span className="flex w-6 shrink-0 justify-center"><span aria-hidden className={`rounded-[3px] border-2 border-current text-app-ink ${RATIO_SHAPE[ratio]}`} /></span>
            <Label title={ratio} sub={PRO_RATIO_USE[ratio]} />
          </Choice>
        ))}
      </div>
    </fieldset>
    <fieldset>
      <legend className="mb-2 text-[13px] font-medium text-app-ink">Length</legend>
      <div className="grid grid-cols-2 gap-2">
        {PRO_DURATIONS.map((seconds) => (
          <Choice key={seconds} active={seconds === duration} onClick={() => onDuration(seconds)}>
            <Label title={`${seconds} seconds`} sub={`${creditsLabel(PRO_CREDITS[seconds])}, up to ${maxProPhotos(seconds)} photos`} />
          </Choice>
        ))}
      </div>
    </fieldset>
  </div>
);
