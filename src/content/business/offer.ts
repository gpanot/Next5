/**
 * Offer copy for /, /brand and /shop (US English, ~3rd-grade reading level).
 * Claims policy (docs/business-studios/README.md D10): "built to" wording until beta data exists; no invented
 * numbers, no fake testimonials.
 */

import { PROMISE } from '../../config/promise';
import type { ScoreDetailsDto } from '../../types/business/batches';

const IMG = '/images/business';

export type PlatformId = 'tiktok' | 'instagram' | 'facebook' | 'linkedin' | 'youtube';
/** Where a "paste your link" import can bring things in from. */
export type ImportSourceId = 'zillow' | 'tiktok_shop';
export type ChatGptRow = { topic: string; chatgpt: string; next5: string };
export type ExamplePost = { image: string; before?: string; score: number; details: ScoreDetailsDto; hook: string; caption: string; hashtags: string[]; description?: string };
export type Testimonial = {
  id: string;
  name: string;
  role: string;
  city: string;
  quote: string;
  result: { label: string; before: string; after: string } | null;
  /** Only verified, permission-given stories render in production. */
  verified: boolean;
};

type ProductOffer = {
  platforms: readonly PlatformId[];
  sources: readonly ImportSourceId[];
  hero: { eyebrow: string; title: string; sub: string; cta: string; note: string };
  example: ExamplePost;
  chatgpt: { title: string; sub: string; rows: readonly ChatGptRow[] };
  testimonials: readonly Testimonial[];
  promiseMatch: string;
};

const PROMISE_FEED = `Post ${PROMISE.postsRequired} Next5 photos in ${PROMISE.windowDays} days. If they don’t beat your last ${PROMISE.postsRequired} posts, we give you ${PROMISE.freeCredits} free credits.`;

export const OFFER_SHARED = {
  promiseFeedTitle: `Beat your feed, or get ${PROMISE.freeCredits} free credits`,
  promiseFeed: PROMISE_FEED,
  promiseFeedHow: `You check it in your own Instagram or TikTok stats, then email us at ${PROMISE.email}.`,
  testimonialsTitle: 'What our first members say',
  testimonialsPlaceholderNote: 'Example story — replace with real member feedback before launch.',
};

