'use client';

import { Clapperboard } from 'lucide-react';
import { useState } from 'react';
import { track } from '../../../lib/analytics';
import { ApiError } from '../../../lib/apiClient';
import { PRO_CREDITS, PRO_DEFAULT_PROMPT, creditsLabel, maxProPhotos, type ProDuration, type ProRatio } from '../../../lib/proVideo';
import { AppButton } from '../../ui/AppButton';
import { Dialog } from '../../ui/Dialog';
import { StepBar } from '../../ui/StepBar';
import { FormatLengthFields } from '../create/proVideos/FormatLengthFields';
import { useProPrompts } from '../create/proVideos/useProPrompts';
import { StartError } from '../create/StartError';
import { announceVideosStarted } from '../listingVideos/presets';
import { WIZARD_SIZE, wizardSteps } from '../onboarding/realtorQuestions';
import { useWorkspace } from '../shell/WorkspaceProvider';
import { startVideo } from './boxActions';
import { needsPick } from './boxModel';

type Props = { ws: string; photos: number; sorted: boolean; /** Opened by itself after the questions: the last step of that pop-up. */ lastStep: boolean; onClose: () => void; onStarted: (listingId: string) => void };

const photoLine = (photos: number, max: number, sorted: boolean): string =>
  photos <= max ? `Uses all ${photos} photos.` : needsPick(photos, max, sorted) ? `We pick the best ${max} of your ${photos} photos.` : `Uses your first ${max} photos.`;

/** The last step: format and length, with the price on the button. Mounted only while open. */
export const VideoOptionsDialog = ({ ws, photos, sorted, lastStep, onClose, onStarted }: Props) => {
  const { refresh } = useWorkspace();
  const prompts = useProPrompts();
  const [aspect, setAspect] = useState<ProRatio>('9:16');
  const [duration, setDuration] = useState<ProDuration>(10);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ message: string; noCredits: boolean } | null>(null);
  const max = maxProPhotos(duration);
  const steps = wizardSteps(true);

  const start = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const listingId = await startVideo(ws, { duration, aspect, prompt: prompts.text.trim() || PRO_DEFAULT_PROMPT });
      track('pro_video_started', { listingId, duration, aspect, photos: Math.min(photos, max) });
      announceVideosStarted();
      refresh();
      onStarted(listingId);
    } catch (err) {
      setProblem({ message: err instanceof ApiError ? err.message : 'Could not start the video. Try again.', noCredits: err instanceof ApiError && err.code === 'insufficient_credits' });
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={busy ? () => undefined : onClose} top={lastStep && <StepBar current={steps} total={steps} />} title="Your video" description={lastStep ? `Step ${steps} of ${steps}` : undefined} className={lastStep ? WIZARD_SIZE : 'max-h-[90dvh] overflow-y-auto'}>
      <div className="flex flex-col gap-5">
        <fieldset disabled={busy} className="min-w-0">
          <FormatLengthFields stacked aspect={aspect} duration={duration} onAspect={setAspect} onDuration={setDuration} />
        </fieldset>
        <p className="text-[13px] text-app-muted">{photoLine(photos, max, sorted)}</p>
        {problem && <StartError {...problem} />}
        <AppButton size="lg" fullWidth loading={busy} disabled={prompts.loading} onClick={() => void start()} iconLeft={<Clapperboard className="h-4 w-4" />}>
          {busy ? (needsPick(photos, max, sorted) ? 'Picking your best photos…' : 'Starting…') : `Make my video · ${creditsLabel(PRO_CREDITS[duration])}`}
        </AppButton>
      </div>
    </Dialog>
  );
};
