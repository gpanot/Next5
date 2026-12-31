'use client';

import { X } from 'lucide-react';
import { useState } from 'react';
import { track } from '../../../../lib/analytics';
import { apiFetch } from '../../../../lib/apiClient';
import { waitQuestionsStore } from '../../../../lib/localStore';
import type { RealtorQuestionId } from '../../../../types/business/me';
import { AppButton } from '../../../ui/AppButton';
import { ChipGroup } from '../../../ui/Chip';
import { REALTOR_QUESTIONS, openQuestions, parseHandled, type RealtorQuestion } from '../../onboarding/realtorQuestions';
import { useWorkspace } from '../../shell/WorkspaceProvider';

const mark = (keys: readonly string[]): void =>
  waitQuestionsStore.set(JSON.stringify([...new Set([...parseHandled(waitQuestionsStore.get()), ...keys])]));
const unmark = (key: string): void =>
  waitQuestionsStore.set(JSON.stringify(parseHandled(waitQuestionsStore.get()).filter((k) => k !== key)));

/** Moves on at once and saves behind. An answer that did not arrive is simply asked again. */
const save = async (ws: string, id: RealtorQuestionId, value: string | string[]): Promise<void> => {
  const key = `${ws}:${id}`;
  mark([key]);
  try {
    await apiFetch('/api/app/onboarding/step', { method: 'PATCH', json: { product: 'brand', step: 9, [id]: value } });
    track('wait_question_answered', { question: id });
  } catch {
    unmark(key);
  }
};

type QuestionProps = { question: RealtorQuestion; onAnswer: (value: string | string[]) => void; onSkip: () => void };

/** One tap answers a single choice. Several choices wait for "Next". */
const Question = ({ question, onAnswer, onSkip }: QuestionProps) => {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <>
      <p className="text-[17px] font-semibold text-app-ink">
        {question.label}{question.multi && <span className="text-[14px] font-normal text-app-muted"> (pick all that apply)</span>}
      </p>
      {question.multi
        ? <ChipGroup options={question.options} value={picked} onChange={(v) => setPicked(v as string[])} multi />
        : <ChipGroup options={question.options} value="" onChange={(v) => onAnswer(String(v))} />}
      <div className="flex items-center gap-2">
        {question.multi && <AppButton disabled={picked.length === 0} onClick={() => onAnswer(picked)}>Next</AppButton>}
        <AppButton variant="ghost" onClick={onSkip}>Skip</AppButton>
      </div>
    </>
  );
};

/** Realtors: the sign-up questions, one at a time, once a home is being imported or a video is being made. It stays until she is done, even if the wait ends first. */
export const WaitQuestions = ({ making }: { making: boolean }) => {
  const workspace = useWorkspace().me?.workspace;
  const stored = waitQuestionsStore.useValue();
  const [started, setStarted] = useState(making);
  if (making && !started) setStarted(true);
  if (!started || !workspace?.answeredQuestions || stored === undefined) return null;

  const ws = workspace.id;
  const open = openQuestions(ws, workspace.answeredQuestions, parseHandled(stored));
  const question = open[0];
  if (!question) return null;
  const skip = (ids: readonly RealtorQuestionId[]) => {
    mark(ids.map((id) => `${ws}:${id}`));
    ids.forEach((id) => track('wait_question_skipped', { question: id }));
  };

  return (
    <section aria-label="A few quick questions" className="flex flex-col gap-4 rounded-2xl border border-app-line bg-app-panel p-5 shadow-sm sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-app-muted">While you wait · {REALTOR_QUESTIONS.length - open.length + 1} of {REALTOR_QUESTIONS.length}</p>
        <button type="button" aria-label="Close the questions" onClick={() => skip(open.map((q) => q.id))} className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-xl text-app-muted transition-colors duration-200 hover:bg-app-sunken hover:text-app-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent">
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>
      <Question key={question.id} question={question} onAnswer={(value) => void save(ws, question.id, value)} onSkip={() => skip([question.id])} />
    </section>
  );
};
