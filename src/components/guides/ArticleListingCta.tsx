'use client';

import { track } from '@vercel/analytics';
import Link from 'next/link';
import { REAL_ESTATE_HOME } from '../marketing/shared/sitePaths';

/**
 * The call to action of a realtor post, in place of ArticleSignupCta: it sends the reader to the realtor home, where
 * they paste a Zillow link. `source` is the article's path, sent with the event.
 */
export function ArticleListingCta({ source }: { source: string }) {
  return (
    <section aria-labelledby="article-cta" className="mt-14 rounded-3xl border border-line bg-white px-5 py-10 text-center shadow-sm md:px-10 md:py-14 dark:border-zinc-800 dark:bg-zinc-900">
      <h2 id="article-cta" className="scroll-mt-24 font-display text-[1.75rem] leading-tight font-bold tracking-tight text-balance text-ink md:text-4xl dark:text-zinc-100">
        Skip the editing. Get the video.
      </h2>
      <p className="mx-auto mt-3 max-w-md text-[17px] leading-relaxed text-muted dark:text-zinc-400">
        Paste your Zillow link. We make a video from your listing photos, ready to post.
      </p>
      <Link
        href={REAL_ESTATE_HOME}
        onClick={() => track('guide_listing_cta_click', { source })}
        className="mt-7 inline-flex min-h-14 w-full max-w-md items-center justify-center rounded-full bg-blue-600 px-6 text-base font-semibold whitespace-nowrap text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:outline-none sm:w-auto sm:px-8 sm:text-lg dark:bg-blue-500 dark:hover:bg-blue-400 dark:focus-visible:ring-offset-zinc-900"
      >
        Turn my listing into a video
      </Link>
      <p className="mt-4 text-sm text-muted dark:text-zinc-500">Your first video is free. No card.</p>
    </section>
  );
}
