/** The guide for using Next5 from Claude or ChatGPT (MCP). Same look as homepage v3. Setup steps checked 2027-01-01 on the official Claude and OpenAI help pages. */
import { CLAUDE_INSTALL_URL, MCP_URL } from '../../../lib/mcpInstall';
import { PRO_MIN_PHOTOS, PRO_PRICE_LINE } from '../../../lib/proVideo';
import { schibsted } from '../home/v3/font';
import { SiteFooter, SiteNav } from '../home/v3/SiteChrome';
import { BASE_CSS } from '../home/v3/styles';
import { REAL_ESTATE_HOME } from '../shared/sitePaths';
import { ChatExample } from './ChatExample';
import { CopyLink } from './CopyLink';
import { GuideSteps, type GuideStep } from './GuideSteps';

const LINK = 'font-semibold text-(--ink) underline underline-offset-4 transition-colors duration-200 hover:text-(--signal)';

const CLAUDE_STEPS: readonly GuideStep[] = [
  {
    title: 'Add Next5 to Claude',
    body: (
      <>
        <p>Claude opens with the name and link already filled in. Check them and click <b>Add</b>.</p>
        <a className="v3btn v3btn-signal v3btn-lg w-full transition-opacity duration-200 hover:opacity-90 sm:w-fit" href={CLAUDE_INSTALL_URL} target="_blank" rel="noreferrer">Connect to Claude</a>
      </>
    ),
  },
  { title: 'Type your email', body: <p>If Claude shows a <b>Connect</b> button, click it. Then type your email and click <b>Connect</b>. That’s it if you’re new. If you already have a Next5 account, we email you a 6-digit code: type it, then click <b>Allow</b>.</p> },
];

const FAQ = [
  { q: 'What does it cost?', a: `A video costs ${PRO_PRICE_LINE}. If a video fails, you get your credits back. Adding a home is free.` },
  { q: 'Can I use my own photos?', a: `Yes. Ask Claude for a video of your home and say you have photos. You can add the address, but you don’t have to. A Next5 card opens in the chat, and you add your photos there. You need at least ${PRO_MIN_PHOTOS}. Photos you attach to your message do not reach Next5, so put them on the card.` },
  { q: 'Will it post without asking me?', a: 'No. You get the video, and you choose where to post it.' },
  { q: 'Where do my videos go?', a: 'They stay in your Next5 account. The links in the chat stop working within a day, so open Next5 to find an older video.' },
  { q: 'Can I use it on my phone?', a: 'Yes, with Claude. Connect it on your computer first. Then open the Claude app on your phone and log in to the same account.' },
] as const;

function OtherWays() {
  return (
    <div className="v3faq">
      <details>
        <summary>The button doesn’t work</summary>
        <div className="flex flex-col gap-3 pb-6">
          <p className="pb-0!">Copy this link. Then go to <a className={LINK} href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">your Claude connectors</a>, click <b>Add</b>, then <b>Add custom connector</b>, and paste it. Type Next5 as the name.</p>
          <CopyLink url={MCP_URL} />
          <p className="pb-0!">On a Team or Enterprise plan, an owner has to add Next5 first.</p>
        </div>
      </details>
      <details>
        <summary>I use ChatGPT</summary>
        <div className="flex flex-col gap-3 pb-6">
          <p className="pb-0!">You need ChatGPT Business, Enterprise or Edu, on a computer. Your admin may have to add it for you.</p>
          <CopyLink url={MCP_URL} />
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            <li>Go to <a className={LINK} href="https://chatgpt.com/plugins" target="_blank" rel="noreferrer">ChatGPT plugins</a>. Click the plus button, then <b>Add custom MCP server</b>.</li>
            <li>Type Next5 as the name. Paste the link above as the <b>Server URL</b>.</li>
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
            <p>You need a Claude account. The free Claude plan works, but it only lets you add one custom connector. New to Next5? You create your account while you connect.</p>
          </header>

          <section aria-labelledby="connect" className="flex flex-col gap-8">
            <h2 id="connect" className="text-[clamp(26px,4.5vw,36px)]!">Connect Next5</h2>
            <GuideSteps steps={CLAUDE_STEPS} />
            <OtherWays />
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
