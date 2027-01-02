/** Full-frame photos crossed by one continuous camera (flyCamera.ts), drawn on a canvas by flyShader.ts. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Sequence, cancelRender, continueRender, delayRender, interpolate, useCurrentFrame } from 'remotion';
import { cameraAt, halfView, planFlight, shotAt, type FlyShot } from './flyCamera';
import { createFlyRenderer, type FlyRenderer, type PhotoTexture, type ShotView } from './flyShader';
import { H, PanPhoto, W, ease, photoSrc } from './shared';
import type { VoicedBeat } from './voiced';

/** How long the shutter stays open around a frame, in frames each way. */
const SHUTTER = 0.4;
/** Blur samples by forward speed: a flight needs many, a slow drift looks the same with two and renders much faster. */
const samplesFor = (speed: number, cutting: boolean): number => (cutting || speed > 0.03 ? 20 : speed > 0.008 ? 8 : 2);

const loadPhoto = async (src: string): Promise<HTMLImageElement> => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = photoSrc(src);
  await image.decode().catch(() => { throw new Error(`Could not load photo ${src.split('?')[0]}`); });
  return image;
};

type Scene = { renderer: FlyRenderer; photos: PhotoTexture[] };

const drawFrame = ({ renderer, photos }: Scene, shots: FlyShot[], frame: number): void => {
  const { index, mix } = shotAt(shots, frame);
  const view = (i: number): ShotView => {
    const { aspect } = photos[i];
    const edges = { first: i === 0, last: i === shots.length - 1 };
    const at = (f: number) => cameraAt(shots[i], f, aspect, edges);
    return { photo: photos[i], wall: 1 + shots[i].depth, view: halfView(aspect), open: at(frame - SHUTTER), close: at(frame + SHUTTER) };
  };
  const a = view(index);
  const b = view(Math.min(shots.length - 1, index + 1));
  renderer.draw(a, b, mix, samplesFor(Math.abs(a.close[2] - a.open[2]), mix > 0));
};

/** Without WebGL the video still gets made, with the old slow push. */
const FlatPhotos = ({ shots }: { shots: FlyShot[] }) => (
  <>
    {shots.map((s, i) => (
      <Sequence key={`${s.photo}${i}`} from={s.from} durationInFrames={Math.max(1, s.to - s.from)}>
        <PanPhoto src={s.photo} frames={s.to - s.from} toScale={1.06} />
      </Sequence>
    ))}
  </>
);

type Props = {
  beats: VoicedBeat[];
  endPhoto: string;
  starts: number[];
  endF: number;
  total: number;
  /** CSS filter of the style (its colour grade). */
  filter?: string;
};

export const FlyPhotos = ({ beats, endPhoto, starts, endF, total, filter }: Props) => {
  const frame = useCurrentFrame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [scene, setScene] = useState<Scene | 'flat' | null>(null);
  const [handle] = useState(() => delayRender('Loading the fly-through photos'));
  // Timings are rebuilt on every frame with the same values: the plan only changes when they do.
  const key = JSON.stringify([beats.map((b) => [b.photo, b.room]), endPhoto, starts, endF, total]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shots = useMemo(() => planFlight(beats, endPhoto, { starts, endF, total }), [key]);

  useEffect(() => {
    let cancelled = false;
    const start = async () => {
      const renderer = canvas.current && createFlyRenderer(canvas.current);
      if (!renderer) return 'flat' as const;
      const images = await Promise.all(shots.map((s) => loadPhoto(s.photo)));
      return { renderer, photos: images.map(renderer.upload) };
    };
    start().then((next) => { if (!cancelled) setScene(next); }).catch(cancelRender);
    return () => { cancelled = true; };
  }, [shots]);

  useLayoutEffect(() => {
    if (!scene) return;
    if (scene !== 'flat') drawFrame(scene, shots, frame);
    continueRender(handle);
  }, [scene, shots, frame, handle]);

  return (
    <AbsoluteFill style={{ filter }}>
      {scene === 'flat' ? <FlatPhotos shots={shots} /> : <canvas ref={canvas} width={W} height={H} style={{ width: '100%', height: '100%' }} />}
    </AbsoluteFill>
  );
};

const TITLE_OUT = 6;

/** Holds the text of one shot and clears it just before the next one, so two titles never overlap in a cut. */
export const ShotText = ({ frames, children }: { frames: number; children: React.ReactNode }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [frames - TITLE_OUT - 2, frames - 2], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return <AbsoluteFill style={{ opacity }}>{children}</AbsoluteFill>;
};

/** Shade that gives way to the end card's own: fades out over `frames` ending at `endF`. */
export const UntilEnd = ({ endF, frames, children }: { endF: number; frames: number; children: React.ReactNode }) => (
  <AbsoluteFill style={{ opacity: 1 - ease(useCurrentFrame(), endF - frames, frames) }}>{children}</AbsoluteFill>
);
