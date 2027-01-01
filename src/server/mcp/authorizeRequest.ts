// server-only — never import from a 'use client' file.

import { asHttpError, checkAuthorize, type AuthorizeRequest } from './oauthStore';

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The /authorize query (or a POST body that carries it) as an AuthorizeRequest. */
export const requestOf = (get: (k: string) => unknown): AuthorizeRequest => ({
  clientId: str(get('client_id')),
  redirectUri: str(get('redirect_uri')),
  codeChallenge: str(get('code_challenge')),
  codeChallengeMethod: str(get('code_challenge_method')),
  responseType: str(get('response_type')),
  scope: str(get('scope')) || undefined,
  resource: str(get('resource')) || undefined,
});

/** checkAuthorize for the connect screen's own API: a bad request is an error there, never a redirect. */
export const requireAuthorize = (r: AuthorizeRequest): Promise<{ clientName: string }> =>
  checkAuthorize(r).catch((err: unknown) => {
    throw asHttpError(err);
  });
