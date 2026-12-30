// server-only — never import from a 'use client' file.
// The questions asked before a home video, in order. Every answer is one of our options, never free text.
// Options come from src/lib/proVideo.ts, so chat and app always offer the same.

import {
  PRO_CREDITS, PRO_DURATIONS, PRO_QUALITIES, PRO_QUALITY_LABEL, PRO_RATIOS, PRO_RATIO_SHAPE, PRO_RATIO_USE,
  type ProDuration, type ProQuality, type ProRatio,
} from '../../lib/proVideo';
import type { CardOption, CardQuestion } from '../../lib/videoCard';

export type VideoAnswers = { represents?: boolean; duration?: ProDuration; aspect?: ProRatio; quality?: ProQuality };
type StepKey = keyof VideoAnswers;
type Step = { key: StepKey; question: string; argument: string; options: CardOption[] };

const credits = `${PRO_CREDITS} credit${PRO_CREDITS === 1 ? '' : 's'}`;

const STEPS: readonly Step[] = [
  {
    key: 'represents', argument: 'represents_home', question: 'Do you represent this home, as its agent or owner?',
    options: [{ value: true, title: 'Yes, I represent it' }, { value: false, title: "No, I don't" }],
  },
  { key: 'duration', argument: 'length_seconds', question: 'How long should the video be?', options: PRO_DURATIONS.map((d) => ({ value: d, title: `${d} seconds` })) },
  {
    key: 'aspect', argument: 'format', question: 'Which format do you want?',
    options: PRO_RATIOS.map((r) => ({ value: r, title: `For ${PRO_RATIO_USE[r].replace(', ', ' and ')}`, subtitle: PRO_RATIO_SHAPE[r] })),
  },
  { key: 'quality', argument: 'quality', question: 'Select the quality', options: PRO_QUALITIES.map((q) => ({ value: q, title: `${PRO_QUALITY_LABEL[q]} (${credits})` })) },
];

/** A home already in Next5 was confirmed when it was added, so only a Zillow link gets the first question. */
const stepsFor = (askRepresents: boolean): readonly Step[] => (askRepresents ? STEPS : STEPS.slice(1));

export const allAnswered = (askRepresents: boolean, answers: VideoAnswers): boolean =>
  stepsFor(askRepresents).every((s) => answers[s.key] !== undefined);

/** The questions as our card shows them, or as a chat app without cards asks them in words. */
export const questionsFor = (askRepresents: boolean, last: VideoAnswers | null): CardQuestion[] =>
  stepsFor(askRepresents).map(({ key, argument, question, options }) => ({
    question, answer_goes_in: argument, options, ...(last?.[key] === undefined ? {} : { last_choice: last[key] }),
  }));
