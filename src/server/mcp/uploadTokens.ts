// server-only — never import from a 'use client' file.
// A short-lived pass our card uses to add photos to one home. The card has no Next5 session, so the pass says who and where.

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { HttpError } from '../http';

/** `startedAt` (ms) is when the photo step opened. Each photo is dated from it, which keeps their order. */
export type UploadPass = { userId: string; homeId: string; startedAt: number };

const TTL_MS = 2 * 3_600_000;

const key = (): Buffer => createHash('sha256').update(`mcp-photo-upload:${process.env.JWT_SECRET ?? 'dev-secret-change-in-production'}`).digest();
const sign = (body: string): Buffer => createHmac('sha256', key()).update(body).digest();

export const mintUploadPass = (pass: UploadPass): string => {
  const body = Buffer.from(JSON.stringify(pass)).toString('base64url');
  return `${body}.${sign(body).toString('base64url')}`;
};

export const readUploadPass = (token: string, now = Date.now()): UploadPass => {
  const expired = () => new HttpError(401, 'upload_expired', 'This photo step expired. Ask for the video again.');
  const [body = '', signature = ''] = token.split('.');
  const [given, wanted] = [Buffer.from(signature, 'base64url'), sign(body)];
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) throw expired();
  const pass = JSON.parse(Buffer.from(body, 'base64url').toString()) as UploadPass;
  if (now - pass.startedAt > TTL_MS) throw expired();
  return pass;
};
