// The home video card Claude and ChatGPT show in the chat (MCP Apps): our questions with visible buttons, then the video.
// After a change here, run `npm run build:mcp-card`. Try it on http://localhost:3000/dev/mcp-card.

import { App, applyDocumentTheme, applyHostFonts, applyHostStyleVariables, type McpUiHostContext } from '@modelcontextprotocol/ext-apps';
import type { CardData, CardMaking, CardOption, CardPhotos, CardQuestions } from '../lib/videoCard';
import { closePhotoStep, runPhotoStep } from './photoStep';
import { showMaking, showMessage, showStep, showWaiting } from './view';

type Args = Record<string, CardOption['value']>;
type Reply = CardData | { status: 'error'; message: string };

const START_TIMEOUT_MS = 180_000;
const PHOTO_TRIES = 10;
const POLL_MS = Number(document.documentElement.dataset.pollMs) || 30_000;
const PAUSE_MS = 5_000;
const MAX_POLLS = 60;
const TRY_LATER = 'Next5 did not answer. Try again in a moment.';

const app = new App({ name: 'Next5 home video', version: '1.0.0' });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let asked: CardQuestions | null = null;
let answers: Args = {};
let photosAdded = false;
/** Goes up each time the card moves on, so a late answer to an older request is ignored. */
let turn = 0;

type ToolResult = Awaited<ReturnType<App['callServerTool']>>;
const read = (result: ToolResult): Reply => {
  const first = result.content?.[0];
  const text = first?.type === 'text' ? first.text : '';
  if (result.isError) return { status: 'error', message: text || TRY_LATER };
  if (result.structuredContent) return result.structuredContent as CardData;
  try {
    return JSON.parse(text) as CardData;
  } catch {
    return { status: 'error', message: TRY_LATER };
  }
};

const call = async (name: string, args: Args): Promise<Reply> => {
  try {
    return read(await app.callServerTool({ name, arguments: args }, { timeout: START_TIMEOUT_MS }));
  } catch {
    return { status: 'error', message: TRY_LATER };
  }
};

const openLink = (url: string) => void app.openLink({ url }).catch(() => window.open(url, '_blank', 'noopener'));

/** Tells the chat's model what happened on the card, so "is it ready?" works. */
const tellModel = (text: string) => {
  if (app.getHostCapabilities()?.updateModelContext) void app.updateModelContext({ content: [{ type: 'text', text }] }).catch(() => undefined);
};

// ---------- Questions ----------

const askStep = (index: number) => {
  if (!asked) return;
  const question = asked.questions[index];
  if (!question) return void start();
  // Photos come right after "do you represent this home", so nobody uploads photos of a home we refuse.
  const isFirst = question.answer_goes_in === 'represents_home';
  if (asked.add_photos && !photosAdded && !isFirst) return void openPhotos(index);
  const extra = asked.add_photos ? 1 : 0;
  showStep({ home: asked.home, question, index: isFirst ? index : index + extra, total: asked.questions.length + extra }, (value) => {
    if (question.answer_goes_in === 'represents_home' && value === false) return showNotTheirs(index);
    answers[question.answer_goes_in] = value;
    askStep(index + 1);
  }, () => {
    const beforeThis = asked?.questions[index - 1]?.answer_goes_in;
    if (!asked?.add_photos || (beforeThis && beforeThis !== 'represents_home')) return askStep(index - 1);
    photosAdded = false;
    void openPhotos(index);
  });
};

// ---------- Photos ----------

/** Adds the home the first time. Later it gives a fresh upload pass and the number of photos. */
const photoStep = async (done: boolean): Promise<Reply> => {
  const reply = await call('open_photo_step', { continue_token: asked!.continue_token, represents_home: true, ...(done ? { done } : {}) });
  if (reply.status === 'photos') asked!.continue_token = reply.continue_token;
  return reply;
};

const openPhotos = async (nextIndex: number) => {
  const mine = ++turn;
  showWaiting(asked!.home, 'Opening the photo step', 'One moment.');
  const first = await photoStep(false);
  if (mine !== turn) return;
  if (first.status !== 'photos') {
    return showMessage(asked!.home, 'That did not work', first.status === 'error' || first.status === 'not_possible' ? first.message : TRY_LATER, { label: 'Try again', run: () => void openPhotos(nextIndex) });
  }
  runPhotoStep(first, {
    openLink,
    sendByTool: async (args) => {
      const reply = await call('send_photo', args);
      return reply.status === 'error' ? reply.message : null;
    },
    reopen: async (): Promise<CardPhotos | null> => {
      const reply = await photoStep(true);
      return reply.status === 'photos' ? reply : null;
    },
    onDone: () => {
      photosAdded = true;
      tellModel(`The user added their photos of ${asked!.home} on the Next5 card. The card now asks the last questions.`);
      askStep(nextIndex);
    },
  });
};

const showNotTheirs = (index: number) =>
  showMessage(asked!.home, 'We can’t make this video', 'Next5 only makes videos of homes you represent, as agent or owner. Nothing was charged.', { label: 'Back', run: () => askStep(index) });

const restart = () => {
  answers = {};
  askStep(0);
};

/** Some credits are left, but not enough for the length they picked. */
const showTooFewCredits = (billingUrl: string, needed: number, available: number) =>
  showMessage(asked?.home ?? null, `This video needs ${needed} credits`, `You have ${available} left. Buy credits in Next5, or pick a shorter video.`,
    { label: 'Buy credits', run: () => openLink(billingUrl) }, asked ? { label: 'Choose again', run: restart } : undefined);

