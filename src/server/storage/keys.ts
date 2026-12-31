// server-only — never import from a 'use client' file.

import { PRO_PROMPT_SLOTS } from '../../lib/proVideo';

/** R2 object keys for business studios. Keys are built only from server-generated ids. */

export type ProductPhotoSide = 'front' | 'back' | 'detail';

export const identityKey = (workspaceId: string, refId: string): string =>
  `ws/${workspaceId}/identity/${refId}.jpg`;

export const productKey = (workspaceId: string, productId: string, side: ProductPhotoSide): string =>
  `ws/${workspaceId}/products/${productId}/${side}.jpg`;

export const batchItemKey = (workspaceId: string, batchId: string, itemId: string, version = 1): string =>
  `ws/${workspaceId}/batches/${batchId}/${itemId}${version > 1 ? `-v${version}` : ''}.jpg`;

export const studioModelKey = (slug: string, kind: 'face' | 'full'): string =>
  `studio-models/${slug}/${kind}.jpg`;

/** Admin model bench: uploaded garment photos and each model's result. */
export const modelTestKey = (runId: string, name: string): string => `admin/model-tests/${runId}/${name}.jpg`;

/** Drop box: her own photo of a listing or a room, which we place her into. */
export const materialKey = (workspaceId: string, materialId: string): string =>
  `ws/${workspaceId}/materials/${materialId}.jpg`;

/** One saved Pro Video prompt (tab 0 to 4). */
export const proPromptKey = (workspaceId: string, slot: number): string => `ws/${workspaceId}/pro-prompts/${slot}.txt`;

/** The last photo sets suggested for one home's Pro Videos. */
export const proSetsKey = (workspaceId: string, listingId: string): string => `ws/${workspaceId}/pro-sets/${listingId}.json`;

export const proPromptKeys = (workspaceId: string): string[] =>
  Array.from({ length: PRO_PROMPT_SLOTS }, (_, slot) => proPromptKey(workspaceId, slot));
