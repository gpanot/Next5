/** Nav, footer and sticky mobile CTA for homepage v3. */
import Link from 'next/link';
import { MCP_GUIDE } from '../../shared/sitePaths';

/** `home`: the page the section links point to. Empty on the homepage itself, so they only scroll. */
export function SiteNav({ home = '' }: { home?: string }) {
  return (
    <header className="v3nav">
      <div className="v3wrap">
        <a className="v3logo" href={`${home}#top`}>NEXT<span>5</span></a>
        <nav className="v3nav-links" aria-label="Main">
          <a href={`${home}#pricing`}>Pricing</a>
          {/* Full page load: the homepage motion script must not outlive the homepage. */}
          <a className="v3nav-always" href={MCP_GUIDE}>MCP Guide</a>
          <a href={`${home}#faq`}>Questions</a>
        </nav>
        <div className="v3nav-right">
          <Link className="v3login" href="/app/login">Log in</Link>
          <a className="v3btn v3btn-sm" href={`${home}#top`}>Get my free video</a>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="v3footer">
      <div className="v3wrap">
        <div>
          <span className="v3logo">NEXT<span>5</span></span>
          <p style={{ marginTop: '8px' }}>Videos and posts for realtors, made from your Zillow listings.</p>
        </div>
        <nav aria-label="Footer">
          <a href={MCP_GUIDE}>MCP guide</a>
          <a href="/legal/terms">Terms</a>
          <a href="/legal/privacy">Privacy</a>
          <a href="mailto:hello@next5.ai">Contact</a>
        </nav>
      </div>
    </footer>
  );
}

export function StickyCta() {
  return (
    <div className="v3sticky-cta js-sticky-cta">
      <a className="v3btn v3btn-signal" href="#top">Make my free video</a>
    </div>
  );
}
