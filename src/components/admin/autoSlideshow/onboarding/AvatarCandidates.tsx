'use client';

import { RefreshCw } from 'lucide-react';
import type { BrandCastMemberDto } from '../../../../types/admin/brandCast';
import { FaceTimer } from '../brand/FaceTimer';

const photoBox = 'relative aspect-[9/16] overflow-hidden rounded-xl bg-app-sunken';
const mainBox = `${photoBox} mx-auto w-[min(48%,200px)]`;

const isUsable = (m: BrandCastMemberDto): boolean => m.status === 'ready' && Boolean(m.imageUrl);

/** The first photo is on its way: the list is empty until the server starts it. */
export function AvatarLoading() {
  return (
    <div role="status">
      <div className={`${mainBox} animate-pulse`} />
      <p className="mt-3 text-center text-sm text-app-muted">Making your avatar. About a minute.</p>
    </div>
  );
}

type MainPhotoProps = { member: BrandCastMemberDto; busy: boolean; onRetry: () => void };

/** The candidate on show, large: its photo, the countdown while it is made, or its reason and a Try again. */
function MainPhoto({ member, busy, onRetry }: MainPhotoProps) {
  if (member.status === 'pending') {
    return (
      <div className={`${mainBox} flex flex-col items-center justify-center ring-1 ring-app-line`}>
        <span className="sr-only">Making {member.name}&apos;s photo</span>
        <FaceTimer startedAt={member.updatedAt} />
      </div>
    );
  }
  if (!isUsable(member)) {
    return (
      <div className={`${mainBox} flex flex-col items-center justify-center gap-3 p-4 text-center ring-1 ring-app-line`}>
        <p role="alert" className="text-sm text-app-danger">{member.error ?? 'The photo failed.'}</p>
        <button type="button" onClick={onRetry} disabled={busy} className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border border-app-line px-4 text-sm font-semibold text-app-ink transition active:scale-95 disabled:opacity-40">
          <RefreshCw aria-hidden className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} /> Try again
        </button>
      </div>
    );
  }
  return (
    <div className={`${mainBox} ring-1 ring-app-line`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={member.imageUrl ?? undefined} alt={`${member.name}, your brand avatar`} className="h-full w-full object-cover" />
    </div>
  );
}

const thumbLabel = (m: BrandCastMemberDto): string => {
  if (isUsable(m)) return `Pick ${m.name}`;
  return m.status === 'pending' ? `${m.name}, photo being made` : `${m.name}, photo failed`;
};

type ThumbProps = { member: BrandCastMemberDto; shown: boolean; onShow: () => void };

function Thumb({ member, shown, onShow }: ThumbProps) {
  const making = member.status === 'pending';
  return (
    <button
      type="button"
      onClick={onShow}
      aria-pressed={shown}
      aria-label={thumbLabel(member)}
      className={`${photoBox} block w-16 transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent ${shown ? 'ring-2 ring-app-ink' : 'ring-1 ring-app-line'}`}
    >
      {isUsable(member) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={member.imageUrl ?? undefined} alt="" className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden className={`flex h-full items-center justify-center text-lg font-semibold ${making ? 'animate-pulse text-app-muted' : 'text-app-danger'}`}>{making ? '…' : '!'}</span>
      )}
    </button>
  );
}

type Props = {
  members: BrandCastMemberDto[];
  shown: BrandCastMemberDto;
  busy: string | null;
  onShow: (member: BrandCastMemberDto) => void;
  onRetry: (id: string) => void;
};

/** One large photo, and a row of small ones to compare once there are two. */
export function AvatarCandidates({ members, shown, busy, onShow, onRetry }: Props) {
  return (
    <>
      <MainPhoto member={shown} busy={busy === shown.id} onRetry={() => onRetry(shown.id)} />
      <p className="mt-2 text-center text-sm font-semibold text-app-ink">{shown.name}</p>
      {members.length > 1 && (
        <div role="group" aria-label="Your avatars" className="mt-3 flex justify-center gap-3">
          {members.map((m) => <Thumb key={m.id} member={m} shown={m.id === shown.id} onShow={() => onShow(m)} />)}
        </div>
      )}
    </>
  );
}
