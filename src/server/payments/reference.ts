// server-only — never import from a 'use client' file.

import { randomInt } from 'node:crypto';

/** Unambiguous alphabet: no 0/O or 1/I, so references survive being read aloud or retyped. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const REFERENCE_PREFIX = 'N5';
const LENGTH = 8;

export const createReference = (): string => {
  let body = '';
  for (let i = 0; i < LENGTH; i += 1) body += ALPHABET[randomInt(ALPHABET.length)];
  return `${REFERENCE_PREFIX}${body}`;
};