const showNoCredits = (billingUrl: string) =>
  showMessage(asked?.home ?? null, 'You have no credits left', 'Buy credits in Next5, then come back here to make your video.',
    { label: 'Buy credits', run: () => openLink(billingUrl) }, asked ? { label: 'I bought credits', run: () => void checkCredits(billingUrl) } : undefined);

const checkCredits = async (billingUrl: string) => {
  const mine = ++turn;
  showWaiting(asked!.home, 'Checking your credits', 'One moment.');
  const reply = await call('get_home_video', { continue_token: asked!.continue_token });
  if (mine !== turn) return;
  if (reply.status !== 'not_started') return settle(reply);
  if (reply.can_pay) restart();
  else showNoCredits(billingUrl);
};

// ---------- Video ----------

/** The last answer starts the video. Sending the same answers again never starts, or charges, a second one. */
const start = async () => {
  if (!asked) return;
  const mine = ++turn;
  showWaiting(asked.home, 'Starting your video', 'We are picking the best photos. This can take a minute.');
  let reply = await call('make_home_video', { continue_token: asked.continue_token, ...answers });
  for (let i = 0; reply.status === 'loading_photos' && i < PHOTO_TRIES; i++) {
    await wait(PAUSE_MS);
    reply = await call('make_home_video', { continue_token: reply.continue_token });
  }
  // The answer can get lost while the video did start.
  if (reply.status === 'error') {
    const now = await call('get_home_video', { continue_token: asked.continue_token });
    if (now.status === 'making' || now.status === 'ready') reply = now;
  }
  if (mine === turn) settle(reply);
};

const follow = async (making: CardMaking) => {
  const mine = ++turn;
  // From the server, so the timer goes on when the chat is opened again.
  const startedAt = Date.now() - making.seconds_so_far * 1000;
  const usual = startedAt + making.average_minutes * 60_000;
  let late = Date.now() > usual;
  showMaking(making, startedAt, late);
  for (let i = 0; i < MAX_POLLS; i++) {
    await wait(POLL_MS);
    if (document.hidden) continue;
    const reply = await call('get_home_video', { video_id: making.video_id });
    if (mine !== turn) return;
    if (reply.status === 'ready' || reply.status === 'failed') return settle(reply);
    if (!late && Date.now() > usual) showMaking(making, startedAt, (late = true));
  }
};

const settle = (reply: Reply) => {
  closePhotoStep();
  const home = asked?.home ?? null;
  const again = asked ? { label: 'Try again', run: restart } : undefined;
  if (reply.status === 'making') {
    tellModel(`The user answered the Next5 card and the video of ${reply.home ?? 'the home'} is being made (video_id ${reply.video_id}, about ${reply.average_minutes} minutes on average). Do not start another one. Use get_home_video when they ask if it is ready.`);
    return void follow(reply);
  }
  if (reply.status === 'ready') {
    tellModel(`The Next5 video is ready (video_id ${reply.video_id}). The card has a button to open it in Next5 and one to download it.`);
    return showMessage(reply.home, 'Your video is ready', 'Open it in Next5, or download it to post it.',
      { label: 'Open in Next5', run: () => openLink(reply.home_url) }, { label: 'Download', run: () => openLink(reply.download_url) });
  }
  if (reply.status === 'needs_photos') {
    photosAdded = false;
    return restart();
  }
  if (reply.status === 'no_credits') return reply.available > 0 ? showTooFewCredits(reply.billing_url, reply.needed, reply.available) : showNoCredits(reply.billing_url);
  if (reply.status === 'failed') return showMessage(home, 'This video could not be made', 'Your credits were given back.', again);
  if (reply.status === 'not_possible') return showMessage(home, 'We can’t make this video', reply.message);
  if (reply.status === 'loading_photos') return showMessage(home, 'Zillow is slow right now', 'The photos are not here yet. Nothing was charged.', asked ? { label: 'Try again', run: () => void start() } : undefined);
  if (reply.status === 'error') return showMessage(home, 'That did not work', reply.message, asked ? { label: 'Try again', run: () => void start() } : undefined);
};

const begin = async (first: Reply) => {
  if (first.status !== 'questions') return settle(first);
  asked = first;
  photosAdded = false;
  if (first.can_pay) restart();
  else showNoCredits(first.billing_url);
  // A chat opened again shows the same questions. If this card already started a video, show that video.
  // When this check fails, the questions stay: starting the video checks everything again.
  const mine = turn;
  const now = await call('get_home_video', { continue_token: first.continue_token });
  if (mine !== turn) return;
  if (now.status === 'making' || now.status === 'ready') settle(now);
};

// ---------- Chat app ----------

const applyHost = (ctx: Partial<McpUiHostContext>) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
};

app.ontoolresult = (result) => void begin(read(result as ToolResult));
app.ontoolcancelled = () => showMessage(null, 'Stopped', 'Nothing was made and nothing was charged.');
app.onhostcontextchanged = applyHost;

/** A, B… pick an option, like the letters say. */
document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || !/^[a-h]$/i.test(e.key)) return;
  document.querySelectorAll<HTMLButtonElement>('.option')[e.key.toLowerCase().charCodeAt(0) - 97]?.click();
});

showWaiting(null, 'Opening Next5', 'One moment.');
void app.connect().then(() => applyHost(app.getHostContext() ?? {}));
