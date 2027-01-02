/**
 * UGC video offer for the marketing pages (US English, ~3rd-grade reading level).
 * Image paths must exist in public/images/manifest.json.
 */

const IMG = '/images/business';

export type UgcVideoExample = {
  poster: string;
  handle: string;
  /** On-screen caption, one short line per beat. */
  captions: readonly string[];
  duration: string;
};

export type UgcOffer = {
  eyebrow: string;
  title: string;
  sub: string;
  points: readonly string[];
  video: UgcVideoExample;
};

const SHARED_POINTS = [
  'Made for you. You only post them.',
  'Tall 9:16 for TikTok, Reels and Shorts.',
  'Captions on screen, so it works with the sound off.',
];

export const UGC: { brand: UgcOffer; shop: UgcOffer } = {
  brand: {
    eyebrow: 'Videos too',
    title: 'Short videos for Reels and TikTok. Made for you.',
    sub: 'Short videos are how new buyers and sellers find you. We make UGC videos for your page: a strong hook, a short script and captions on screen.',
    points: ['Hooks taken from real estate videos that already do well.', ...SHARED_POINTS],
    video: {
      poster: `${IMG}/us/realtor-video.png`,
      handle: 'your.name',
      captions: ['3 things buyers', 'check first', 'at a showing'],
      duration: '0:15',
    },
  },
  shop: {
    eyebrow: 'Videos too',
    title: 'UGC videos that sell your products.',
    sub: 'On TikTok Shop, people find products in videos. We make UGC videos for your best sellers: a strong hook, a short script and captions on screen.',
    points: ['Hooks taken from TikTok Shop videos that already sell.', ...SHARED_POINTS],
    video: {
      poster: `${IMG}/us/shop-video.png`,
      handle: 'your.shop',
      captions: ['The coat I wear', 'every single day', 'this fall'],
      duration: '0:12',
    },
  },
};

export const UGC_HOME = {
  eyebrow: 'Videos too',
  title: 'Plus UGC videos, made by our team.',
  sub: 'Short videos are how new people find you on TikTok and Reels. We make them for you.',
  points: [
    'Realtors get videos for their page. Sellers get videos of their products.',
    SHARED_POINTS[0]!,
  ],
};
