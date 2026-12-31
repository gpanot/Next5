// Shared by server and client: the settings of a Pro Video (Muse Video on reAPI, made from reference photos).
// Limits checked 2026-12-27 on reapi.ai/docs/muse-video: 1 to 9 photos, 10 s steps, 720p, always with sound.

export const PRO_PRESET = 'pro';

export const PRO_RATIOS = ['9:16', '16:9'] as const;
export type ProRatio = (typeof PRO_RATIOS)[number];
/** Where each format is posted. Shown in the app and by the chat connector (src/server/mcp/homeVideos.ts). */
export const PRO_RATIO_USE: Record<ProRatio, string> = { '9:16': 'Instagram, TikTok', '16:9': 'YouTube, LinkedIn' };

/** The shape of each format, in words. */
export const PRO_RATIO_SHAPE: Record<ProRatio, string> = { '9:16': 'Vertical 9:16', '16:9': 'Wide 16:9' };

/** The app and the chat connector both offer exactly these lengths. */
export const PRO_DURATIONS = [10, 20] as const;
export type ProDuration = (typeof PRO_DURATIONS)[number];

/** What one video costs. The app, the chat connector and the charge itself all read it here. */
export const PRO_CREDITS: Record<ProDuration, number> = { 10: 1, 20: 2 };
/** The cheapest video: with less than this, nothing can be made. */
export const PRO_MIN_CREDITS = Math.min(...Object.values(PRO_CREDITS));
export const creditsLabel = (credits: number): string => `${credits} credit${credits === 1 ? '' : 's'}`;
/** "1 credit for 10 seconds, 2 credits for 20 seconds" */
export const PRO_PRICE_LINE = PRO_DURATIONS.map((d) => `${creditsLabel(PRO_CREDITS[d])} for ${d} seconds`).join(', ');

/** Our own prompt: prompt 1 in the app until she writes her own. Videos asked for in a chat (Claude, ChatGPT) always use it. */
export const PRO_DEFAULT_PROMPT = 'Create a cinematic tour video with these real estate images. Use accelerated camera fly-through effect between shots. '
  + 'Add animations (trees moving naturally, water moving, fan rotating, etc.) to make the video more real. Music for real estate tour.';
/** Our prompt until 2026-12-31. A saved copy of it was never her own text, so it gives way to the current one. */
export const PRO_OLD_DEFAULT_PROMPT = 'Create a cinematic tour video with these real estate images. Each shot feels like viewing it live.';
export const PRO_PROMPT_MAX = 2_000;
/** Prompts she can keep, one per small tab. */
export const PRO_PROMPT_SLOTS = 5;

/** Every photo stays on screen at least this long. */
export const MIN_SECONDS_PER_PHOTO = 2;
/** Muse Video takes at most 9 reference photos. */
const MODEL_MAX_PHOTOS = 9;
export const PRO_MIN_PHOTOS = 2;

/** 10 s holds 5 photos, 20 s holds 9 (the model's own limit comes before the 2 s rule). */
export const maxProPhotos = (duration: ProDuration): number => Math.min(MODEL_MAX_PHOTOS, Math.floor(duration / MIN_SECONDS_PER_PHOTO));

export const isProRatio = (v: unknown): v is ProRatio => PRO_RATIOS.includes(v as ProRatio);
export const isProDuration = (v: unknown): v is ProDuration => PRO_DURATIONS.includes(v as ProDuration);
