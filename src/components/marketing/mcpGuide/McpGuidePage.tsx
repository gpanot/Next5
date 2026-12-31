/** The guide for using Next5 from Claude or ChatGPT (MCP). Same look as homepage v3. Setup steps checked 2026-12-30 on the official Claude and OpenAI help pages. */
import Link from 'next/link';
import { PRO_MIN_PHOTOS, PRO_PRICE_LINE } from '../../../lib/proVideo';
import { schibsted } from '../home/v3/font';
import { SiteFooter, SiteNav } from '../home/v3/SiteChrome';
import { BASE_CSS } from '../home/v3/styles';
import { REAL_ESTATE_HOME } from '../shared/sitePaths';
import { ChatExample } from './ChatExample';
import { CopyLink } from './CopyLink';
import { GuideSteps, type GuideStep } from './GuideSteps';

/** Always the live address: Claude and ChatGPT cannot reach a local one. */
const MCP_URL = 'https://next5.giinger.com/api/mcp';

const LINK = 'font-semibold text-(--ink) underline underline-offset-4 transition-colors duration-200 hover:text-(--signal)';

const CLAUDE_STEPS: readonly GuideStep[] = [
  { title: 'Copy this link', body: <CopyLink url={MCP_URL} /> },
  {
    title: 'Open Claude on your computer',
    body: <p>Go to <a className={LINK} href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">your Claude connectors</a>. Click <b>Add</b>, then <b>Add custom connector</b>.</p>,
  },
  { title: 'Paste the link', body: <p>If Claude asks for a name, type Next5. Keep the other settings as they are and click through to <b>Add</b>.</p> },
  { title: 'Log in to Next5', body: <p>Click <b>Connect</b>. Log in with your Next5 email, pick your Real Estate workspace, and click <b>Allow</b>.</p> },
];

const FAQ = [
  { q: 'What does it cost?', a: `A video costs ${PRO_PRICE_LINE}. If a video fails, you get your credits back. Adding a home is free.` },
  { q: 'Can I use my own photos?', a: `Yes. Ask Claude for a video of your home and say you have photos. You can add the address, but you don’t have to. A Next5 card opens in the chat, and you add your photos there. You need at least ${PRO_MIN_PHOTOS}. Photos you attach to your message do not reach Next5, so put them on the card.` },
  { q: 'Will it post without asking me?', a: 'No. You get the video, and you choose where to post it.' },
  { q: 'Where do my videos go?', a: 'They stay in your Next5 account. The links in the chat stop working within a day, so open Next5 to find an older video.' },
  { q: 'Can I use it on my phone?', a: 'Yes, with Claude. Connect it on your computer first. Then open the Claude app on your phone and log in to the same account.' },
] as const;

function ChatGptHelp() {
  return (
    <div className="v3faq">
      <details>
        <summary>I use ChatGPT</summary>
        <div className="flex flex-col gap-3 pb-6">
          <p className="pb-0!">You need ChatGPT Business, Enterprise or Edu, on a computer. Your admin may have to add it for you.</p>
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            <li>Go to <a className={LINK} href="https://chatgpt.com/plugins" target="_blank" rel="noreferrer">ChatGPT plugins</a>. Click the plus button, then <b>Add custom MCP server</b>.</li>
            <li>Type Next5 as the name. Paste the link from step 1 as the <b>Server URL</b>.</li>
            <li>Pick <b>OAuth</b>. Read the warning, check the box, and click <b>Create as a plugin</b>.</li>
            <li>Install it and log in to Next5. In a new chat, type @ and pick Next5.</li>
          </ol>
        </div>
      </details>
    </div>
  );
}

export function McpGuidePage() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: BASE_CSS }} />
      <div id="home-v3-root" className={schibsted.variable}>
        <SiteNav home={REAL_ESTATE_HOME} />
        <main id="top" className="mx-auto flex max-w-[760px] flex-col gap-16 px-5 py-14 sm:gap-20 sm:py-20">
          <header className="flex flex-col gap-5">
            <h1 className="text-[clamp(36px,7vw,60px)]">Make listing videos in Claude</h1>
            <p className="text-[19px]">Connect Next5 to Claude once. After that, send Claude a Zillow link and it makes a video of the home.</p>
            <p>You need a <Link className={LINK} href="/start/brand">Next5 account</Link> and a Claude account. The free Claude plan works, but it only lets you add one custom connector.</p>
          </header>

          <section aria-labelledby="connect" className="flex flex-col gap-8">
            <h2 id="connect" className="text-[clamp(26px,4.5vw,36px)]!">Connect Next5</h2>
            <GuideSteps steps={CLAUDE_STEPS} />
            <ChatGptHelp />
          </section>

          <section aria-labelledby="first-video" className="flex flex-col gap-6">
            <h2 id="first-video" className="text-[clamp(26px,4.5vw,36px)]!">Make your first video</h2>
            <p>Start a new chat. Click <b>+</b>, then <b>Connectors</b>, and check that Next5 is on. Then talk to Claude like this:</p>
            <ChatExample />
          </section>

          <section aria-labelledby="questions" className="flex flex-col gap-6">
            <h2 id="questions" className="text-[clamp(26px,4.5vw,36px)]!">Questions</h2>
            <div className="v3faq">
              {FAQ.map(({ q, a }) => (
                <details key={q}><summary>{q}</summary><p>{a}</p></details>
              ))}
            </div>
          </section>
        </main>
        <SiteFooter />
      </div>
    </>
  );
}
