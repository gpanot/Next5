// Shared by the server and the home video card (src/mcpCard): what the card gets from the connector.
// The chat app's own model reads the same data, so every answer also carries a next_step for it.

export type CardOption = { title: string; subtitle?: string; value: string | number | boolean };
export type CardQuestion = {
  question: string;
  /** The argument of make_home_video this answer goes in. */
  answer_goes_in: string;
  options: CardOption[];
  last_choice?: CardOption['value'];
};

export type CardQuestions = {
  status: 'questions';
  home: string;
  can_pay: boolean;
  billing_url: string;
  questions: CardQuestion[];
  /** The home needs photos: the card asks for them before the length. */
  add_photos?: boolean;
  continue_token: string;
};
/** The photo step: where the card sends photos, and how many the home has. */
export type CardPhotos = {
  status: 'photos';
  home: string;
  have: number;
  min: number;
  max: number;
  home_url: string;
  upload_url: string;
  upload_token: string;
  continue_token: string;
};
export type CardMaking = { status: 'making'; video_id: string; home: string | null; average_minutes: number; seconds_so_far: number };
export type CardReady = { status: 'ready'; video_id: string; home: string | null; home_url: string; download_url: string };

export type CardData =
  | CardQuestions
  | CardPhotos
  | CardMaking
  | CardReady
  | { status: 'loading_photos'; home: string; continue_token: string }
  | { status: 'needs_photos'; home: string; home_url: string; continue_token: string }
  | { status: 'failed'; message: string }
  | { status: 'not_possible'; message: string }
  /** Nothing was started from this card yet. */
  | { status: 'not_started'; can_pay: boolean }
  | { status: 'no_credits'; billing_url: string; needed: number; available: number };
