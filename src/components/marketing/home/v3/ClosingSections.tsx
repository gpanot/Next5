import { PRICING } from '../../../../content/business/pricing';
import { SplitWords } from '../../../motion/SplitWords';
import { AUDIENCE_COPY, type Audience } from './copy';
import { ZillowIcon } from './icons';
import { reveal } from './reveal';

const FAQS = [
  { q: 'What if the videos aren’t good?', a: 'Swipe left and we make another. If a video gets your business wrong, we remake it free. And your first one costs nothing, so you’ll know before you pay.' },
  { q: 'Will people know it’s AI?', a: 'Yes. The videos are made with AI from your real photos. TikTok and Instagram ask you to turn on their AI label when you post.' },
  { q: 'Do you post for me?', a: 'Not yet. Today you post from your phone. With Lifetime, the caption is ready to copy. Posting to TikTok for you is coming next, and it will be part of Lifetime.' },
  { q: 'What do I need to start?', a: 'One link: your Zillow listing. That’s it.' },
  { q: 'Is there a subscription?', a: 'No. You start free and Lifetime is one payment. Nothing renews, so there is nothing to cancel. Every video you made stays yours.' },
  ...PRICING.faq,
];

export function FaqSection() {
  return (
    <section className="v3section" id="faq">
      <div className="v3wrap">
        <div className="v3section-head" {...reveal()}><h2 data-split=""><SplitWords text="Still on the fence?" /></h2></div>
        <div className="v3faq">
          {FAQS.map((faq, i) => (
            <details key={faq.q} open={i === 0} {...reveal(i)}>
              <summary>{faq.q}</summary>
              <p>{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FinalCtaSection({ audience }: { audience: Audience }) {
  return (
    <section className="v3final">
      <div className="v3wrap">
        <div className="v3final-box" {...reveal()}>
          <h2 data-split=""><SplitWords text="You have two options." /></h2>
          <div className="v3two">
            <p><b>Option 1:</b> keep telling yourself you&rsquo;ll post next week.</p>
            <p><b>Option 2:</b> paste your Zillow link and watch your first video in 2 minutes. Free.</p>
          </div>
          <form className="v3linkbox js-form2" autoComplete="off">
            <label htmlFor="link2">Your Zillow link</label>
            <span className="v3linkfield">
              <ZillowIcon />
              <input id="link2" className="js-input2" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby="link2-error" enterKeyHint="go" placeholder={AUDIENCE_COPY[audience].ph} />
            </span>
            <p id="link2-error" className="v3linkerr" role="alert" hidden />
            <button className="v3btn" type="submit">Make my free video</button>
          </form>
          <p className="v3fine-w">No card. Keep the video even if you never pay.</p>
        </div>
      </div>
    </section>
  );
}
