// server-only — never import from a 'use client' file.

import { LIFETIME, TOPUPS } from '../../config/plans';
import { formatShortDate } from '../../lib/dates';
import { formatUsd } from '../../lib/money';
import { appUrl, type EmailContent } from './layout';

export const welcomeEmail = (firstName: string | null, product: 'brand' | 'shop'): EmailContent => ({
  subject: 'Welcome to Next5',
  heading: `Welcome${firstName ? `, ${firstName}` : ''}`,
  body: [product === 'brand' ? 'Your Brand Studio is ready. Add your selfies and pick a style to get 3 free photos of you.' : 'Your Shop Studio is ready. Add a product and pick a look to get 3 free on-model photos.'],
  cta: { label: 'Continue setup', url: appUrl(`/start/${product}`) },
});

/** Shop has no plan on sale: its customers buy credits. */
export const trialNudgeEmail = (product: 'brand' | 'shop'): EmailContent =>
  product === 'brand'
    ? {
        subject: 'Want more videos?',
        heading: 'Keep going with Lifetime',
        body: [
          `You tried Next5 for free. Lifetime is ${formatUsd(LIFETIME.usdCents)}, and you pay once. It adds ${LIFETIME.includedCredits} credits, plus a hook, caption and hashtags for every video.`,
          `The credits last ${LIFETIME.validityMonths} months. There is no subscription.`,
        ],
        cta: { label: 'Get Lifetime', url: appUrl('/app/billing') },
      }
    : {
        subject: 'Liked your free photos?',
        heading: 'Make more product photos',
        body: [`Your free product photos are waiting. To make more, buy ${TOPUPS.topup_10.credits} credits for ${formatUsd(TOPUPS.topup_10.usdCents)}. They last ${TOPUPS.topup_10.validityMonths} months and nothing renews on its own.`],
        cta: { label: 'Buy credits', url: appUrl('/app/billing') },
      };

export const paymentReceiptEmail = (item: string, usdCents: number | null, reference: string): EmailContent => ({
  subject: `Receipt: ${item}`,
  heading: 'Payment received — thank you',
  body: [`${item}`, [usdCents !== null ? formatUsd(usdCents, { showCents: true }) : null, `reference ${reference}`].filter(Boolean).join(' · ')],
  cta: { label: 'Go to my workspace', url: appUrl('/app') },
});

export const requestReceivedEmail = (item: string): EmailContent => ({
  subject: `Request received: ${item}`,
  heading: 'You’re on the list',
  body: [`Thanks for choosing ${item}. Paid plans are opening to a small group first — we’ll email you within 24 hours to activate it.`, 'Nothing to pay today. Your free photos stay in your workspace.'],
  cta: { label: 'Go to my workspace', url: appUrl('/app') },
});

export const planActivatedEmail = (item: string): EmailContent => ({
  subject: `Activated: ${item}`,
  heading: 'Your plan is active',
  body: [`${item} is now active in your workspace. Your photos are ready to use.`],
  cta: { label: 'Create photos', url: appUrl('/app/create') },
});

export const batchReadyEmail = (batchName: string, ready: number, batchId: string): EmailContent => ({
  subject: `Your photos are ready: ${batchName}`,
  heading: `${ready} new photo${ready === 1 ? '' : 's'} ready`,
  body: [`“${batchName}” has finished. Review, redo anything that isn’t right (free, twice per photo) and download.`],
  cta: { label: 'View photos', url: appUrl(`/app/batches/${batchId}`) },
});

export const creditsGrantedEmail = (credits: number, nextDate: Date | null): EmailContent => ({
  subject: `${credits} new photos this month`,
  heading: 'Your monthly photos are here',
  body: [`${credits} photos were added to your workspace.${nextDate ? ` They’re available until ${formatShortDate(nextDate)}.` : ''}`],
  cta: { label: 'Create this month’s photos', url: appUrl('/app/create') },
});

/** Monthly plans are no longer sold, so this says what happens next and asks for nothing. */
export const renewalEmail = (planName: string, endsAt: Date, daysLeft: number): EmailContent => ({
  subject: daysLeft <= 1 ? 'Your Next5 plan ends tomorrow' : `Your Next5 plan ends on ${formatShortDate(endsAt)}`,
  heading: daysLeft <= 1 ? 'Your plan ends tomorrow' : `${daysLeft} days left on your plan`,
  body: [`${planName} ends on ${formatShortDate(endsAt)}. It does not renew and we will not charge you. Use this month’s credits before that day. Credits you bought on top stay in your account.`],
  cta: { label: 'Use my credits', url: appUrl('/app') },
});

