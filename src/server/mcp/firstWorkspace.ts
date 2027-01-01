// server-only — never import from a 'use client' file.
// Someone who connects a chat app before they have any workspace: Allow also finishes their Next5 sign-up.

import { hasSignUpConsents } from '../../config/consents';
import { prisma } from '../../lib/db';
import { deriveFirstName } from '../../lib/firstName';
import { HttpError } from '../http';
import { setupWorkspace } from '../onboarding/account';
import type { Agreement } from '../onboarding/consents';
import { listConnectable, requireRealEstate } from './connectable';

/** Creates the user's Real Estate workspace and returns its id. Only for a user with no workspace, who accepted the terms. */
export const createFirstWorkspace = async (userId: string, email: string, agreement: Agreement): Promise<string> => {
  const [first] = await listConnectable(userId);
  // Made in another tab since the screen loaded.
  if (first) return first.id;
  if (!hasSignUpConsents(agreement.types)) throw new HttpError(400, 'consent_required', 'Accept the terms to connect.');
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { displayName: true } });
  if (!user) throw new HttpError(401, 'session_expired', 'Your session has expired. Sign in again.');
  await setupWorkspace(userId, { product: 'brand', firstName: user.displayName ?? deriveFirstName(email), businessName: '', industry: null, handle: null }, agreement);
  return (await requireRealEstate(userId)).id;
};
