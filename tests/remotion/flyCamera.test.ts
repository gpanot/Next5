import { describe, expect, it } from 'vitest';
import { HALF_CUT, cameraAt, halfView, planFlight, shotAt } from '../../src/remotion/realtor/flyCamera';
import type { RoomTag } from '../../src/remotion/realtor/types';

const rooms: RoomTag[] = ['exterior', 'exterior', 'living', 'kitchen', 'bedroom', 'bedroom', 'bathroom', 'yard'];
const starts = [6, 73, 182, 259, 323, 393, 400, 487];
const shots = planFlight(rooms.map((room, i) => ({ photo: `p${i}`, room })), 'end', { starts, endF: 588, total: 750 });
const ASPECTS = [0.5, 0.75, 1, 1.5, 1.78];

describe('planFlight', () => {
  it('covers the whole video without a hole', () => {
    expect(shots).toHaveLength(9);
    expect(shots[0].from).toBe(0);
    expect(shots[8].to).toBe(750);
    shots.slice(1).forEach((s, i) => expect(s.from).toBe(shots[i].to));
  });

  it('never repeats a move in two rooms in a row', () => {
    shots.slice(1, -1).forEach((s, i) => expect(s.move).not.toBe(shots[i].move));
  });
});

describe('cameraAt', () => {
  const everyFrame = (check: (shot: number, frame: number, aspect: number) => void) =>
    ASPECTS.forEach((aspect) => shots.forEach((s, i) => {
      for (let f = s.from - HALF_CUT; f <= s.to + HALF_CUT; f += 0.5) check(i, f, aspect);
    }));
  const at = (i: number, f: number, aspect: number) => cameraAt(shots[i], f, aspect, { first: i === 0, last: i === shots.length - 1 });

  it('never goes through the back wall', () => {
    everyFrame((i, f, aspect) => expect(at(i, f, aspect)[2]).toBeLessThan(1 + shots[i].depth));
  });

  it('never sees past the edge of the photo', () => {
    everyFrame((i, f, aspect) => {
      const [x, y, z] = at(i, f, aspect);
      const view = halfView(aspect);
      expect(z + (aspect / 2 - Math.abs(x)) / view.x).toBeGreaterThanOrEqual(1 - 1e-9);
      expect(z + (0.5 - Math.abs(y)) / view.y).toBeGreaterThanOrEqual(1 - 1e-9);
    });
  });

  it('speeds up into the cut', () => {
    const speed = (f: number) => at(2, f + 1, 1.5)[2] - at(2, f, 1.5)[2];
    expect(speed(shots[2].to - 1)).toBeGreaterThan(speed(shots[2].to - 30) * 5);
  });
});

describe('shotAt', () => {
  it('crossfades only around a cut', () => {
    expect(shotAt(shots, 100)).toEqual({ index: 1, mix: 0 });
    expect(shotAt(shots, 182)).toEqual({ index: 1, mix: 0.5 });
    expect(shotAt(shots, 749)).toEqual({ index: 8, mix: 0 });
  });
});
