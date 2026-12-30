'use client';

import { useCopy } from '../../app/blueprint/useCopy';

/** A link in a box with a Copy button. The text stays selectable for browsers that block the clipboard. */
export function CopyLink({ url }: { url: string }) {
  const { state, copy } = useCopy();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-3 rounded-2xl border border-(--line) bg-(--paper) p-3 sm:flex-row sm:items-center sm:justify-between sm:pl-5">
        <code className="min-w-0 select-all break-all font-mono text-[12.5px] sm:text-[15px] text-(--ink)">{url}</code>
        <button type="button" className="v3btn v3btn-signal shrink-0 transition-opacity duration-200 hover:opacity-90" onClick={() => void copy(url)}>
          {state === 'copied' ? 'Copied' : 'Copy link'}
        </button>
      </div>
      <p role="status" className="text-[14px] text-(--signal) empty:hidden">
        {state === 'failed' ? 'Your browser blocked the copy. Select the link and copy it by hand.' : ''}
      </p>
    </div>
  );
}
