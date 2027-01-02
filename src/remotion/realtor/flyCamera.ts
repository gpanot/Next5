/**
 * Camera path of the fly-through styles (Editorial, Luxury, Day). Pure maths, no React.
 * Each photo is treated as a room seen from its door: back wall, side walls, floor and ceiling (flyShader.ts).
 * The camera drifts slowly through a shot, accelerates into the back wall just before the cut, then slows down in the next room.
 */
import type { RoomTag } from './types';

export type CameraMove = 'in' | 'out' | 'left' | 'right' | 'rise';

/** `depth`: distance from the photo plane to the back wall, in photo-plane distances. */
export type FlyShot = { photo: string; from: number; to: number; move: CameraMove; depth: number };

export type CameraPosition = [x: number, y: number, z: number];

/** Frames of speed-up before a cut, of slow-down after it, and half the length of the crossfade between the two photos. */
const SPEED_UP = 9;
const SLOW_DOWN = 12;
export const HALF_CUT = 3;

/** Half the camera's view at distance 1 for a 9:16 frame on a photo of height 1. */
const HALF_VIEW = { x: 9 / 32, y: 0.5 };
const SIDE_TRAVEL = 0.09;
const RISE_TRAVEL = 0.06;

/** Outdoors there is no back wall close by: a shallower scene bends the sky and the lawn less. */
const DEPTH: Record<RoomTag, number> = {
  exterior: 0.6, porch: 0.6, yard: 0.65, aerial: 0.5, living: 1.2, kitchen: 1.2, feature: 1, bedroom: 1.1, bathroom: 0.9,
};

/** Preferred moves per room; the first one that differs from the shot before is used. */
const MOVES: Record<RoomTag, [CameraMove, CameraMove]> = {
  exterior: ['rise', 'in'], porch: ['in', 'rise'], yard: ['rise', 'out'], aerial: ['out', 'rise'],
  living: ['in', 'left'], kitchen: ['left', 'in'], feature: ['out', 'right'], bedroom: ['right', 'in'], bathroom: ['in', 'out'],
};

type Beat = { photo: string; room: RoomTag };
type Timing = { starts: number[]; endF: number; total: number };

/** One shot per beat, then the end photo, back to back from frame 0 to the last one. */
export const planFlight = (beats: readonly Beat[], endPhoto: string, { starts, endF, total }: Timing): FlyShot[] => {
  const shots: FlyShot[] = [];
  beats.forEach(({ photo, room }, i) => {
    const before = shots[i - 1]?.move;
    const move = i === 0 ? 'in' : (MOVES[room].find((m) => m !== before) ?? 'in');
    shots.push({ photo, from: i === 0 ? 0 : starts[i], to: starts[i + 1] ?? endF, move, depth: DEPTH[room] });
  });
  return [...shots, { photo: endPhoto, from: endF, to: total, move: 'out', depth: DEPTH.aerial }];
};

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Half the view on this photo: a photo narrower than 9:16 is cropped at the top and bottom instead of the sides. */
export const halfView = (aspect: number): { x: number; y: number } => {
  const x = Math.min(HALF_VIEW.x, aspect / 2);
  return { x, y: x * (HALF_VIEW.y / HALF_VIEW.x) };
};

/** The closest the camera may stay to the door without seeing past the photo's edge. */
const minZ = (x: number, y: number, aspect: number): number => {
  const view = halfView(aspect);
  return Math.max(0, 1 - (aspect / 2 - Math.abs(x)) / view.x, 1 - (0.5 - Math.abs(y)) / view.y);
};

type Edges = { first: boolean; last: boolean };

/** Where the camera is at `frame` (fractions allowed: motion blur samples between frames). */
export const cameraAt = (shot: FlyShot, frame: number, aspect: number, { first, last }: Edges): CameraPosition => {
  const length = Math.max(1, shot.to - shot.from);
  const t = smooth(clamp01((frame - shot.from) / length));
  const drift = shot.move === 'out' ? 0.5 - 0.34 * t : 0.16 + 0.26 * t;

  const slowDown = Math.min(SLOW_DOWN, length * 0.4);
  const arriving = first ? 0 : clamp01(1 - (frame - shot.from + HALF_CUT) / slowDown);
  const speedUp = Math.min(SPEED_UP, length * 0.3);
  const leaving = last ? 0 : Math.max(0, (frame - (shot.to - speedUp)) / (speedUp + HALF_CUT));

  const side = shot.move === 'left' ? 1 : shot.move === 'right' ? -1 : 0;
  const x = side * SIDE_TRAVEL * (1 - 2 * t);
  const y = shot.move === 'rise' ? RISE_TRAVEL * (2 * t - 1) : 0;
  // The flight ends 1.45 depths in, when the crossfade is over: close to the back wall (1 + depth) but still in front of it.
  const z = shot.depth * (drift - 0.16 * arriving ** 3 + (1.45 - drift) * Math.min(1, leaving) ** 2.6);
  return [x, y, Math.max(minZ(x, y, aspect), z)];
};

/** The shot on screen, and how far the crossfade to the next one is (0 = not started). */
export const shotAt = (shots: readonly FlyShot[], frame: number): { index: number; mix: number } => {
  const cut = shots.findIndex((s, i) => i < shots.length - 1 && Math.abs(frame - s.to) < HALF_CUT);
  if (cut >= 0) return { index: cut, mix: (frame - shots[cut].to + HALF_CUT) / (2 * HALF_CUT) };
  const index = shots.findLastIndex((s) => frame >= s.from);
  return { index: Math.max(0, index), mix: 0 };
};
