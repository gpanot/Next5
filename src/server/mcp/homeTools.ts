// server-only — never import from a 'use client' file.
// The home video tools of the Next5 MCP server. The questions are in makeVideoFlow.ts, the work in homeVideos.ts.

import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { PRO_DURATIONS, PRO_PROMPT_MAX, PRO_QUALITIES, PRO_RATIOS } from '../../lib/proVideo';
import { addHomeFlow, getVideoFlow, makeVideoFlow } from './makeVideoFlow';
import type { McpCaller } from './oauthStore';
import { VIDEO_CARD_URI } from './videoCard';
import type { VideoTokens } from './videoTokens';

export const HOME_INSTRUCTIONS = `Home videos (real estate): a short cinematic tour made from a home's own photos.
With a Zillow link: call make_home_video with zillow_url right away. Ask the user nothing first: Next5 shows a card in the chat with its own questions (do they represent the home, length, format, quality), and the card starts the video. Never ask those questions yourself unless the tool's answer tells you to, and never ask for a final confirmation.
Without a Zillow link: ask if they represent the home, then add_home with the address, the user uploads photos at home_url, then make_home_video with the home_id.
The card shows the average time and the finished video. Use get_home_video when they ask if it is ready.
Photos attached to the chat cannot be used: they are added at home_url.`;

const FROM_QUESTIONS = 'What the user answered, sent with continue_token. Leave out otherwise.';

export function registerHomeTools(server: McpServer, caller: McpCaller, tokens: VideoTokens): void {
  server.registerTool('add_home', {
    title: 'Add a home',
    description: 'Adds a home by its address, for a user who has no Zillow link. The user then uploads photos at the returned home_url. '
      + 'The same address again returns the same home and its photo count. With a Zillow link, call make_home_video instead. Free.',
    inputSchema: z.object({
      address: z.string().min(1).max(120).describe('Street address of the home.'),
      represents_home: z.boolean().optional().describe('True only when the user said they represent this home (agent or owner). Ask if they have not.'),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, (a, ctx) => addHomeFlow({ caller, tokens, ctx }, a.address, a.represents_home));

  registerAppTool(server, 'make_home_video', {
    title: 'Make a home video',
    description: 'Makes a video of a home. Call it at once with zillow_url (or home_id): Next5 shows the user a card with its own questions, then picks the best photos and starts the video. '
      + 'Do not ask the user for settings or a confirmation first. Follow next_step in the result. '
      + 'Can take up to a minute. Costs 1 credit, given back if it fails.',
    inputSchema: z.object({
      zillow_url: z.string().max(500).optional().describe('The Zillow page of one home.'),
      home_id: z.string().optional().describe('From add_home, when there is no Zillow link.'),
      style: z.string().max(PRO_PROMPT_MAX).optional().describe('Only when the user described how the video should look, in their words.'),
      represents_home: z.boolean().optional().describe(FROM_QUESTIONS),
      length_seconds: z.literal([...PRO_DURATIONS]).optional().describe(FROM_QUESTIONS),
      format: z.enum(PRO_RATIOS).optional().describe(FROM_QUESTIONS),
      quality: z.enum(PRO_QUALITIES).optional().describe(FROM_QUESTIONS),
      continue_token: z.string().max(8_000).optional().describe('From an earlier result of this tool, copied exactly.'),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    _meta: { ui: { resourceUri: VIDEO_CARD_URI } },
  }, (a, ctx) => makeVideoFlow({ caller, tokens, ctx }, {
    zillowUrl: a.zillow_url, homeId: a.home_id, style: a.style, continueToken: a.continue_token,
    answers: {
      ...(a.represents_home === undefined ? {} : { represents: a.represents_home }),
      ...(a.length_seconds ? { duration: a.length_seconds } : {}), ...(a.format ? { aspect: a.format } : {}), ...(a.quality ? { quality: a.quality } : {}),
    },
  }));

  server.registerTool('get_home_video', {
    title: 'Get a home video',
    description: 'Whether a home video is ready, with its watch and download links. Making one takes a few minutes. Free.',
    inputSchema: z.object({
      video_id: z.string().optional().describe('From make_home_video. Omit for the latest one.'),
      continue_token: z.string().max(8_000).optional().describe('Only the Next5 card sends this. Leave out.'),
    }),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, (a, ctx) => getVideoFlow({ caller, tokens, ctx }, a.video_id, a.continue_token));
}
