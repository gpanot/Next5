// What the home video card looks like. Every function draws one screen, and nothing here talks to the server.

import type { CardData, CardOption, CardQuestion } from '../lib/videoCard';

const LETTERS = 'ABCDEFGH';

type Child = Node | string | null;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c) => c !== null));
  return node;
};

const button = (className: string, onClick: () => void, ...children: Child[]): HTMLButtonElement => {
  const node = el('button', className, ...children);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
};

/** Replaces the screen. The title takes the focus after a click, so keyboards and screen readers follow. */
const show = (...children: Child[]) => {
  const card = document.getElementById('card')!;
  const wasInside = card.contains(document.activeElement);
  card.replaceChildren(...children.filter((c) => c !== null));
  if (wasInside) card.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
};

const title = (text: string) => {
  const node = el('h1', '', text);
  node.tabIndex = -1;
  return node;
};
const small = (text: string | null) => (text ? el('p', 'small', text) : null);

export type Step = { home: string; question: CardQuestion; index: number; total: number };

const optionRow = (option: CardOption, i: number, isLast: boolean, onPick: (value: CardOption['value']) => void) =>
  button('option', () => onPick(option.value),
    el('span', 'letter', LETTERS[i] ?? ''),
    el('span', 'words', el('span', 'name', option.title), option.subtitle ? el('span', 'small', option.subtitle) : null),
    isLast ? el('span', 'last', 'Last time') : null);

export const showStep = ({ home, question, index, total }: Step, onPick: (value: CardOption['value']) => void, onBack: () => void) => {
  const marks = question.options.length > 1;
  show(
    el('div', 'top', small(home), el('p', 'small', `Step ${index + 1} of ${total}`)),
    title(question.question),
    el('div', 'options', ...question.options.map((o, i) => optionRow(o, i, marks && question.last_choice === o.value, onPick))),
    index > 0 ? button('back', onBack, 'Back') : null,
  );
};

export const showWaiting = (home: string | null, heading: string, text: string) =>
  show(small(home), el('div', 'line', el('span', 'spinner'), title(heading)), el('p', 'text', text));

type Action = { label: string; run: () => void };

export const showMessage = (home: string | null, heading: string, text: string, main?: Action, second?: Action) =>
  show(
    small(home), title(heading), el('p', 'text', text),
    main ? el('div', 'actions', button('main', main.run, main.label), second ? button('second', second.run, second.label) : null) : null,
  );

export const showMaking = (data: Extract<CardData, { status: 'making' }>, late: boolean) =>
  showWaiting(data.home, 'Your video is being made', late
    ? 'This one takes a little longer than usual. You can close this chat, and your video stays in Next5.'
    : `It takes about ${data.average_minutes} minutes on average. You can close this chat, and your video stays in Next5.`);
