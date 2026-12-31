// Plays the Next5 server for the card preview. Nothing is made and no credit is used.

import type { CardData, CardQuestion, CardQuestions } from '../../../lib/videoCard';

export const CASES = {
  normal: 'Normal',
  ownPhotos: 'Own photos',
  noCredits: 'No credits',
  slowZillow: 'Slow Zillow',
  failed: 'Video fails',
  error: 'Server error',
  reopened: 'Chat opened again',
  late: 'Takes longer',
} as const;
export type Case = keyof typeof CASES;

const HOME = '3400 Fieldwood Dr SE Smyrna GA 30080';
const POLLS_UNTIL_DONE = 2;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));


export const createSampleServer = (sample: Case, questions: CardQuestion[]) => {
  let paid = sample !== 'noCredits';
  let photosReady = sample !== 'slowZillow';
  // A chat opened again finds a video started 2 minutes ago, or 4 when it takes longer than usual.
  let startedAt = sample === 'reopened' ? Date.now() - 125_000 : sample === 'late' ? Date.now() - 245_000 : 0;
  let polls = 0;
  const saved = new Set<string>();

  const making = (): CardData => ({ status: 'making', video_id: 'sample', home: HOME, average_minutes: 3, seconds_so_far: Math.round((Date.now() - startedAt) / 1000) });

  const first: CardQuestions = {
    status: 'questions', home: HOME, can_pay: paid, billing_url: `${window.location.origin}/app/brand/billing`, questions, continue_token: 'sample',
    ...(sample === 'ownPhotos' ? { add_photos: true } : {}),
  };

  const makeVideo = async (): Promise<CardData> => {
    await pause(1_500);
    if (sample === 'error') throw new Error('Next5 had a problem doing that. Try again in a moment.');
    if (!photosReady) {
      photosReady = true;
      return { status: 'loading_photos', home: HOME, continue_token: 'sample' };
    }
    startedAt = Date.now();
    return making();
  };

  const getVideo = async (args: Record<string, unknown>): Promise<CardData> => {
    await pause(300);
    if (!args.video_id) return startedAt ? making() : { status: 'not_started', can_pay: paid };
    if (sample === 'late' || ++polls < POLLS_UNTIL_DONE) return making();
    if (sample === 'failed') return { status: 'failed', message: 'This video could not be made.' };
    return { status: 'ready', video_id: 'sample', home: HOME, home_url: `${window.location.origin}/app/brand`, download_url: 'https://example.com/download' };
  };

  /** No upload address here, so the card sends the photos through the chat app. They are only counted. */
  const photoStep = (): CardData => ({
    status: 'photos', home: HOME, have: saved.size, min: 2, max: 60, home_url: `${window.location.origin}/app/brand`,
    upload_url: '', upload_token: 'sample', continue_token: 'sample',
  });

  const savePhoto = async (args: Record<string, unknown>) => {
    await pause(400);
    saved.add(String(args.photo));
    return { status: 'saved' as const };
  };

  const call = async (name: string, args: Record<string, unknown>) => {
    if (name === 'make_home_video') return makeVideo();
    if (name === 'open_photo_step') return photoStep();
    return name === 'send_photo' ? savePhoto(args) : getVideo(args);
  };

  return {
    first,
    call,
    /** Opening the billing page stands for buying credits. */
    opened: () => { paid = true; },
  };
};
