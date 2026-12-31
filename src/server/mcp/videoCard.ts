// server-only — never import from a 'use client' file.
// The home video card, as the page a chat app shows in the conversation (MCP Apps).
// The page is built from src/mcpCard by `npm run build:mcp-card`.

import { EXTENSION_ID, RESOURCE_MIME_TYPE, registerAppResource } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/server';
import { VIDEO_CARD_HTML } from './videoCardHtml.generated';

/** Chat apps save this address with the tool list. Never change it, or cards stop opening for connected users. */
export const VIDEO_CARD_URI = 'ui://next5/home-video.html';

/** Says we have cards. MCP asks for it, or a chat app may treat cards as not supported. registerAppTool does not add it. */
export const CARD_CAPABILITIES = { extensions: { [EXTENSION_ID]: {} } };

export const registerVideoCard = (server: McpServer, origin: string): void => {
  registerAppResource(server, 'Home video card', VIDEO_CARD_URI, { description: 'The questions before a home video, then its progress.' }, async () => ({
    contents: [{
      uri: VIDEO_CARD_URI, mimeType: RESOURCE_MIME_TYPE, text: VIDEO_CARD_HTML,
      // Claude's own font comes from outside, and the user's photos go to Next5. Everything else is in the page.
      _meta: { ui: { prefersBorder: false, csp: { connectDomains: [origin], resourceDomains: ['https://assets.claude.ai'] } } },
    }],
  }));
};
