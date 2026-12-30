// server-only — never import from a 'use client' file.
// The home video tools of the Next5 MCP server. The logic is in homeVideos.ts.

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { PRO_DURATIONS, PRO_PROMPT_MAX, PRO_RATIOS, PRO_RATIO_USE } from '../../lib/proVideo';
import { addHome, getHomeVideo, makeHomeVideo } from './homeVideos';
import type { McpCaller } from './oauthStore';
import { run } from './toolResult';

export const HOME_INSTRUCTIONS = `Home videos (real estate): a short cinematic tour made from a home's own photos.
Flow: add_home with the Zillow link (or the address, then the user uploads photos at home_url) -> make_home_video without "confirmed" -> ask the user to confirm length, format and style, every time, offering their last choice -> make_home_video with confirmed: true (1 credit) -> get_home_video when they ask if it is ready.
Photos attached to the chat cannot be used: they are added at home_url.`;

const formats = PRO_RATIOS.map((r) => `${r} to post on ${PRO_RATIO_USE[r]}`).join('; ');

export function registerHomeTools(server: McpServer, caller: McpCaller): void {
  server.registerTool('add_home', {
    title: 'Add a home',
    description: 'Adds a home for a video, from its Zillow link (photos are imported) or its address (the user then uploads photos at the returned home_url). '
      + 'The same link or address again returns the same home and its photo count. Can take up to a minute. Free.',
    inputSchema: {
      zillow_url: z.string().max(500).optional().describe('The Zillow page of one home.'),
      address: z.string().max(120).optional().describe('Street address, when there is no Zillow link.'),
      represents_home: z.boolean().describe('True only when the user said they represent this home (agent or owner). Ask if they have not.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  }, (a) => run(() => addHome(caller, { zillowUrl: a.zillow_url, address: a.address, representsHome: a.represents_home })));

  server.registerTool('make_home_video', {
    title: 'Make a home video',
    description: 'Step 1: call without "confirmed" to get the length and format options, the user\'s last choice, the style and the cost; nothing is made. '
      + 'Step 2: after the user answered, call with their choices and confirmed: true. Next5 picks the best photos and starts the video. Costs 1 credit, given back if it fails. '
      + 'Ask for every video, even when the last choice is known.',
    inputSchema: {
      home_id: z.string().describe('From add_home.'),
      length_seconds: z.literal([...PRO_DURATIONS]).optional().describe('The length the user picked.'),
      format: z.enum(PRO_RATIOS).optional().describe(`The format the user picked: ${formats}.`),
      style: z.string().max(PRO_PROMPT_MAX).optional().describe('What the video should look like, in the user\'s words. Omit to use the style shown in step 1.'),
      confirmed: z.boolean().optional().describe('True only after the user confirmed length, format and cost for this video.'),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  }, (a) => run(() => makeHomeVideo(caller, { homeId: a.home_id, lengthSeconds: a.length_seconds, format: a.format, style: a.style, confirmed: a.confirmed })));

  server.registerTool('get_home_video', {
    title: 'Get a home video',
    description: 'Whether a home video is ready, with its watch and download links. Making one takes a few minutes. Free.',
    inputSchema: { video_id: z.string().optional().describe('From make_home_video. Omit for the latest one.') },
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, (a) => run(() => getHomeVideo(caller, a.video_id)));
}
