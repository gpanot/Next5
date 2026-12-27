'use client';

import { Eye, Sparkles } from 'lucide-react';
import type { ReactNode } from 'react';
import { PRO_DURATIONS, PRO_RATIOS, maxProPhotos, type ProDuration, type ProRatio } from '../../../../lib/proVideo';
import { AppButton } from '../../../ui/AppButton';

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

const RATIO_INFO: Record<ProRatio, { sub: string; shape: string }> = {
  '9:16': { sub: 'TikTok, Reels', shape: 'h-6 w-[14px]' },
  '16:9': { sub: 'YouTube, website', shape: 'h-[14px] w-6' },
};

type Props = {
  aspect: ProRatio;
  duration: ProDuration;
  suggested: boolean;
  suggesting: boolean;
  onAspect: (aspect: ProRatio) => void;
  onDuration: (duration: ProDuration) => void;
  onPreview: () => void;
  onSuggest: () => void;
};

/** Step one: format and length, then let the AI look at the photos. */
export const ProSettings = ({ aspect, duration, suggested, suggesting, onAspect, onDuration, onPreview, onSuggest }: Props) => (
  <div className="flex flex-col gap-4">
    <div className="grid gap-4 sm:grid-cols-2">
      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-app-ink">Format</legend>
        <div className="grid grid-cols-2 gap-2">
          {PRO_RATIOS.map((ratio) => (
            <Choice key={ratio} active={ratio === aspect} onClick={() => onAspect(ratio)}>
              <span className="flex w-6 shrink-0 justify-center"><span aria-hidden className={`rounded-[3px] border-2 border-current text-app-ink ${RATIO_INFO[ratio].shape}`} /></span>
              <Label title={ratio} sub={RATIO_INFO[ratio].sub} />
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-app-ink">Length</legend>
        <div className="grid grid-cols-2 gap-2">
          {PRO_DURATIONS.map((seconds) => (
            <Choice key={seconds} active={seconds === duration} onClick={() => onDuration(seconds)}>
              <Label title={`${seconds} seconds`} sub={`Up to ${maxProPhotos(seconds)} photos`} />
            </Choice>
          ))}
        </div>
      </fieldset>
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <AppButton size="lg" variant={suggested ? 'secondary' : 'primary'} loading={suggesting} onClick={onSuggest} iconLeft={<Sparkles aria-hidden className="h-4 w-4" />}>
        {suggesting ? 'Checking your photos…' : suggested ? 'Suggest again' : 'Suggest photos'}
      </AppButton>
      <button
        type="button"
        onClick={onPreview}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-[13px] font-medium text-app-accent transition-colors duration-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent"
      >
        <Eye aria-hidden className="h-4 w-4" />
        See preview
      </button>
    </div>
  </div>
);
