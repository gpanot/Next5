import { SplitWords } from '../../../motion/SplitWords';
import { InViewVideo } from './InViewVideo';
import { ZillowIcon } from './icons';
import { reveal } from './reveal';

/**
 * "From your Zillow listing": four voiced videos the listing-video pipeline made, unedited,
 * from 2784 Bell Dr, Smyrna (25 photos). Files: public/videos/listing/bell-*.{mp4,webp}.
 * Names and lines match PRESET_META in src/server/realtorVideo/presets.ts.
 */
const VIDEOS = [
  { id: 'editorial', name: 'Editorial tour', line: 'Calm, magazine look. Ends on the price.' },
  { id: 'rate', name: 'Rate this house', line: 'Room by room. Asks viewers for a 1–10.' },
  { id: 'pov', name: 'POV: you live here', line: 'Told to the viewer, like they just moved in.' },
  { id: 'alert', name: 'New listing alert', line: 'Bright series look, photo cards and notes.' },
];

/** Styles offered in the app (OFFERED_PRESETS in src/server/realtorVideo/presets.ts); Pro Videos come on top. */
const STYLE_TOTAL = 5;

const STEPS = ['Share your Zillow link.', 'Wait 2 minutes.', 'Post on TikTok, Instagram and Facebook.'];

/** Last tile: a stack of style frames with the real total, plus Pro Videos. */
function MoreTemplates() {
  return (
    <div className="v3lv-card v3lv-more" {...reveal(2)}>
      <div className="v3lv-frame v3lv-more-frame">
        <div className="v3lv-stack" aria-hidden="true">
          {['pov', 'rate', 'alert'].map((id) => (
            <span key={id} style={{ backgroundImage: `url(/videos/listing/bell-${id}.webp)` }} />
          ))}
        </div>
        <p><b>{STYLE_TOTAL}</b><span>styles + Pro Videos</span></p>
      </div>
      <div className="v3lv-more-cap">
        <b>Plus Pro Videos</b>
        <span>A short cinematic tour made from your listing photos.</span>
      </div>
    </div>
  );
}

export function ListingVideosSection() {
  return (
    <section className="v3section" id="listing-videos">
      <div className="v3wrap">
        <div className="v3lv-top">
          <div {...reveal()}>
            <p className="v3eyebrow"><ZillowIcon size={18} />From your Zillow listing</p>
            <h2 data-split=""><SplitWords text="Your listing in. Your videos out." /></h2>
            <p className="v3lede">
              One listing (2784 Bell Dr, Smyrna, 25 photos), {VIDEOS.length} of our {STYLE_TOTAL} video styles. Fully automated: no hand-picked
              photos or hand-written copy. Voice, music and captions included.
            </p>
          </div>
          <ol className="v3mini-steps">
            {STEPS.map((step, i) => (
              <li key={step} {...reveal(i + 1)}><b>{i + 1}</b><span>{step}</span></li>
            ))}
          </ol>
        </div>
        <div className="v3lv-videos">
          {VIDEOS.map((video, i) => (
            <figure className="v3lv-card" key={video.id} {...reveal(i % 3)}>
              <div className="v3lv-frame">
                <InViewVideo
                  src={`/videos/listing/bell-${video.id}.mp4`}
                  poster={`/videos/listing/bell-${video.id}.webp`}
                  label={`${video.name} video made from the 2784 Bell Dr listing`}
                />
              </div>
              <figcaption>
                <b>{video.name}</b>
                <span>{video.line}</span>
              </figcaption>
            </figure>
          ))}
          <MoreTemplates />
        </div>
        <p className="v3lv-note" {...reveal()}>
          {STYLE_TOTAL} video styles made for real estate. Use any of them on every listing, or let Autopilot rotate them across your week. Pro Videos come on top.
        </p>
      </div>
    </section>
  );
}
