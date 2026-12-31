import type { RealtorQuestionId } from '../../../types/business/me';
import { SOURCES } from './AttributionStep';
import { GOALS, INTENTS } from './IntentGoalsStep';

export type RealtorQuestion = { id: RealtorQuestionId; label: string; multi?: boolean; options: readonly { value: string; label: string }[] };

/** Asked one at a time while a realtor waits for a video. The ids are the fields PATCH /api/app/onboarding/step saves. */
export const REALTOR_QUESTIONS: readonly RealtorQuestion[] = [
  {
    id: 'role', label: 'What describes you best?', options: [
      { value: 'solo_realtor', label: 'Solo Realtor (1)' },
      { value: 'small_agency', label: 'Small Agency (2-5)' },
      { value: 'established_agency', label: 'Established Agency (>5)' },
      { value: 'marketing_agency', label: 'Marketing Agency' },
    ],
  },
  {
    id: 'listingCount', label: 'How many listings do you usually have?', options: [
      { value: '1_5', label: '1 to 5' },
      { value: '5_10', label: '5 to 10' },
      { value: '10_plus', label: 'More than 10' },
    ],
  },
  {
    id: 'postingFrequency', label: 'How often do you post on social media?', options: [
      { value: 'never', label: 'I don’t post yet' },
      { value: 'few_month', label: 'A few times a month' },
      { value: 'weekly', label: 'Once a week' },
      { value: 'few_week', label: 'A few times a week' },
      { value: 'daily', label: 'Every day' },
    ],
  },
  {
    id: 'contentStruggles', label: 'What’s hard about your content right now?', multi: true, options: [
      { value: 'no_time', label: 'No time to make content' },
      { value: 'no_ideas', label: 'I run out of ideas' },
      { value: 'camera_shy', label: 'I don’t like being on camera' },
      { value: 'low_views', label: 'My posts get few views' },
      { value: 'no_leads', label: 'Views don’t turn into leads' },
      { value: 'editing', label: 'Editing is hard' },
      { value: 'consistency', label: 'Hard to stay consistent' },
    ],
  },
  {
    id: 'contentExpectations', label: 'What do you want from Next5?', multi: true, options: [
      { value: 'more_attention', label: 'Get more attention' },
      { value: 'more_leads', label: 'Get more leads' },
      { value: 'more_listings', label: 'Win more listings' },
      { value: 'save_time', label: 'Save time' },
      { value: 'look_pro', label: 'Look more professional' },
      { value: 'stay_consistent', label: 'Post every day' },
    ],
  },
  { id: 'signupIntent', label: 'Why did you sign up?', options: INTENTS },
  { id: 'attribution', label: 'How did you hear about us?', multi: true, options: SOURCES },
  { id: 'goals', label: 'What do you expect from the platform?', multi: true, options: GOALS },
];

/** Reads the stored "workspaceId:questionId" list. Anything odd counts as empty. */
export const parseHandled = (stored: string | null | undefined): string[] => {
  try {
    const raw: unknown = JSON.parse(stored ?? '[]');
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
};

/** The questions still to ask: not answered on the server, not answered or skipped on this device. */
export const openQuestions = (ws: string, answered: readonly RealtorQuestionId[], handled: readonly string[]): RealtorQuestion[] =>
  REALTOR_QUESTIONS.filter(({ id }) => !answered.includes(id) && !handled.includes(`${ws}:${id}`));
