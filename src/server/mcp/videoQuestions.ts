// server-only — never import from a 'use client' file.
// The questions asked before a home video, in order. Every answer is one of our options, never free text.
// Options come from src/lib/proVideo.ts, so chat and app always offer the same.

import {
  PRO_CREDITS, PRO_DURATIONS, PRO_QUALITIES, PRO_QUALITY_LABEL, PRO_RATIOS, PRO_RATIO_SHAPE, PRO_RATIO_USE,
  isProDuration, isProQuality, isProRatio, type ProDuration, type ProQuality, type ProRatio,
} from '../../lib/proVideo';

export type VideoAnswers = { represents?: boolean; duration?: ProDuration; aspect?: ProRatio; quality?: ProQuality };
export type StepKey = keyof VideoAnswers;
type Option = { value: string; title: string; subtitle?: string };
type Step = { key: StepKey; question: string; options: readonly Option[] };

const credits = `${PRO_CREDITS} credit${PRO_CREDITS === 1 ? '' : 's'}`;

const STEPS: readonly Step[] = [
  { key: 'represents', question: 'Do you represent this home, as its agent or owner?', options: [{ value: 'yes', title: 'Yes, I represent it' }, { value: 'no', title: "No, I don't" }] },
  { key: 'duration', question: 'How long should the video be?', options: PRO_DURATIONS.map((d) => ({ value: String(d), title: `${d} seconds` })) },
  { key: 'aspect', question: 'Which format do you want?', options: PRO_RATIOS.map((r) => ({ value: r, title: `For ${PRO_RATIO_USE[r].replace(', ', ' and ')}`, subtitle: PRO_RATIO_SHAPE[r] })) },
  { key: 'quality', question: 'Select the quality', options: PRO_QUALITIES.map((q) => ({ value: q, title: `${PRO_QUALITY_LABEL[q]} (${credits})` })) },
];

/** A home already in Next5 was confirmed when it was added, so only a Zillow link gets the first question. */
export const stepsFor = (askRepresents: boolean): readonly Step[] => (askRepresents ? STEPS : STEPS.slice(1));
export const REPRESENTS_STEP = STEPS[0]!;

export const nextStep = (steps: readonly Step[], answers: VideoAnswers): Step | undefined => steps.find((s) => answers[s.key] === undefined);

/** One answer as sent by the chat app, checked against our options. Null when it is not one of them. */
export const parseAnswer = (key: StepKey, value: unknown): VideoAnswers | null => {
  if (key === 'represents') return value === 'yes' ? { represents: true } : value === 'no' ? { represents: false } : null;
  if (key === 'duration') return isProDuration(Number(value)) ? { duration: Number(value) as ProDuration } : null;
  if (key === 'aspect') return isProRatio(value) ? { aspect: value } : null;
  return isProQuality(value) ? { quality: value } : null;
};

const preselected = (step: Step, suggested: VideoAnswers): string | undefined => {
  if (step.key === 'represents') return undefined;
  const wanted = suggested[step.key];
  return wanted === undefined ? step.options[0]!.value : String(wanted);
};

/** The step as a form Claude draws: a list of our options, with no free text. `suggested` is preselected. */
export const stepForm = (step: Step, suggested: VideoAnswers) => {
  const preset = preselected(step, suggested);
  return {
    type: 'object' as const,
    properties: {
      [step.key]: {
        type: 'string' as const,
        title: step.question,
        // A form option has one line of text, so the subtitle goes in brackets.
        oneOf: step.options.map((o) => ({ const: o.value, title: o.subtitle ? `${o.title} (${o.subtitle})` : o.title })),
        ...(preset ? { default: preset } : {}),
      },
    },
    required: [step.key],
  };
};

const ARGUMENT: Record<StepKey, string> = { represents: 'represents_home', duration: 'length_seconds', aspect: 'format', quality: 'quality' };

/** The same questions for a chat app that cannot show our forms: it asks them in words. */
export const questionsAsText = (steps: readonly Step[], last: VideoAnswers | null) =>
  steps.map((s, i) => ({
    step: `${i + 1} of ${steps.length}`, question: s.question, answer_goes_in: ARGUMENT[s.key],
    options: s.options.map(({ value, title, subtitle }) => ({ title, ...(subtitle ? { subtitle } : {}), value })),
    ...(last?.[s.key] === undefined ? {} : { last_choice: String(last[s.key]) }),
  }));
