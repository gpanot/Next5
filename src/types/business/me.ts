/** Client-safe DTO for GET /api/app/me. */

export type ProductLineDto = 'brand' | 'shop';

/** Shape of workspace.brandExtract — the rich brand profile extracted from the client's website. */
export type BrandSegmentDto = {
  name: string;
  description: string;
  percentage: number;
};

export type BrandExtractData = {
  /** 1–2 sentences: what the company IS. */
  coreIdentity: string;
  /** 2–3 sentences: all products/services/features they offer. */
  productOffering: string;
  /** 2–3 sentences: key benefits that make this business stand out. */
  uniqueBenefits: string;
  /** 2–3 sentences: the problem they solve and how. */
  problemSolution: string;
  /** 1–2 sentences: company mission/purpose. */
  mission: string;
  /** 2–3 sentences: how they differentiate from competitors. */
  differentiation: string;
  /** 1 sentence: the brand territory they uniquely own. */
  ownedSpace: string;
  /** 2–5 customer segments with estimated percentage breakdown. */
  customerSegments: BrandSegmentDto[];
  /** 3–5 tone guidelines: what the brand SHOULD sound like. */
  toneDos: string[];
  /** 3–5 tone guidelines: what the brand should NEVER sound like. */
  toneDonts: string[];
  /** Validated competitor names discovered from Exa or LLM extraction. */
  competitors: string[];
};

export type BannerDto =
  | { type: 'payment_underpaid'; paymentId: string }
  | { type: 'plan_ended'; endedAt: string }
  | { type: 'renewal_due'; endsAt: string; daysLeft: number }
  | { type: 'low_credits'; remaining: number }
  | { type: 'trial_no_plan' };

export type SubscriptionDto = {
  id: string;
  planId: string;
  planName: string;
  termMonths: number;
  status: 'pending' | 'active' | 'expired' | 'cancelled';
  startsAt: string | null;
  endsAt: string | null;
  nextGrantAt: string | null;
  monthlyCredits: number;
};

export type WorkspaceAngleDto = {
  id: string;
  label: string;
  /** 0-100; all angles in the workspace should sum to ~100 */
  weight: number;
  position: number;
  /** "ai" = extracted from website | "user" = manually added */
  source: string;
};

/** What we ask a realtor while her photos arrive or a video is being made. */
export const REALTOR_QUESTION_IDS = ['role', 'listingCount', 'postingFrequency', 'contentStruggles'] as const;
export type RealtorQuestionId = (typeof REALTOR_QUESTION_IDS)[number];

export type WorkspaceDto = {
  id: string;
  product: ProductLineDto;
  name: string;
  industry: string | null;
  handle: string | null;
  brandColors: string[];
  visibleAiTag: boolean;
  defaultFormats: string[];
  onboardingStep: number;
  onboardingCompleted: boolean;
  /** Realtor questions already answered. Missing in an answer saved on the device before this existed. */
  answeredQuestions?: RealtorQuestionId[];
  trialUsed: boolean;
  hasIdentity: boolean;
  /** True when the workspace has at least one active influencer with a base portrait. */
  hasInfluencers: boolean;
  setCount: number;
  // Brand intelligence
  websiteUrl: string | null;
  /** "never" | "rarely" | "sometimes" | "often" | "always" */
  mentionFrequency: string;
  /** null = all | "men" | "women" */
  genderFilter: string | null;
  /** "idle" | "pending" | "done" | "failed" */
  anglesGenState: string;
  angles: WorkspaceAngleDto[];
  // Business profile — what the Template Engine matches on (Phase 0B)
  /** "b2c" | "b2b" | "both" — null until answered at signup. */
  audienceType: string | null;
  /** One line: what the business or product is. */
  promoting: string | null;
  /** One line: the core value proposition. */
  offer: string | null;
  /** Rich brand profile extracted from the website. Null until first extraction runs. */
  brandExtract: BrandExtractData | null;
  /** ISO timestamp of last brand extraction. */
  brandExtractAt: string | null;
};

export type MeDto = {
  /** `consents`: consent types accepted at the current version. */
  user: {
    id: string; email: string; displayName: string | null; consents: string[];
    /** Sees the Videos tab on a property (src/server/videosTab.ts). Missing in an answer saved on the device before this existed. */
    videosTab?: boolean;
  };
  workspaces: { id: string; product: ProductLineDto; name: string }[];
  workspace: WorkspaceDto | null;
  subscription: SubscriptionDto | null;
  queuedRenewal: SubscriptionDto | null;
  plan: { id: string; name: string; highRes: boolean; postKit: boolean; allStudioModels: boolean } | null;
  balance: { total: number; trial: number; plan: number; topup: number; bonus: number; nextExpiry: { at: string; credits: number } | null };
  banners: BannerDto[];
};
