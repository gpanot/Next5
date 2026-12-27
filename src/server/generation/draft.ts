// server-only — never import from a 'use client' file.

import { isFormatId, type FormatId } from '../../config/formats';
import { isPackId, type PackId } from '../../config/shots';
import { isShopPickableModel, REAPI_MODELS, type ReapiModelId } from '../../config/reapiModels';
import { POSE_ENERGIES, WARDROBES, type PoseEnergyId, type WardrobeId } from '../../content/business/catalog/types';
import { isOccasion, type Occasion } from '../../lib/listingOccasions';
import { MAX_PICKED_ROOMS } from '../../lib/listingPhotos';
import { HttpError } from '../http';
import type { IdentityLock } from './composer/portraitClone';

/** 1 is the try-it size: one photo, one credit, to see the look before spending a batch. */
export const BRAND_COUNTS = [1, 8, 16, 24, 32] as const;
export type BrandCount = (typeof BRAND_COUNTS)[number];

export type BrandDraft = {
  kind: 'brand_theme';
  setId: string;
  themeId: string;
  count: number;
  formats: FormatId[];
  highRes: boolean;
};

/**
 * Photos of her in one property's photos. No set and no theme: the room is the photo, the pose comes from
 * the room, the mood from the occasion (docs/business-studios/14-property-create-plan.md).
 */
export type BrandPropertyDraft = {
  kind: 'brand_property';
  listingId: string;
  occasion: Occasion;
  /** The photos of the home she picked, 1 to MAX_PICKED_ROOMS. */
  photoIds: string[];
  /** Looks per photo (1-3). */
  variations: number;
  /** Null: her latest set's look. */
  wardrobe: WardrobeId | null;
  poseEnergy: PoseEnergyId | null;
  formats: FormatId[];
  highRes: boolean;
  /** R2 key of an influencer portrait — overrides selfie lookup when present. */
  influencerKey?: string;
};

export type ShopScenePick = { id: string; poseIds: string[] };

export type ShopDraft = {
  kind: 'shop_products';
  setId: string;
  /** More models (sets) to rotate through: products are spread across `setId` + these, one model per product. */
  setIds?: string[];
  productIds: string[];
  /** Legacy shot pack (previews, trial, "Create more photos"). Ignored when `scenes` is set. */
  packId: PackId;
  /** Create a drop: scenes (shop template ids) and the poses picked in each. Every product × model × pose. */
  scenes?: ShopScenePick[];
  formats: FormatId[];
  highRes: boolean;
  /** Instead of the pack: the next new angles for each product ("Create more photos"). */
  more?: boolean;
  /** Also make one 9:16 video cover per product (skipped when 9:16 is already a chosen format). */
  withCover?: boolean;
  /** Image model picked under "Advanced" (reAPI). Omitted means SHOP_IMAGE_MODEL. */
  imageModel?: ReapiModelId;
};

/** Built server-side only (onboarding trial, set preview) — never parsed from a request body. */
export type InternalBrandDraft = Omit<BrandDraft, 'kind'> & {
  kind: 'brand_theme';
  trial?: boolean;
  /** Free style preview. */
  preview?: boolean;
  /** Influencer variation: a face image for later batches, not a post. */
  variation?: boolean;
  sceneIds?: string[];
  /**
   * R2 key of an influencer base portrait to use as the identity reference instead of the user's
   * selfies. When set, `resolveBrandIdentity` skips the IdentityReference table entirely.
   */
  influencerKey?: string;
};
/**
 * One influencer variation: one Gemini photo of the influencer in one style (the set's template).
 * No theme — the style's locked shot is the whole scene. Built server-side only.
 */
export type InfluencerVariationDraft = {
  kind: 'influencer_variation';
  setId: string;
  /** R2 key of the influencer's base portrait (identity reference). */
  influencerKey: string;
  /** The influencer's locked identity; null means the reference image carries it alone. */
  identity: IdentityLock | null;
};
export type InternalShopDraft = Omit<ShopDraft, 'kind'> & { kind: 'shop_products'; trial?: boolean; /** Free look preview. */ preview?: boolean; /** Only the 9:16 cover per product (TikTok library). */ coverOnly?: boolean };

/** Free pose sheet of the seller herself ("You"): four poses in plain basics. Built server-side only. */

export type BatchDraft = BrandDraft | BrandPropertyDraft | ShopDraft;
export type AnyDraft = InternalBrandDraft | BrandPropertyDraft | InternalShopDraft | InfluencerVariationDraft;

export const MAX_PRODUCTS_PER_BATCH = 40;
/** Models one shop batch can rotate through. */
export const MAX_SETS_PER_BATCH = 6;
/** Scenes one shop batch can use, and poses per scene. */
export const MAX_SCENES_PER_BATCH = 6;
export const MAX_POSES_PER_SCENE = 6;

const bad = (message: string): HttpError => new HttpError(400, 'invalid_batch', message);

const parseFormats = (value: unknown): FormatId[] => {
  if (!Array.isArray(value) || value.length === 0) throw bad('Choose at least one format.');
  const formats = [...new Set(value.map(String))];
  if (!formats.every(isFormatId)) throw bad('Unknown format.');
  return formats as FormatId[];
};

const parseId = (value: unknown, label: string): string => {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64) throw bad(`Choose a ${label}.`);
  return value;
};