export const planEndedEmail = (planName: string): EmailContent => ({
  subject: 'Your Next5 plan has ended',
  heading: 'Your plan has ended',
  body: [`${planName} ended today. You can download your library for 90 days. Credits you bought on top still work.`],
  cta: { label: 'Open Billing', url: appUrl('/app/billing') },
});

export const restockNudgeEmail = (newProducts: number): EmailContent => ({
  subject: `${newProducts} new product${newProducts === 1 ? '' : 's'} waiting for photos`,
  heading: 'New stock, no photos yet',
  body: [`You added ${newProducts} product${newProducts === 1 ? '' : 's'} this week. Create on-model photos for them in one batch.`],
  cta: { label: 'Create photos', url: appUrl('/app/create') },
});

export const dropReadyEmail = (count: number, names: string[], createQuery: string): EmailContent => ({
  subject: `Your drop is ready: ${count} product${count === 1 ? '' : 's'} to photograph`,
  heading: `${count} product${count === 1 ? '' : 's'} picked for this week`,
  body: [`We picked the products that need photos most: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''}.`, 'Check the list and create the photos in one click. Nothing is made until you say so.'],
  cta: { label: 'Review my drop', url: appUrl(`/app/create?${createQuery}`) },
});

/**
 * Weekly calendar delivery — never a reminder. It says "here is what we made you",
 * and it never mentions posts she missed (docs/business-studios/11-calendar-plan.md §2.2).
 */
/**
 * `awaiting` counts campaign days that are booked but still need footage from her. Without it a
 * scheduled campaign is invisible in the week's email, which is the week she most needs telling.
 */
export const postsReadyEmail = (
  count: number,
  firstHook: string | null,
  postedLastWeek: number,
  awaiting = 0,
): EmailContent => ({
  subject:
    count > 0
      ? `${count} post${count === 1 ? '' : 's'} ready for this week`
      : `${awaiting} day${awaiting === 1 ? '' : 's'} this week need${awaiting === 1 ? 's' : ''} your footage`,
  heading: count > 0 ? 'Your week is ready' : 'Your week is planned',
  body: [
    count > 0
      ? `${count} post${count === 1 ? ' is' : 's are'} waiting in your calendar, photo and words done.${firstHook ? ` First up: “${firstHook}”.` : ''}`
      : `Your campaign days are booked. ${awaiting} of them still need a photo or a clip from you.`,
    ...(count > 0 && awaiting > 0
      ? [`${awaiting} more campaign day${awaiting === 1 ? '' : 's'} still need your footage.`]
      : []),
    postedLastWeek > 0
      ? `You posted ${postedLastWeek} time${postedLastWeek === 1 ? '' : 's'} last week. Nice work.`
      : 'Open a post, save the photo, copy the caption. About twenty seconds each.',
  ],
  cta: { label: 'Open my calendar', url: appUrl('/app/brand/calendar') },
});

/** `thumbUrl`: the post's cover as an absolute link, or null when it has none yet. */
export type PostToApprove = { title: string; at: Date; thumbUrl: string | null };

/** "7:00 PM" in the user's time, from a getTimezoneOffset value. */
const localTime = (at: Date, offsetMin: number): string =>
  new Date(at.getTime() - offsetMin * 60_000).toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });

/**
 * The 8 am recap (Auto Slideshow): today's posts still waiting for approval. Planned posts never go out on their own,
 * so it says when the first one is due. The button opens the Calendar's list on today (`?view=list&day=`).
 */
export const approveTodayEmail = (workspaceId: string, day: string, posts: PostToApprove[], offsetMin: number): EmailContent => {
  const n = posts.length;
  const shown = posts.slice(0, 5);
  return {
    subject: `${n} post${n === 1 ? '' : 's'} need${n === 1 ? 's' : ''} your OK today`,
    heading: 'Approve today’s posts',
    body: [
      `${n} post${n === 1 ? ' is' : 's are'} set for today. ${n === 1 ? 'It will not' : 'They will not'} go out until you approve.`,
      `Approve before ${localTime(posts[0]!.at, offsetMin)} so the first one goes out on time.`,
    ],
    items: [
      ...shown.map((p) => ({ text: `${localTime(p.at, offsetMin)} · ${p.title}`, imageUrl: p.thumbUrl })),
      ...(n > shown.length ? [{ text: `And ${n - shown.length} more.`, imageUrl: null }] : []),
    ],
    cta: { label: `Approve & Publish (${n})`, url: appUrl(`/slideshow/${workspaceId}?view=list&day=${day}`) },
    footnote: 'We only email you on days with posts to approve. Turn this email off in Settings → Profile.',
    settingsUrl: appUrl(`/slideshow/${workspaceId}`),
  };
};
