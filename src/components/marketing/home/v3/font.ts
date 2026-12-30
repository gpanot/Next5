import { Schibsted_Grotesk } from 'next/font/google';

/** Served from our own domain, so the page does not wait for Google's servers. styles.ts reads the variable. Not preloaded: pages that link here would fetch it too. */
export const schibsted = Schibsted_Grotesk({ variable: '--font-schibsted', subsets: ['latin'], display: 'swap', preload: false });
