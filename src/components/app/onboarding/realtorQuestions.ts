import type { RealtorQuestionId } from '../../../types/business/me';

export type RealtorQuestion = { id: RealtorQuestionId; label: string; /** Saved as a list, though she picks one. */ list?: boolean; options: readonly { value: string; label: string }[] };

/** Asked one at a time while a realtor waits for her photos or a video. The ids are the fields PATCH /api/app/onboarding/step saves. */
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
    id: 'contentStruggles', label: 'What’s hard about your content right now?', list: true, options: [
      { value: 'no_time', label: 'No time to make content' },
      { value: 'no_ideas', label: 'I run out of ideas' },
      { value: 'camera_shy', label: 'I don’t like being on camera' },
      { value: 'low_views', label: 'My posts get few views' },
      { value: 'no_leads', label: 'Views don’t turn into leads' },
      { value: 'editing', label: 'Editing is hard' },
      { value: 'consistency', label: 'Hard to stay consistent' },
    ],
  },
];

/** The pop-up as steps: the email (done at sign-up), the questions, then "Your video" when it opens next. */
export const wizardSteps = (videoNext: boolean): number => 1 + REALTOR_QUESTIONS.length + (videoNext ? 1 : 0);
/** Every step of the pop-up has this size, so it does not jump from one to the next. It fits the tallest: the last question on phones, "Your video" above. */
export const WIZARD_SIZE = 'min-h-[536px] max-h-[90dvh] overflow-y-auto sm:min-h-[448px]';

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
