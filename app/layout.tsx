import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Inter, Newsreader } from 'next/font/google';
import './globals.css';
import { SiteAnalytics } from '../src/components/analytics/SiteAnalytics';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  display: 'swap',
});

const bricolage = Bricolage_Grotesque({
  variable: '--font-bricolage',
  subsets: ['latin'],
  display: 'swap',
});

// Serif headings of the workspace only (globals.css, [data-workspace]): not preloaded, so other pages never fetch it.
const newsreader = Newsreader({
  variable: '--font-newsreader',
  subsets: ['latin'],
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'),
  title: 'Next5 — Photos of you that work as hard as you do',
  description: 'On-brand photos for professionals, every month, without a photoshoot.',
};

/** viewport-fit=cover is required so env(safe-area-inset-*) fires on iPhone notch/Dynamic Island */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // suppressHydrationWarning: the motion pre-paint script sets data-motion on <html> before React hydrates
    // (src/components/motion/MotionPrepaint.tsx). It only silences this element's own attributes.
    <html lang="en" className={`${inter.variable} ${bricolage.variable} ${newsreader.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="min-h-full antialiased">
        {children}
        <SiteAnalytics />
      </body>
    </html>
  );
}
