'use client';

import { useState } from 'react';
import { track } from '../../../../lib/analytics';
import { apiFetch } from '../../../../lib/apiClient';
import { waitQuestionsStore } from '../../../../lib/localStore';
import type { RealtorQuestionId } from '../../../../types/business/me';
import { ChipGroup } from '../../../ui/Chip';
import { Dialog } from '../../../ui/Dialog';
import { StepBar } from '../../../ui/StepBar';
import { REALTOR_QUESTIONS, WIZARD_SIZE, openQuestions, parseHandled, wizardSteps } from '../../onboarding/realtorQuestions';
import { useWorkspace } from '../../shell/WorkspaceProvider';

const mark = (key: string): void =>
  waitQuestionsStore.set(JSON.stringify([...new Set([...parseHandled(waitQuestionsStore.get()), key])]));
const unmark = (key: string): void =>
  waitQuestionsStore.set(JSON.stringify(parseHandled(waitQuestionsStore.get()).filter((k) => k !== key)));

/** Saves behind her back. An answer that did not arrive is asked again on the next visit. */
const save = async (key: string, id: RealtorQuestionId, value: string | string[]): Promise<void> => {
  mark(key);
  try {
    await apiFetch('/api/app/onboarding/step', { method: 'PATCH', json: { product: 'brand', step: 9, [id]: value } });
    track('wait_question_answered', { question: id });
  } catch {
    unmark(key);
  }
};

type Props = {
  /** A home is being imported or a video is being made. */
  waiting: boolean;
  /** She answered the last question. Given only when the video options come next: they are the last step. */
  onDone?: () => void;
};

/**
 * Realtors: the sign-up questions in a pop-up, one at a time. One tap answers and moves on. There is no way around them,
 * and they stay until the last one, even if the wait ends first.
 */
export const WaitQuestions = ({ waiting, onDone }: Props) => {
  const workspace = useWorkspace().me?.workspace;
  const stored = waitQuestionsStore.useValue();
  const [started, setStarted] = useState(waiting);
  // Kept apart from the stored list: a failed save must not hold her in the pop-up.
  const [answered, setAnswered] = useState<string[]>([]);
  if (waiting && !started) setStarted(true);
  if (!started || !workspace?.answeredQuestions || stored === undefined) return null;

  const ws = workspace.id;
  const open = openQuestions(ws, workspace.answeredQuestions, [...parseHandled(stored), ...answered]);
  const question = open[0];
  if (!question) return null;

  const answer = (value: string) => {
    const key = `${ws}:${question.id}`;
    setAnswered((keys) => [...keys, key]);
    void save(key, question.id, question.list ? [value] : value);
    if (open.length === 1) onDone?.();
  };

  const total = wizardSteps(onDone !== undefined);
  // The email was step 1.
  const current = REALTOR_QUESTIONS.length - open.length + 2;
  return (
    <Dialog open top={<StepBar current={current} total={total} />} title={question.label} description={`Step ${current} of ${total}`} className={WIZARD_SIZE}>
      <ChipGroup key={question.id} options={question.options} value="" onChange={(v) => answer(String(v))} />
    </Dialog>
  );
};
