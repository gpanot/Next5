import { createMcpHandler, isLegacyRequest, WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
import { CORS_HEADERS, preflight, unauthorized } from '../../../src/server/mcp/oauthHttp';
import { publicOrigin, resolveAccessToken, type McpCaller } from '../../../src/server/mcp/oauthStore';
import { createNext5Server } from '../../../src/server/mcp/server';

// get_post_ideas may write a new batch of ideas (the Content page's route allows 300 s too).
export const maxDuration = 300;

/** Chat apps on MCP 2025-11-25 and before (`initialize` first). They cannot show our forms. */
async function answerOlder(req: Request, caller: McpCaller): Promise<Response> {
  const server = createNext5Server(caller, publicOrigin(req));
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  try {
    const res = await transport.handleRequest(req);
    return new Response(res.body, { status: res.status, headers: res.headers });
  } finally {
    // JSON mode: the response is complete once handleRequest resolves.
    await server.close().catch(() => undefined);
  }
}

/** MCP 2026-07-28: every request stands alone, and a tool can ask the user questions. */
const answerCurrent = (req: Request, caller: McpCaller): Promise<Response> =>
  createMcpHandler(() => createNext5Server(caller, publicOrigin(req)), { legacy: 'reject', responseMode: 'json' }).fetch(req);

/**
 * /api/mcp — Next5 for Claude: a stateless MCP server over HTTP (JSON responses). Every request carries a bearer token
 * from /api/oauth/token; without one, the 401 points Claude to the OAuth discovery documents.
 */
async function handle(req: Request): Promise<Response> {
  const caller = await resolveAccessToken(req);
  if (!caller) return unauthorized(req);
  const res = (await isLegacyRequest(req)) ? await answerOlder(req, caller) : await answerCurrent(req, caller);
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

/**
 * No server-to-client SSE stream: a stateless server closes it as soon as it opens, and clients (MCP Inspector) then
 * reconnect in a loop. The spec lets a server answer GET with 405 instead.
 */
const noStream = () => new Response(null, { status: 405, headers: { ...CORS_HEADERS, Allow: 'POST, DELETE, OPTIONS' } });

export const POST = handle;
export const GET = noStream;
export const DELETE = handle;
export const OPTIONS = preflight;