/** Validates a create-batch request body into a typed draft. Throws 400 with a readable message. */
const optionalId = <T extends string>(value: unknown, allowed: readonly { id: T }[]): T | null =>
  allowed.some((a) => a.id === value) ? (value as T) : null;

/** Only the photos she picked are made: never the whole gallery. */
const parsePickedRooms = (value: unknown): string[] => {
  const ids = Array.isArray(value) ? [...new Set(value.map((id) => parseId(id, 'photo')))] : [];
  if (ids.length === 0 || ids.length > MAX_PICKED_ROOMS) throw bad(`Pick 1 to ${MAX_PICKED_ROOMS} photos of this home.`);
  return ids;
};

/** The count comes from the photos she picked, and the occasion is never assumed. */
const parsePropertyDraft = (body: Record<string, unknown>, formats: FormatId[], highRes: boolean, influencerKey?: string): BrandPropertyDraft => {
  if (!isOccasion(body.occasion)) throw bad('Pick what is happening with this home.');
  return {
    kind: 'brand_property',
    listingId: parseId(body.listingId, 'property'),
    occasion: body.occasion,
    photoIds: parsePickedRooms(body.photoIds),
    variations: Number(body.variations ?? 2),
    wardrobe: optionalId(body.wardrobe, WARDROBES),
    poseEnergy: optionalId(body.poseEnergy, POSE_ENERGIES),
    formats,
    highRes,
    influencerKey,
  };
};

/** `[{ id, poseIds }]`: 1 to 6 scenes, 1 to 6 poses each. Undefined when the body has none (legacy pack path). */
const parseScenes = (value: unknown): ShopScenePick[] | undefined => {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length === 0) throw bad('Choose at least one scene.');
  if (value.length > MAX_SCENES_PER_BATCH) throw bad(`Pick up to ${MAX_SCENES_PER_BATCH} scenes per batch.`);
  const picks = value.map((v): ShopScenePick => {
    const row = (v ?? {}) as { id?: unknown; poseIds?: unknown };
    const poseIds = Array.isArray(row.poseIds) ? [...new Set(row.poseIds.map((id) => parseId(id, 'pose')))] : [];
    if (poseIds.length === 0 || poseIds.length > MAX_POSES_PER_SCENE) throw bad(`Pick 1 to ${MAX_POSES_PER_SCENE} poses in each scene.`);
    return { id: parseId(row.id, 'scene'), poseIds };
  });
  if (new Set(picks.map((p) => p.id)).size !== picks.length) throw bad('Each scene can be picked once.');
  return picks;
};

export const parseDraft = (body: Record<string, unknown>, influencerKey?: string): BatchDraft => {
  const formats = parseFormats(body.formats);
  const highRes = body.highRes === true;

  // A property batch. `brand_theme` with a listing is what an older open tab still sends.
  if (body.kind === 'brand_property' || (body.kind === 'brand_theme' && body.listingId)) {
    return parsePropertyDraft(body, formats, highRes, influencerKey);
  }

  if (body.kind === 'brand_theme') {
    const count = Number(body.count);
    if (!(BRAND_COUNTS as readonly number[]).includes(count)) throw bad('Choose 1, 8, 16, 24 or 32 photos.');
    return { kind: 'brand_theme', setId: parseId(body.setId, 'set'), themeId: parseId(body.themeId, 'theme'), count, formats, highRes, ...(influencerKey ? { influencerKey } : {}) };
  }

  if (body.kind === 'shop_products') {
    if (!Array.isArray(body.productIds) || body.productIds.length === 0) throw bad('Choose at least one product.');
    const productIds = [...new Set(body.productIds.map((id) => parseId(id, 'product')))];
    if (productIds.length > MAX_PRODUCTS_PER_BATCH) throw bad(`Choose up to ${MAX_PRODUCTS_PER_BATCH} products per batch.`);
    const scenes = parseScenes(body.scenes);
    const packId = String(body.packId ?? (scenes ? 'listing' : ''));
    if (!isPackId(packId)) throw bad('Choose a shot pack.');
    const setId = parseId(body.setId, 'model');
    const setIds = Array.isArray(body.setIds) ? [...new Set(body.setIds.map((id) => parseId(id, 'model')))].filter((id) => id !== setId) : [];
    if (setIds.length >= MAX_SETS_PER_BATCH) throw bad(`Pick up to ${MAX_SETS_PER_BATCH} models per batch.`);
    if (body.imageModel !== undefined && body.imageModel !== null && !isShopPickableModel(body.imageModel)) throw bad('Choose one of the listed AI models.');
    const imageModel = isShopPickableModel(body.imageModel) ? body.imageModel : undefined;
    // A 1K-only model can't make 2K photos, so it is never charged for them.
    const shopHighRes = highRes && (!imageModel || REAPI_MODELS[imageModel].supports2k);
    return { kind: 'shop_products', setId, ...(setIds.length ? { setIds } : {}), ...(scenes ? { scenes } : {}), productIds, packId, formats, highRes: shopHighRes, more: body.more === true, withCover: body.withCover === true, ...(imageModel ? { imageModel } : {}) };
  }

  throw bad('Unknown batch type.');
};

export const creditsPerItem = (highRes: boolean): number => (highRes ? 2 : 1);
