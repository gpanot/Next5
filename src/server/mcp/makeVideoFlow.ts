// server-only — never import from a 'use client' file.
// make_home_video, from the question to the video: our questions one by one, then the video starts. No extra confirmation.
// Claude shows them as forms (MCP 2026-07-28, "input_required"). Other chat apps get them as text to ask in words.

import {
  CLIENT_CAPABILITIES_META_KEY, inputRequired, inputResponse, type CallToolResult, type ClientCapabilities, type InputRequiredResult, type ServerContext,
} from '@modelcontextprotocol/server';
import { HttpError } from '../http';
import { addHomeByAddress, billingUrl, startHomeVideo, videoBasics, type HomeTarget } from './homeVideos';
import type { McpCaller } from './oauthStore';
import { failure, ok } from './toolResult';
import { REPRESENTS_STEP, nextStep, parseAnswer, questionsAsText, stepForm, stepsFor, type StepKey, type VideoAnswers } from './videoQuestions';
import type { VideoState, VideoTokens } from './videoTokens';

type ToolAnswer = CallToolResult | InputRequiredResult;
export type Chat = { caller: McpCaller; tokens: VideoTokens; ctx: ServerContext };
export type MakeVideoArgs = { zillowUrl?: string; homeId?: string; style?: string; continueToken?: string; answers: VideoAnswers };
type Basics = Awaited<ReturnType<typeof videoBasics>>;

const NOT_THEIRS = 'Next5 only makes videos of homes the user represents, as agent or owner. Nothing was made and nothing was charged.';
const CLOSED = 'The user closed the question. Nothing was made and nothing was charged.';

/** Which requests this chat app can show, as it says on every call. An empty `elicitation` means forms. */
const canShow = (ctx: ServerContext) => {
  const envelope = ctx.mcpReq.envelope as { [CLIENT_CAPABILITIES_META_KEY]?: ClientCapabilities } | undefined;
  const asks = envelope?.[CLIENT_CAPABILITIES_META_KEY]?.elicitation;
  return { form: Boolean(asks && (asks.form || !asks.url)), url: Boolean(asks?.url) };
};

const guarded = async (fn: () => Promise<ToolAnswer>): Promise<ToolAnswer> => {
  try {
    return await fn();
  } catch (err) {
    return failure(err);
  }
};

const isLink = (state: VideoState) => 'zillowUrl' in state.target;

/** All answered: start the video. When Zillow is slow, the chat app calls again with the answers it already has. */
const start = async (chat: Chat, state: VideoState): Promise<ToolAnswer> => {
  const { duration, aspect } = state.answers;
  if (!duration || !aspect) throw new HttpError(400, 'answers_missing', 'Some answers are missing. Call make_home_video again from the start.');
  const result = await startHomeVideo(chat.caller, { target: state.target, style: state.style, askedAt: state.askedAt, duration, aspect });
  if (result.status !== 'loading') return ok(result);
  return ok({
    ...result, status: 'loading_photos', continue_token: await chat.tokens.mint({ ...state, kind: 'ready' }, chat.ctx),
    next_step: 'The photos are still coming from Zillow. Wait about 15 seconds, then call make_home_video with only this continue_token. Do not ask the user anything again.',
  });
};

const askInWords = async (chat: Chat, state: VideoState, basics: Basics, note = ''): Promise<ToolAnswer> => ok({
  status: 'questions', home: basics.home, questions: questionsAsText(stepsFor(isLink(state)), basics.last),
  continue_token: await chat.tokens.mint({ ...state, kind: 'chat', answers: {} }, chat.ctx),
  next_step: `${note}Ask the user these questions with exactly these options and no other. Show each title first, then its subtitle. Offer last_choice when there is one. `
    + 'Then call make_home_video with continue_token and every answer. That starts the video, so do not ask for a final confirmation.',
});

const askForm = async (chat: Chat, state: VideoState, basics: Basics, suggested: VideoAnswers): Promise<ToolAnswer> => {
  const steps = stepsFor(isLink(state));
  const step = nextStep(steps, state.answers);
  if (!step) return start(chat, state);
  return inputRequired({
    inputRequests: {
      [step.key]: inputRequired.elicit({ message: `${basics.home}. Step ${steps.indexOf(step) + 1} of ${steps.length}.`, requestedSchema: stepForm(step, suggested) }),
    },
    requestState: await chat.tokens.mint({ ...state, kind: 'form' }, chat.ctx),
  });
};

/** No credits: opens the billing page from the chat, or gives its link. */
const sendToBilling = async (chat: Chat, state: VideoState): Promise<ToolAnswer> => {
  if (!canShow(chat.ctx).url || state.kind === 'billing') {
    throw new HttpError(402, 'insufficient_credits', `No credits left. Give the user this link to buy credits, then make the video when they say it is done: ${billingUrl()}`);
  }
  return inputRequired({
    inputRequests: { billing: inputRequired.elicitUrl({ message: 'You have no credits left. Buy credits in Next5, then ask for your video again.', url: billingUrl() }) },
    requestState: await chat.tokens.mint({ ...state, kind: 'billing' }, chat.ctx),
  });
};

