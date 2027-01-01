import { SplitWords } from '../../../motion/SplitWords';
import { AUDIENCE_COPY, type Audience } from './copy';
import { CheckIcon, VolumeOffIcon, VolumeOnIcon, ZillowIcon } from './icons';

/** Home videos made with Next5 on 2026-12-30, 20 seconds each. They play one after the other (script.ts). */
const TOURS = ['tour-meridian', 'tour-bell', 'tour-nw78'] as const;

function HeroDemo() {
  return (
    <div className="v3stage" data-intro="2" data-intro-lift="64" data-tilt-zone="">
      <div className="v3tour js-tour" data-tilt="">
        <div className="v3tour-screen">
          {TOURS.map((name, i) => (
            <video
              key={name}
              className={`v3tour-vid js-tour-video${i === 0 ? ' on' : ''}`}
              src={`/videos/listing/${name}.mp4`}
              poster={i === 0 ? `/videos/listing/${name}.webp` : undefined}
              aria-label={`Home video ${i + 1} of ${TOURS.length}`}
              playsInline
              muted
              preload="none"
            />
          ))}

          <button className="v3mute-btn js-mute-btn" aria-label="Turn sound on" type="button">
            <span className="v3mute-off"><VolumeOffIcon /></span>
            <span className="v3mute-on"><VolumeOnIcon /></span>
          </button>
          <div className="v3tour-bars" aria-hidden="true">
            {TOURS.map((name) => <span key={name}><i className="js-tour-bar" /></span>)}
          </div>
        </div>
      </div>
      <div className="v3side-card v3timer mini">
        <b>Time you spent</b>
        <div className="big-n">3 clicks</div>
      </div>
    </div>
  );
}

export function HeroSection({ audience }: { audience: Audience }) {
  const c = AUDIENCE_COPY[audience];
  return (
    <section className="v3hero">
      <div className="v3wrap v3hero-grid">
        <div>
          <h1 data-intro-split="">
            <SplitWords className="js-h1a" text={c.h1} />
            <SplitWords className="l2" text="Zero editing." />
          </h1>
          <p className="v3lede js-sub" data-intro="3">{c.sub}</p>

          <form className="v3linkbox js-form" autoComplete="off">
            <label htmlFor="link1">Your Zillow link</label>
            <span className="v3linkfield">
              <ZillowIcon />
              <input id="link1" className="js-input" type="text" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby="link1-error" enterKeyHint="go" placeholder={c.ph} />
            </span>
            <p id="link1-error" className="v3linkerr" role="alert" hidden />
            <button className="v3btn v3btn-signal" type="submit">Make my free video</button>
          </form>

          <div className="v3fine" data-intro="4">
            <span><CheckIcon />Free video, no card</span>
          </div>

          <div className="v3stars" data-intro="5">
            <span className="v3stat-pill">
              <b className="js-statnum">{c.statNum}</b>
              <span className="js-stattext"> {c.statText}</span>
            </span>
            <span className="v3src js-src">{c.src}</span>
          </div>
        </div>
        <HeroDemo />
      </div>
    </section>
  );
}
