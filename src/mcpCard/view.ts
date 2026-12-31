// What the home video card looks like. Every function draws one screen, and nothing here talks to the server.

import type { CardData, CardOption, CardQuestion } from '../lib/videoCard';

const LETTERS = 'ABCDEFGH';

type Child = Node | string | null;
export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children.filter((c) => c !== null));
  return node;
};

export const button = (className: string, onClick: () => void, ...children: Child[]): HTMLButtonElement => {
  const node = el('button', className, ...children);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
};

/** Replaces the screen. The title takes the focus after a click, so keyboards and screen readers follow. */
export const show = (...children: Child[]) => {
  const card = document.getElementById('card')!;
  const wasInside = card.contains(document.activeElement);
  card.replaceChildren(...children.filter((c) => c !== null));
  if (wasInside) card.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
};

export const title = (text: string) => {
  const node = el('h1', '', text);
  node.tabIndex = -1;
  return node;
};
export const small = (text: string | null) => (text ? el('p', 'small', text) : null);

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

const clock = (startedAt: number): string => {
  const seconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/** Counts up every second until the card shows something else. Screen readers are not told each second. */
const timer = (startedAt: number) => {
  const node = el('span', 'timer', clock(startedAt));
  node.setAttribute('role', 'timer');
  node.setAttribute('aria-live', 'off');
  const tick = setInterval(() => {
    if (node.isConnected) node.textContent = clock(startedAt);
    else clearInterval(tick);
  }, 1000);
  return node;
};

const minutes = (n: number) => `about ${n} minute${n === 1 ? '' : 's'}`;

export const showMaking = (data: Extract<CardData, { status: 'making' }>, startedAt: number, late: boolean) =>
  show(
    small(data.home),
    el('div', 'line', el('span', 'spinner'), title('Your video is being made'), timer(startedAt)),
    el('p', 'text', `Videos usually take ${minutes(data.average_minutes)}.${late ? ' This one needs a little longer.' : ''}`),
    el('p', 'text', 'You can close this chat. Your video stays in Next5.'),
  );
