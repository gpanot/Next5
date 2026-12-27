'use client';

import { Check, Copy } from 'lucide-react';
import { AppButton } from '../../../ui/AppButton';
import { Dialog } from '../../../ui/Dialog';
import { CopyFallback } from '../../blueprint/CopyFallback';
import { useCopy } from '../../blueprint/useCopy';

/** The prompt a finished Pro Video was made from, ready to copy. */
export const PromptDialog = ({ prompt, onClose }: { prompt: string; onClose: () => void }) => {
  const { state, copy } = useCopy();
  return (
    <Dialog open onClose={onClose} title="Prompt" description="Used to make this video.">
      <div className="flex flex-col gap-4">
        {state === 'failed' ? <CopyFallback text={prompt} note="We could not copy it. Press and hold the text to copy." /> : (
          <p tabIndex={0} className="max-h-[50dvh] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-app-sunken p-4 text-[14px] leading-relaxed text-app-ink">{prompt}</p>
        )}
        <AppButton fullWidth size="lg" onClick={() => void copy(prompt)} iconLeft={state === 'copied' ? <Check aria-hidden className="h-4 w-4" /> : <Copy aria-hidden className="h-4 w-4" />}>
          <span aria-live="polite">{state === 'copied' ? 'Copied' : 'Copy prompt'}</span>
        </AppButton>
      </div>
    </Dialog>
  );
};
