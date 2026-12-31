'use client';

import { useSyncExternalStore } from 'react';
import { impersonationToken, isImpersonating, setImpersonationToken } from './impersonation';

/**
 * A tiny localStorage-backed store for useSyncExternalStore.
 * Server/hydration snapshot is `undefined` ("not known yet"); after hydration it's the stored string or null.
 */
export const createLocalStore = (key: string) => {
  let listeners: (() => void)[] = [];
  const notify = () => listeners.forEach((l) => l());

  const subscribe = (listener: () => void) => {
    listeners.push(listener);
    const onStorage = (e: StorageEvent) => e.key === key && listener();
    window.addEventListener('storage', onStorage);
    return () => {
      listeners = listeners.filter((l) => l !== listener);
      window.removeEventListener('storage', onStorage);
    };
  };

  const get = (): string | null => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  };

  const set = (value: string | null) => {
    try {
      if (value === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
    } catch {
      // storage blocked — value lives for this tab only via listeners
    }
    notify();
  };

  const useValue = (): string | null | undefined => useSyncExternalStore(subscribe, get, () => undefined);

  return { get, set, subscribe, useValue };
};

const studioTokenStore = createLocalStore('studio_token');

/** The user's session token. A tab opened by an admin's "Open as user" uses its impersonated session instead. */
export const sessionTokenStore = {
  ...studioTokenStore,
  get: (): string | null => (isImpersonating() ? impersonationToken() : studioTokenStore.get()),
  set: (value: string | null) => {
    if (!isImpersonating()) return studioTokenStore.set(value);
    setImpersonationToken(value);
    // Wakes the readers: they subscribe through studioTokenStore, and an unchanged localStorage notifies no one.
    studioTokenStore.set(studioTokenStore.get());
  },
  useValue: (): string | null | undefined =>
    useSyncExternalStore(studioTokenStore.subscribe, () => sessionTokenStore.get(), () => undefined),
};
export const productStore = createLocalStore('next5-product');
export const onboardingModelStore = createLocalStore('next5-onboarding-model');
/** Shop onboarding: the product picked for the free trial. */
export const trialProductStore = createLocalStore('next5-trial-product');
export const lastSetStore = createLocalStore('next5-last-set');
export const lastInfluencerStore = createLocalStore('next5-last-influencer');
/** Pro Videos: the saved prompt tab she used last ("0" to "4"). */
export const lastProPromptStore = createLocalStore('next5-pro-prompt');
export const postingTipsStore = createLocalStore('next5-posting-tips-dismissed');
/** The Zillow link typed on the real estate homepage (written by home/v3/script.ts). The video box takes it once she has a studio. */
export const landingLinkStore = createLocalStore('next5-landing-link');
/** Questions asked while a video is being made that she answered or skipped here: a JSON list of "workspaceId:questionId". */
export const waitQuestionsStore = createLocalStore('next5-wait-questions');
/** Step-1 details typed before an email check, so the magic link can finish setup without asking again. */
export const onboardingDraftStore = createLocalStore('next5-onboarding-draft');
/** Website URL entered in step 1 — persisted so ConsentStep can submit it as part of step 2. */
export const onboardingWebsiteStore = createLocalStore('next5-ob-website');
/** Quickstart onboarding card state (JSON). Keyed by workspace so it resets on workspace switch. */
export const quickstartStore = createLocalStore('next5-quickstart');
/** Realtors' Home: "closed" when the property list beside an open property is folded to a strip of thumbnails. */
export const propertyListStore = createLocalStore('next5-property-list');
