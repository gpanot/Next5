import Link from 'next/link';

const LegalLink = ({ to, children }: { to: string; children: string }) => (
  <Link href={`/legal/${to}`} target="_blank" className="underline transition-colors duration-200 hover:text-app-ink">{children}</Link>
);

/** What the button next to it agrees to (SIGN_UP_CONSENTS). No boxes to check. `action`: what the user does, "continuing". */
export const AgreementNotice = ({ action }: { action: string }) => (
  <p className="text-[12px] leading-relaxed text-app-muted">
    By {action}, you agree to our <LegalLink to="terms">Terms</LegalLink>, <LegalLink to="privacy">Privacy Policy</LegalLink> and <LegalLink to="ai-and-face-data">AI & face data</LegalLink> notice.
  </p>
);
