import { CalendarCheck, Clapperboard, Lightbulb, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { BusinessLogo } from '../../../marketing/shared/MarketingHeader';
import { REAL_ESTATE_HOME } from '../../../marketing/shared/sitePaths';
import { SkeletonText } from '../../../ui/Skeleton';

/** The card every step of the connect screen sits in. */
export const ConnectFrame = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-8 px-5 py-12">
    <BusinessLogo href={REAL_ESTATE_HOME} />
    <div className="w-full max-w-sm rounded-2xl border border-app-line bg-app-panel p-6 shadow-sm sm:p-8">{children}</div>
  </div>
);

export const ConnectSkeleton = () => <ConnectFrame><SkeletonText lines={5} /></ConnectFrame>;

export const ConnectError = ({ message }: { message: string }) => (
  <ConnectFrame>
    <div role="alert" className="flex flex-col gap-2">
      <h1 className="text-[20px] font-semibold text-app-ink">Can’t connect</h1>
      <p className="text-[14px] text-app-muted">{message}</p>
    </div>
  </ConnectFrame>
);

const CAN = [
  { icon: Clapperboard, text: 'Add homes and make home videos, when you confirm in the chat (1 credit each)' },
  { icon: Lightbulb, text: 'See and write post ideas for your calendar' },
  { icon: CalendarCheck, text: 'Put the ideas you pick on your calendar (1 credit each, as in the app)' },
  { icon: ShieldCheck, text: 'Never publish: every post still waits for your approval in Next5' },
];

/** What the chat app can do once connected. */
export const ConnectScopes = () => (
  <ul className="flex flex-col gap-2.5">
    {CAN.map(({ icon: Icon, text }) => (
      <li key={text} className="flex gap-2.5 text-[13px] text-app-ink">
        <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-app-accent" />
        {text}
      </li>
    ))}
  </ul>
);
