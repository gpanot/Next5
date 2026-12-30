/**
 * Business palette for Next5 (marketing + studio): Giinger's navy ink and indigo (2026-12-30, replaces
 * Ink & Coral). CSS tokens in app/globals.css mirror these values (tests/config/theme.test.ts keeps them in sync).
 * Accents, buttons and CTAs are indigo. Use THEME only where CSS variables can't reach:
 * emails, OG images, server-rendered SVG.
 */
export const THEME = {
  name: 'Giinger Indigo',
  ground: '#ffffff',
  panel: '#ffffff',
  sunken: '#f6f9fc',
  blush: '#f5f4ff',
  ink: '#0a2540',
  muted: '#425466',
  subtle: '#697386',
  line: '#e3e8ee',
  accent: '#635bff',
  accentInk: '#ffffff',
  cta: '#635bff',
  ctaInk: '#ffffff',
  success: '#1f7a57',
  warning: '#a36a12',
  danger: '#b3263e',
  info: '#3f5e8c',
} as const;