export const OFFER: { brand: ProductOffer; shop: ProductOffer } = {
  brand: {
    platforms: ['instagram', 'facebook', 'tiktok'],
    sources: ['zillow'],
    hero: {
      eyebrow: 'For real estate agents',
      title: 'Your month of posts, done in 10 minutes.',
      sub: 'New photos of you, even inside your real listings, already placed on the days you post. Plus UGC videos made by our team. We write the hook, caption and hashtags too. No photo shoot.',
      cta: 'Start free: get 3 photos',
      note: 'No card needed. Takes about 5 minutes.',
    },
    example: {
      image: `${IMG}/us/realtor-hero.png`,
      score: 88,
      details: { version: 1, criteria: { stop: 9, subject: 9, thumbnail: 8, light: 9, fresh: 8, real: 9 }, tip: 'Post it Tuesday evening with a question in the first line.', bestFor: 'feed' },
      hook: 'The one thing buyers notice first in a home',
      caption: 'It’s not the kitchen. It’s the light. I help my clients find homes that feel bright all day. Want my list of sunny homes this month? Send me a message.',
      hashtags: ['#realtor', '#homebuying', '#dreamhome', '#newlisting', '#realestatetips', '#realtorlife'],
    },
    chatgpt: {
      title: 'Why not just use ChatGPT?',
      sub: 'You can try. Here is what happens when you post every week.',
      rows: [
        { topic: 'Your face', chatgpt: 'Changes a little in every photo. People notice.', next5: 'Looks like you in every photo, every month.' },
        { topic: 'Your time', chatgpt: 'Write a prompt, wait, fix it, try again. One photo at a time.', next5: 'Your month of photos in every size, in one click.' },
        { topic: 'What to post', chatgpt: 'You still have to think of the post.', next5: 'Hook, caption and hashtags written for each photo.' },
        { topic: 'When to post', chatgpt: 'You decide, every single time.', next5: 'Your month is already planned, on the days you pick.' },
        { topic: 'Trends', chatgpt: 'You guess what is popular.', next5: 'New trend themes every month, made for your job.' },
        { topic: 'Will it work?', chatgpt: 'No way to know before you post.', next5: 'A Scroll-Stop Score and a tip for every photo.' },
        { topic: 'Your brand', chatgpt: 'A new look every time.', next5: 'Your style keeps the same place, colors and look.' },
        { topic: 'Videos', chatgpt: 'Won’t make your Reels and TikToks.', next5: 'UGC videos made for you.' },
      ],
    },
    testimonials: [
      { id: 'brand-example-1', name: 'Jenna', role: 'Realtor', city: 'Austin, TX', quote: 'I used to post the same photo for months. Now I post three times a week and it takes me ten minutes.', result: { label: 'Average likes', before: '38', after: '71' }, verified: false },
      { id: 'brand-example-2', name: 'Maria', role: 'Realtor', city: 'Phoenix, AZ', quote: 'My open house posts show me inside the real home. The captions sound like me. I just pick one and paste.', result: null, verified: false },
      { id: 'brand-example-3', name: 'Tasha', role: 'Real estate team lead', city: 'Tampa, FL', quote: 'The videos changed my page. New buyers tell me they found me on Reels.', result: { label: 'Buyer messages a month', before: '9', after: '17' }, verified: false },
    ],
    promiseMatch: 'If a photo doesn’t look like you, we redo it free. Two times per photo.',
  },
  shop: {
    platforms: ['tiktok', 'instagram', 'facebook'],
    sources: ['tiktok_shop'],
    hero: {
      eyebrow: 'For TikTok Shop sellers',
      title: 'Your new drops, photographed every week.',
      sub: 'Paste your TikTok Shop link. We bring in your products and make listing-ready photos worn by a model, in your shop’s style. Plus UGC videos made by our team. The description and hashtags are written for you.',
      cta: 'Paste my shop link: 3 free photos',
      note: 'No card needed. We photograph your best seller for free.',
    },
    example: {
      image: `${IMG}/us/shop-dress-after.png`,
      before: `${IMG}/shop/slider/dress-before.png`,
      score: 91,
      details: { version: 1, criteria: { stop: 9, subject: 10, thumbnail: 9, light: 9, fresh: 9, real: 9 }, tip: 'Use it as your first listing photo and your video cover.', bestFor: 'listing' },
      hook: 'The green dress you will wear all summer',
      caption: 'Soft, light and easy to move in. Wear it to brunch or dress it up for dinner. Tap to shop before your size is gone.',
      hashtags: ['#newarrivals', '#slipdress', '#summerstyle', '#ootd', '#tiktokshop', '#tiktokmademebuyit'],
      description: 'A soft sage green slip dress for warm days.\n• Light and easy to move in\n• Dress it up or down\n• Pairs with sandals or heels',
    },
    chatgpt: {
      title: 'Why not just use ChatGPT?',
      sub: 'You can make one photo. Here is what happens when you list 30 new products a week.',
      rows: [
        { topic: 'Your product', chatgpt: 'Often changes the color, print or length. Buyers return it.', next5: 'Keeps your real product. Checked side by side, with free redos.' },
        { topic: 'Your time', chatgpt: 'Download each product photo, write prompts, fix crops.', next5: 'Your store comes in by link. A whole drop in one click.' },
        { topic: 'Upload order', chatgpt: 'You sort and rename every file.', next5: 'Listing packs in TikTok’s upload order, with a video cover.' },
        { topic: 'Listings', chatgpt: 'You still write every description.', next5: 'Hook, product description and hashtags for every photo.' },
        { topic: 'Your brand', chatgpt: 'A new model and a new look every time.', next5: 'Same models and same shop look on every product.' },
        { topic: 'Will it sell?', chatgpt: 'No way to know before you post.', next5: 'A Scroll-Stop Score and a tip for every photo.' },
        { topic: 'Platform rules', chatgpt: 'No AI label in the file.', next5: 'AI label built into every file, the way TikTok asks.' },
        { topic: 'Videos', chatgpt: 'Won’t make the videos that sell on TikTok Shop.', next5: 'UGC videos of your products, made for you.' },
      ],
    },
    testimonials: [
      { id: 'shop-example-1', name: 'Ashley', role: 'TikTok Shop seller, women’s clothing', city: 'Dallas, TX', quote: 'I used to shoot in the mirror at night. Now my new stock is listed the same morning.', result: { label: 'Listings posted a week', before: '8', after: '30' }, verified: false },
      { id: 'shop-example-2', name: 'Priya', role: 'TikTok Shop boutique', city: 'Atlanta, GA', quote: 'The dress looks exactly like mine. And the videos finally get my products seen.', result: { label: 'Average views per video', before: '420', after: '1,100' }, verified: false },
      { id: 'shop-example-3', name: 'Carmen', role: 'TikTok Shop bag seller', city: 'Miami, FL', quote: 'The descriptions save me an hour a day.', result: null, verified: false },
    ],
    promiseMatch: 'If a photo doesn’t match your product, we redo it free. Two times per photo.',
  },
};
