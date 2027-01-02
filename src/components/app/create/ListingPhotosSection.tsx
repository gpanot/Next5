'use client';

import { UserRound } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import type { FormatId } from '../../../config/formats';
import { useApi } from '../../../hooks/useApi';
import { track } from '../../../lib/analytics';
import { ApiError, apiFetch } from '../../../lib/apiClient';
import type { Occasion } from '../../../lib/listingOccasions';
import { lastInfluencerStore, lastSetStore } from '../../../lib/localStore';
import type { BatchEstimateDto, BatchSummaryDto } from '../../../types/business/batches';
import type { StudioSetDto } from '../../../types/business/catalog';
import type { ListingDto } from '../../../types/business/listings';
import { AppLink } from '../shell/AppLink';
import { useWorkspace } from '../shell/WorkspaceProvider';
import type { Identity } from '../sets/IdentityPhotoGrid';
import { useInfluencers } from '../sets/influencers/useInfluencers';
import { CreateSection } from './CreateSection';
import { CreditSummaryBar } from './CreditSummaryBar';
import { FormatPicker } from './FormatPicker';
import { InfluencerPicker, type FaceChoice } from './InfluencerPicker';
import { YourListingPhotos } from './listingPhotos/YourListingPhotos';
import { useListingPhotos } from './listingPhotos/useListingPhotos';
import { OccasionPicker } from './OccasionPicker';
import { RoomPicker } from './RoomPicker';
import { StyleLine, type Style } from './StyleLine';

const SETS_PATH = '/api/app/sets?product=brand';
const IDENTITY_PATH = '/api/app/identity?product=brand';
/** What this tab loads besides the home, to ask for ahead (ListingCreateTabs). */
export const PHOTOS_PATHS = [SETS_PATH, IDENTITY_PATH, '/api/app/influencers?product=brand&status=active'];

type Props = { listing: ListingDto; step: number; initialFace: FaceChoice | null };

/** No face yet: the photos need one, the videos do not. */
const NoFace = () => (
  <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-app-line bg-app-panel p-4">
    <p className="text-[14px] text-app-muted">Add your face first. Your own photo or an AI face.</p>
    <AppLink href="/app/sets/new" className="inline-flex h-10 items-center gap-2 rounded-xl bg-app-cta px-4 text-[13px] font-medium text-app-cta-ink transition-opacity duration-200 hover:opacity-90">
      <UserRound aria-hidden className="h-4 w-4" /> Add a face
    </AppLink>
  </div>
);

/** Who is in the photos: an influencer pick, or her selfies when she has no influencer. */
const FaceRow = ({ picker, selfies }: { picker: ReactNode; selfies: Identity[] }) => (
  <>
    {picker ?? (
      <div className="flex gap-2">
        {selfies.map((p) =>
          p.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
            <img key={p.id} src={p.url} alt={p.kind === 'full_body' ? 'Your full-body photo' : 'Your selfie'} className="h-20 w-[60px] rounded-xl object-cover ring-1 ring-app-line" />
          ) : null,
        )}
      </div>
    )}
  </>
);

const estimateOf = (items: number, highRes: boolean, balance: number): BatchEstimateDto => {
  const credits = items * (highRes ? 2 : 1);
  return { items, credits, balance, canAfford: balance >= credits };
};

const hintOf = (picked: number, occasion: Occasion | null): string | undefined =>
  picked === 0 ? 'Pick 1 to 3 photos of this home.' : occasion ? undefined : 'Pick what’s happening with this home.';

/**
 * The Photos tab of a property: photos of her inside this home, one per photo she picks (up to 3).
 * She stays here while they are made; they show up below, under "Your Photos".
 */
