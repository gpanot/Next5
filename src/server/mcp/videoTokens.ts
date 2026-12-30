// server-only — never import from a 'use client' file.
// Signed notes the chat app carries between two calls of make_home_video: what was asked, and what the user answered.
// They prove the questions were asked, and only work for the user they were made for.

import { createHash } from 'node:crypto';
import { createRequestStateCodec, type ServerContext } from '@modelcontextprotocol/server';
import type { HomeTarget } from './homeVideos';
import type { VideoAnswers } from './videoQuestions';

export type VideoState = {
  /** form: Claude shows our questions. chat: the chat app asks them in words. ready: all answered. billing: sent to buy credits. */
  kind: 'form' | 'chat' | 'ready' | 'billing';
  target: HomeTarget;
  style?: string;
  askedAt: number;
  answers: VideoAnswers;
};

const TTL_SECONDS = 3600;

export function createVideoTokens(userId: string) {
  const secret = process.env.JWT_SECRET ?? 'dev-secret-change-in-production';
  const codec = createRequestStateCodec<VideoState>({
    key: createHash('sha256').update(`mcp-video-state:${secret}`).digest(),
    ttlSeconds: TTL_SECONDS,
    bind: () => userId,
  });
  return {
    mint: (state: VideoState, ctx: ServerContext) => codec.mint(state, ctx),
    verify: (token: string, ctx: ServerContext) => codec.verify(token, ctx),
  };
}

export type VideoTokens = ReturnType<typeof createVideoTokens>;
