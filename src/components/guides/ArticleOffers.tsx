'use client';

import { track } from '@vercel/analytics';
import type { ArticleBlock } from '../../content/guides/types';

const cardClass = 'my-6 rounded-xl border border-line bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900';
const titleClass = 'text-lg font-bold text-ink dark:text-zinc-100';
const textClass = 'mt-1 text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300';
const buttonClass = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-semibold transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:outline-none dark:focus-visible:ring-offset-zinc-900';
const primaryClass = 'bg-blue-600 text-white shadow-sm hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400';
const secondaryClass = 'border border-line text-ink hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-800';

function DownloadIcon() {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 3v9m0 0 3.5-3.5M10 12 6.5 8.5M4 16h12" />
    </svg>
  );
}

/** Free files, no form. The first file is the main button. */
export function DownloadCard({ title, text, files }: Omit<Extract<ArticleBlock, { type: 'download' }>, 'type'>) {
  return (
    <aside aria-label={title} className={cardClass}>
      <p className={titleClass}>{title}</p>
      <p className={textClass}>{text}</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        {files.map((file, i) => (
          <a key={file.href} href={file.href} download onClick={() => track('guide_download', { file: file.href })} className={`${buttonClass} ${i === 0 ? primaryClass : secondaryClass}`}>
            <DownloadIcon />
            {file.label}
          </a>
        ))}
      </div>
    </aside>
  );
}

/** A mid-article offer. Its button jumps to the page's one sign-up form (ArticleSignupCta). */
export function InlineCta({ title, text, button }: { title: string; text: string; button: string }) {
  return (
    <aside aria-label={title} className={cardClass}>
      <p className={titleClass}>{title}</p>
      <p className={textClass}>{text}</p>
      <a href="#article-cta" className={`${buttonClass} ${primaryClass} mt-4 w-full sm:w-auto`}>{button}</a>
    </aside>
  );
}
