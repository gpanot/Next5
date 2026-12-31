import { HttpError } from '../../../../src/server/http';
import { MAX_PHOTO_BYTES, savePhoto } from '../../../../src/server/mcp/homePhotos';
import { json, preflight } from '../../../../src/server/mcp/oauthHttp';

export const maxDuration = 60;

/** POST /api/mcp/photos?n=3 — one photo from our card in a chat. The bearer token is the card's upload pass, not the user's sign-in. */
export async function POST(req: Request): Promise<Response> {
  try {
    if (Number(req.headers.get('content-length') ?? 0) > MAX_PHOTO_BYTES) throw new HttpError(413, 'file_too_large', 'This photo is too large.');
    const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
    await savePhoto(token, Buffer.from(await req.arrayBuffer()), Number(new URL(req.url).searchParams.get('n')));
    return json({ saved: true });
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.code, message: err.message }, err.status);
    console.error('[mcp] photo upload failed:', err);
    return json({ error: 'server_error', message: 'Next5 could not save this photo. Try again.' }, 500);
  }
}

export const OPTIONS = preflight;