export const ListingPhotosSection = ({ listing, step, initialFace }: Props) => {
  const { me, refresh } = useWorkspace();
  const made = useListingPhotos(listing.id);
  const madeRef = useRef<HTMLDivElement>(null);
  const sets = useApi<{ sets: StudioSetDto[] }>(SETS_PATH, { cached: true });
  const identitiesApi = useApi<{ identities: Identity[] }>(IDENTITY_PATH, { cached: true });
  const influencersApi = useInfluencers();
  const lastSet = lastSetStore.useValue();
  const lastInfluencerValue = lastInfluencerStore.useValue();
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [occasionPick, setOccasionPick] = useState<Occasion | null>(null);
  const [style, setStyle] = useState<Style>({ wardrobe: null, poseEnergy: null });
  const [faceChoice, setFaceChoice] = useState<FaceChoice | null>(initialFace);
  const [formats, setFormats] = useState<FormatId[]>(['story_9_16']);
  const [highRes, setHighRes] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const influencerList = influencersApi.data?.influencers ?? [];
  const selfies = identitiesApi.data?.identities ?? [];
  const selfieUrl = selfies.find((p) => p.kind === 'face')?.url ?? selfies[0]?.url ?? null;
  const known = (id: string | null | undefined): string | null => (id && influencerList.some((i) => i.id === id) ? id : null);
  const influencerId = faceChoice
    ? known(faceChoice.influencerId)
    : known(lastInfluencerValue) ?? (identitiesApi.data && !selfieUrl ? influencerList[0]?.id ?? null : null);
  const influencerPhotoId = faceChoice && influencerId && influencerList.find((i) => i.id === influencerId)?.variations.some((v) => v.id === faceChoice.photoId)
    ? faceChoice.photoId
    : null;

  const usualSet = (sets.data?.sets ?? []).find((s) => s.id === lastSet) ?? sets.data?.sets[0] ?? null;
  const fallback = { wardrobe: usualSet?.wardrobe ?? null, poseEnergy: usualSet?.poseEnergy ?? null };
  // A photo she removed from the home no longer counts.
  const photoIds = pickedIds.filter((id) => listing.rooms.some((r) => r.id === id));
  const picked = photoIds.length;
  const occasion = occasionPick ?? listing.occasion;

  const draft = picked === 0 || !occasion ? null : {
    product: 'brand', kind: 'brand_property', listingId: listing.id, photoIds, occasion, variations: 1,
    wardrobe: style.wardrobe ?? fallback.wardrobe, poseEnergy: style.poseEnergy ?? fallback.poseEnergy,
    formats, highRes, influencerId: influencerId ?? undefined, influencerPhotoId: influencerPhotoId ?? undefined,
  };
  // Counted here, so the price follows every tap. The server counts and checks it again when she generates.
  const estimate = draft && me ? estimateOf(picked * formats.length, highRes, me.balance.total) : null;

  const submit = async () => {
    if (!draft) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await apiFetch<{ batch: BatchSummaryDto }>('/api/app/batches', { method: 'POST', json: draft });
      track('batch_created', { product: 'brand', items: res.batch.progress.total });
      lastInfluencerStore.set(influencerId ?? '');
      refresh();
      // The new photos exist now: show them being made, and clear the picks so a second tap does not pay twice.
      await made.refresh();
      setPickedIds([]);
      madeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Could not start these photos.');
    } finally {
      setSubmitting(false);
    }
  };

  const picker = influencerList.length > 0
    ? <InfluencerPicker influencers={influencerList} selfieUrl={selfieUrl} value={{ influencerId, photoId: influencerPhotoId }} onChange={setFaceChoice} />
    : null;

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h2 className="text-[17px] font-semibold text-app-ink">Photos of you in this home</h2>
        <p className="text-[13px] text-app-muted">Pick up to 3 photos of the home. We put you in them.</p>
      </header>
      {!me?.workspace?.hasIdentity ? <NoFace /> : (
        <>
          <CreateSection step={step} title="Pick the photos" sub="Up to 3.">
            <RoomPicker rooms={listing.rooms} value={photoIds} onChange={setPickedIds} />
          </CreateSection>
          <CreateSection step={step + 1} title="What’s happening?" sub="With this home, right now.">
            <OccasionPicker value={occasion} onChange={setOccasionPick} fromZillow={!occasionPick && Boolean(listing.occasion)} />
          </CreateSection>
          <CreateSection step={step + 2} title="Who and how" sub="Pick who is in the photos, then the style details.">
            <div className="flex flex-col gap-3">
              <FaceRow picker={picker} selfies={selfies} />
              <StyleLine value={style} onChange={setStyle} fallback={fallback} />
            </div>
          </CreateSection>
          <CreateSection step={step + 3} title="Formats" sub="Each format is created at its own shape and counts as a photo.">
            <FormatPicker value={formats} onChange={setFormats} highRes={highRes} onHighRes={setHighRes} highResAllowed={Boolean(me.plan?.highRes)} highResNote="comes with Lifetime" />
          </CreateSection>
          <CreditSummaryBar
            breakdown={`${picked} photo${picked === 1 ? '' : 's'} × ${formats.length} format${formats.length > 1 ? 's' : ''}${highRes ? ' × 2 (high-res)' : ''}`}
            estimate={estimate}
            error={submitError}
            hint={hintOf(picked, occasion)}
            loading={false}
            submitting={submitting}
            disabled={!draft}
            onSubmit={submit}
          />
        </>
      )}
      <div ref={madeRef} className="scroll-mt-20">
        <YourListingPhotos made={made} />
      </div>
    </div>
  );
};
