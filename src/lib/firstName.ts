/** Derives a display name from an email address (e.g. "john.doe@example.com" → "John"). */
export const deriveFirstName = (email: string): string => {
  const local = (email.split('@')[0] ?? '').split(/[._\-+]/)[0] ?? '';
  return ((local.charAt(0).toUpperCase() + local.slice(1)).slice(0, 60)) || 'User';
};
