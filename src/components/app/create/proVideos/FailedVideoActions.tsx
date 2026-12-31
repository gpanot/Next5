'use client';

import { RotateCcw, X } from 'lucide-react';
import { AppButton } from '../../../ui/AppButton';

/** The small "x" on a video that could not be made. The touch area is 44 px, the circle 32 px. */
export const RemoveFailedButton = ({ disabled, onClick }: { disabled: boolean; onClick: () => void }) => (
  <button
    type="button"
    aria-label="Remove this failed video"
    disabled={disabled}
    onClick={onClick}
    className="group absolute right-0.5 top-0.5 flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent disabled:cursor-not-allowed disabled:opacity-50"
  >
    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-app-line bg-app-panel text-app-ink transition-colors duration-200 group-hover:bg-app-sunken">
      <X aria-hidden className="h-4 w-4" />
    </span>
  </button>
);

/** `price`: "1 credit". */
export const RetryButton = ({ price, loading, disabled, onClick }: { price: string; loading: boolean; disabled: boolean; onClick: () => void }) => (
  <AppButton variant="secondary" size="sm" fullWidth className="min-h-11 !px-2 whitespace-nowrap" loading={loading} disabled={disabled} onClick={onClick} iconLeft={<RotateCcw aria-hidden className="h-4 w-4" />}>
    Try again · {price}
  </AppButton>
);
