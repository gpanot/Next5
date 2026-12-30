// server-only — never import from a 'use client' file.
// How every tool of the Next5 MCP server answers: JSON text, or a message the chat app can relay.

import { HttpError } from '../http';

export const ok = (data: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] });

/** An answer our card reads too (src/mcpCard). Same data, once as text and once structured. */
export const okCard = (data: Record<string, unknown>) => ({ ...ok(data), structuredContent: data });

/** A tool's failure as text the chat app can relay (an HttpError's message is written for the user). */
export const failure = (err: unknown) => {
  const message = err instanceof HttpError ? err.message : 'Next5 had a problem doing that. Try again in a moment.';
  if (!(err instanceof HttpError) || err.status >= 500) console.error('[mcp] tool failed:', err);
  return { content: [{ type: 'text' as const, text: message }], isError: true };
};

export const run = async (fn: () => Promise<unknown>) => {
  try {
    return ok(await fn());
  } catch (err) {
    return failure(err);
  }
};
