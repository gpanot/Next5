// server-only — never import from a 'use client' file.
// make_home_video, from the question to the video: our questions, then the video starts. No extra confirmation.
// Our card (src/mcpCard) shows them with visible buttons. A chat app without cards asks the same ones in words.

import { getUiCapability } from '@modelcontextprotocol/ext-apps/server';
import { CLIENT_CAPABILITIES_META_KEY, type CallToolResult, type ClientCapabilities, type ServerContext } from '@modelcontextprotocol/server';
import { HttpError } from '../http';
import { addHomeByAddress, billingUrl, getHomeVideo, startHomeVideo, videoBasics, videoSince, type HomeTarget } from './homeVideos';
import type { McpCaller } from './oauthStore';
import { failure, okCard } from './toolResult';
import { allAnswered, questionsFor, type VideoAnswers } from './videoQuestions';
import type { VideoState, VideoTokens } from './videoTokens';

export type Chat = { caller: McpCaller; tokens: VideoTokens; ctx: ServerContext };
export type MakeVideoArgs = { zillowUrl?: string; homeId?: string; style?: string; continueToken?: string; answers: VideoAnswers };

const NOT_THEIRS = 'Next5 only makes videos of homes the user represents, as agent or owner. Nothing was made and nothing was charged.';
const ASK_IN_WORDS = 'ask the user these questions with exactly these options and no other: title first, then subtitle. Offer last_choice when there is one. '
  + 'Then call make_home_video with continue_token and every answer. That starts the video, so do not ask for a final confirmation.';
const CARD_ASKS = 'Next5 shows the user a card with these questions, and the card starts the video. Do not ask the questions or start the video yourself. Only say, in one short line, to answer on the card.';

const guarded = async (fn: () => Promise<CallToolResult>): Promise<CallToolResult> => {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HttpError && err.code === 'insufficient_credits') return noCredits();
    return failure(err);
  }
};

/** True when the chat app says it shows cards. Many show them without saying so on each call, so false means "maybe". */
const saysItShowsCards = (ctx: ServerContext): boolean => {
  const envelope = ctx.mcpReq.envelope as { [CLIENT_CAPABILITIES_META_KEY]?: ClientCapabilities } | undefined;
  return Boolean(getUiCapability(envelope?.[CLIENT_CAPABILITIES_META_KEY]));
};

const isLink = (state: VideoState) => 'zillowUrl' in state.target;

const noCredits = () => okCard({
  status: 'no_credits', billing_url: billingUrl(),
  next_step: `No credits left and nothing was made. Give the user this link to buy credits: ${billingUrl()}. When they say it is done, call make_home_video again from the start.`,
});

/** All answered: start the video. When Zillow is slow, the card (or the chat app) calls again with the token it gets here. */
const start = async (chat: Chat, state: VideoState): Promise<CallToolResult> => {
  const { duration, aspect } = state.answers;
  if (!duration || !aspect) throw new HttpError(400, 'answers_missing', 'Some answers are missing. Call make_home_video again from the start.');
  const result = await startHomeVideo(chat.caller, { target: state.target, style: state.style, askedAt: state.askedAt, duration, aspect });
  if (result.status !== 'loading') return okCard(result);
  return okCard({
    ...result, status: 'loading_photos', continue_token: await chat.tokens.mint({ ...state, kind: 'ready' }, chat.ctx),
    next_step: 'The photos are still coming from Zillow. Wait about 15 seconds, then call make_home_video with only this continue_token. Do not ask the user anything again.',
  });
};

const nextStepFor = (chat: Chat, canPay: boolean, note: string): string => {
  if (note) return note + ASK_IN_WORDS;
  const pay = canPay ? '' : `The user has no credits left. They can buy some here: ${billingUrl()}. The card has a button for it. `;
  if (saysItShowsCards(chat.ctx)) return pay + CARD_ASKS;
  return `${pay}${CARD_ASKS} Only when this chat app cannot show cards (a terminal, for example), or the user says there is no card, ${ASK_IN_WORDS}`;
};

const ask = async (chat: Chat, state: VideoState, note = ''): Promise<CallToolResult> => {
  const { home, canPay, last } = await videoBasics(chat.caller, state.target);
  return okCard({
    status: 'questions', home, can_pay: canPay, billing_url: billingUrl(), questions: questionsFor(isLink(state), last),
    continue_token: await chat.tokens.mint({ ...state, kind: 'asked', answers: {} }, chat.ctx),
    next_step: nextStepFor(chat, canPay, note),
  });
};

const readToken = async (chat: Chat, token: string): Promise<VideoState> => {
  const state = await chat.tokens.verify(token, chat.ctx).catch(() => null);
  if (!state) throw new HttpError(400, 'token_expired', 'These questions expired. Ask for the video again.');
  return state;
};

const onToken = async (chat: Chat, token: string, given: VideoAnswers): Promise<CallToolResult> => {
  const state = await readToken(chat, token);
  if (state.kind === 'ready') return start(chat, state);
  if (given.represents === false) return okCard({ status: 'not_possible', message: NOT_THEIRS });
  if (!allAnswered(isLink(state), given)) return ask(chat, state, 'Some answers are missing: ');
  return start(chat, { ...state, answers: given });
};

const targetOf = (args: MakeVideoArgs): HomeTarget => {
  if (args.homeId?.trim()) return { homeId: args.homeId.trim() };
  if (args.zillowUrl?.trim()) return { zillowUrl: args.zillowUrl.trim() };
  throw new HttpError(400, 'home_required', 'Ask the user for the Zillow link of the home. Without one, use add_home with its address.');
};

export const makeVideoFlow = (chat: Chat, args: MakeVideoArgs): Promise<CallToolResult> => guarded(async () => (
  args.continueToken
    ? onToken(chat, args.continueToken, args.answers)
    : ask(chat, { kind: 'asked', target: targetOf(args), style: args.style, askedAt: Date.now(), answers: {} })
));

/** get_home_video. With a card's token: the video that card started, so a card opened again never starts a second one. */
export const getVideoFlow = (chat: Chat, videoId?: string, token?: string): Promise<CallToolResult> => guarded(async () => {
  if (!token) return okCard(await getHomeVideo(chat.caller, videoId));
  const state = await readToken(chat, token);
  const made = await videoSince(chat.caller, state.target, state.askedAt);
  if (made) return okCard(await getHomeVideo(chat.caller, made));
  return okCard({ status: 'not_started', can_pay: (await videoBasics(chat.caller, state.target)).canPay });
});

/** add_home: the user says they represent the home, then it is added. */
export const addHomeFlow = (chat: Chat, address: string, represents?: boolean): Promise<CallToolResult> => guarded(async () => {
  if (represents === false) return okCard({ status: 'not_possible', message: NOT_THEIRS });
  if (!represents) throw new HttpError(400, 'attest_required', 'Ask the user if they represent this home, as its agent or owner. Then call add_home again with represents_home.');
  return okCard(await addHomeByAddress(chat.caller, address));
});
