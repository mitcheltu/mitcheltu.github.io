import { describe, it, expect } from 'vitest';
import { OVERVIEW_POSE, INTRO_POSE, chessPose, focusPoseForTable } from './cameraPoses';

describe('cameraPoses', () => {
  it('exposes 6-number intro/overview/chess poses', () => {
    for (const p of [INTRO_POSE, OVERVIEW_POSE, chessPose('w'), chessPose('b')]) expect(p).toHaveLength(6);
  });
  it('frames white and black from opposite sides of the station', () => {
    expect(chessPose('w')[2]).toBeLessThan(3); // camera south of the station
    expect(chessPose('b')[2]).toBeGreaterThan(3); // camera north of the station
  });
  it('focusPoseForTable looks at the table top and sits in front of+above it', () => {
    const p = focusPoseForTable([2, 0, 1]);
    // target is the table position lifted to the tabletop
    expect(p.slice(3)).toEqual([2, 0.6, 1]);
    // camera is offset +Z and up from the target
    expect(p[0]).toBeCloseTo(2, 5);     // same X (no rotation)
    expect(p[1]).toBeGreaterThan(0.6);  // above
    expect(p[2]).toBeGreaterThan(1);    // in front (+Z)
  });
  it('rotationY swings the camera offset around the table', () => {
    const front = focusPoseForTable([0, 0, 0]);
    const side = focusPoseForTable([0, 0, 0], Math.PI / 2);
    expect(side[0]).toBeCloseTo(front[2] - 0, 1); // X now carries the +Z offset
  });
});
