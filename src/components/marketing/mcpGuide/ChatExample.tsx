import { PRO_DURATIONS } from '../../../lib/proVideo';

const CHAT = [
  { from: 'You', text: 'Make a video of this home. I am the listing agent. [your Zillow link]' },
  { from: 'Claude', text: `Do you want ${PRO_DURATIONS.join(' or ')} seconds? Tall for Instagram and TikTok, or wide for YouTube and LinkedIn? It costs 1 credit.` },
  { from: 'You', text: `${PRO_DURATIONS[PRO_DURATIONS.length - 1]} seconds, tall. Go.` },
  { from: 'Claude', text: 'Your video is being made. It takes about 5 minutes.' },
  { from: 'You', text: 'Is my video ready?' },
  { from: 'Claude', text: 'Yes. Here is the link to watch it and download it.' },
] as const;

/** What a first chat looks like, from the Zillow link to the finished video. */
export function ChatExample() {
  return (
    <ul aria-label="Example chat" className="flex list-none flex-col gap-3 rounded-3xl bg-(--soft) p-4 sm:p-6">
      {CHAT.map(({ from, text }) => (
        <li
          key={text}
          className={`max-w-[85%] rounded-2xl px-4 py-3 text-[16px] ${from === 'You' ? 'self-end bg-(--ink) text-(--paper)' : 'self-start border border-(--line) bg-(--paper) text-(--ink)'}`}
        >
          <span className="block text-[13px] opacity-70">{from}</span>
          {text}
        </li>
      ))}
    </ul>
  );
}
