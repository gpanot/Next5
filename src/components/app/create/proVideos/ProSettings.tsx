'use client';

import { Eye } from 'lucide-react';
import type { ProDuration, ProRatio } from '../../../../lib/proVideo';
import { FormatLengthFields } from './FormatLengthFields';
import { SuggestButton } from './SuggestButton';

type Props = {
  aspect: ProRatio;
  duration: ProDuration;
  /** Once there are photo sets, the button moves next to them. */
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
    <FormatLengthFields aspect={aspect} duration={duration} onAspect={onAspect} onDuration={onDuration} />
    <div className="flex flex-wrap items-center gap-3">
      {!suggested && <SuggestButton suggesting={suggesting} onSuggest={onSuggest} />}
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