const ask = async (chat: Chat, state: VideoState, suggested: VideoAnswers): Promise<ToolAnswer> => {
  const basics = await videoBasics(chat.caller, state.target);
  if (!basics.canPay) return sendToBilling(chat, state);
  if (!canShow(chat.ctx).form) return askInWords(chat, state, basics);
  return askForm(chat, state, basics, { ...basics.last, ...suggested });
};

/** The answer to the form we showed last. Null when the user (or the chat app) closed it. */
const readForm = (ctx: ServerContext, key: StepKey): { action: string; answer: VideoAnswers | null } => {
  const view = inputResponse(ctx.mcpReq.inputResponses, key);
  if (view.kind !== 'elicit') return { action: 'missing', answer: null };
  return { action: view.action, answer: view.action === 'accept' ? parseAnswer(key, view.content?.[key]) : null };
};

const onFormAnswer = async (chat: Chat, state: VideoState, suggested: VideoAnswers): Promise<ToolAnswer> => {
  const step = nextStep(stepsFor(isLink(state)), state.answers);
  if (!step) return start(chat, state);
  const { action, answer } = readForm(chat.ctx, step.key);
  if (action === 'decline') return ok({ status: 'closed', message: CLOSED });
  // "cancel" also means the form ran out of time or could not be shown, so the questions can still be asked in words.
  if (action === 'cancel') return askInWords(chat, state, await videoBasics(chat.caller, state.target), 'The question was not answered and nothing was made. If the user still wants the video: ');
  if (answer?.represents === false) return ok({ status: 'not_possible', message: NOT_THEIRS });
  const next = { ...state, answers: { ...state.answers, ...answer } };
  return nextStep(stepsFor(isLink(state)), next.answers) ? ask(chat, next, suggested) : start(chat, next);
};

const onToken = async (chat: Chat, token: string, given: VideoAnswers): Promise<ToolAnswer> => {
  const state = await chat.tokens.verify(token, chat.ctx).catch(() => null);
  if (!state) throw new HttpError(400, 'token_expired', 'These questions expired. Call make_home_video again without continue_token.');
  if (state.kind === 'ready') return start(chat, state);
  if (given.represents === false) return ok({ status: 'not_possible', message: NOT_THEIRS });
  if (nextStep(stepsFor(isLink(state)), given)) return askInWords(chat, state, await videoBasics(chat.caller, state.target), 'Some answers are missing. ');
  return start(chat, { ...state, answers: given });
};

const targetOf = (args: MakeVideoArgs): HomeTarget => {
  if (args.homeId?.trim()) return { homeId: args.homeId.trim() };
  if (args.zillowUrl?.trim()) return { zillowUrl: args.zillowUrl.trim() };
  throw new HttpError(400, 'home_required', 'Ask the user for the Zillow link of the home. Without one, use add_home with its address.');
};

export const makeVideoFlow = (chat: Chat, args: MakeVideoArgs): Promise<ToolAnswer> => guarded(async () => {
  const carried = chat.ctx.mcpReq.requestState<VideoState>();
  if (carried?.kind === 'form') return onFormAnswer(chat, carried, args.answers);
  if (carried?.kind === 'billing') {
    const view = inputResponse(chat.ctx.mcpReq.inputResponses, 'billing');
    return view.kind === 'elicit' && view.action === 'accept' ? ask(chat, carried, args.answers) : ok({ status: 'no_credits', message: `Nothing was made. The user can buy credits here: ${billingUrl()}` });
  }
  if (args.continueToken) return onToken(chat, args.continueToken, args.answers);
  return ask(chat, { kind: 'form', target: targetOf(args), style: args.style, askedAt: Date.now(), answers: {} }, args.answers);
});

/** add_home: the same first question, then the home is added. */
export const addHomeFlow = (chat: Chat, address: string, represents?: boolean): Promise<ToolAnswer> => guarded(async () => {
  const { key } = REPRESENTS_STEP;
  const answered = readForm(chat.ctx, 'represents');
  if (answered.action === 'decline' || answered.action === 'cancel') return ok({ status: 'closed', message: CLOSED });
  const yes = answered.answer?.represents ?? (canShow(chat.ctx).form ? undefined : represents);
  if (yes === false) return ok({ status: 'not_possible', message: NOT_THEIRS });
  if (yes) return ok(await addHomeByAddress(chat.caller, address));
  if (!canShow(chat.ctx).form) throw new HttpError(400, 'attest_required', 'Ask the user if they represent this home, as its agent or owner. Then call add_home again with represents_home.');
  return inputRequired({ inputRequests: { [key]: inputRequired.elicit({ message: address, requestedSchema: stepForm(REPRESENTS_STEP, {}) }) } });
});
