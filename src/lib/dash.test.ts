import { describe, it, expect } from 'vitest';
import {
  idleDash,
  startDash,
  press,
  tick,
  progress,
  minStridesFor,
  TRACK_LENGTH,
  MAX_SPEED,
  type DashState,
  type Side,
} from './dash';

/** Run the event with a fixed cadence, alternating feet correctly. */
function runAt(intervalMs: number, maxMs = 60_000): DashState {
  let s = startDash(0);
  let t = 0;
  let side: Side = 'left';
  while (s.status === 'running' && t < maxMs) {
    t += intervalMs;
    s = tick(s, t);
    if (s.status !== 'running') break;
    s = press(s, side, t);
    side = side === 'left' ? 'right' : 'left';
  }
  return s;
}

describe('lifecycle', () => {
  it('starts idle and ignores presses until started', () => {
    const s = idleDash();
    expect(s.status).toBe('idle');
    expect(press(s, 'left', 100)).toEqual(s);
    expect(tick(s, 100)).toEqual(s);
  });

  it('begins at the start line, stationary', () => {
    const s = startDash(1000);
    expect(s.status).toBe('running');
    expect(s.distance).toBe(0);
    expect(s.speed).toBe(0);
  });
});

describe('alternating cadence', () => {
  it('builds speed from alternating presses', () => {
    let s = startDash(0);
    s = press(s, 'left', 0);
    s = press(s, 'right', 130);
    s = press(s, 'left', 260);
    expect(s.speed).toBeGreaterThan(0);
    expect(s.strides).toBe(3);
    expect(s.stumbles).toBe(0);
  });

  it('punishes mashing one key instead of alternating', () => {
    let s = startDash(0);
    s = press(s, 'left', 0);
    s = press(s, 'right', 130);
    const before = s.speed;
    s = press(s, 'right', 260);
    expect(s.speed).toBeLessThan(before);
    expect(s.stumbles).toBe(1);
  });

  it('makes mashing strictly worse than alternating over a whole run', () => {
    let alternating = startDash(0);
    let mashing = startDash(0);
    let side: Side = 'left';
    for (let t = 0; t <= 3000; t += 130) {
      alternating = press(tick(alternating, t), side, t);
      mashing = press(tick(mashing, t), 'left', t);
      side = side === 'left' ? 'right' : 'left';
    }
    expect(alternating.distance).toBeGreaterThan(mashing.distance * 3);
  });

  it('goes faster at a quicker cadence', () => {
    const quick = runAt(110);
    const slow = runAt(220);
    expect(quick.elapsed).toBeGreaterThan(0);
    expect(quick.elapsed).toBeLessThan(slow.elapsed);
  });

  it('rewards a steady rhythm over a ragged one at the same average rate', () => {
    // The core of the mechanic: same number of presses over the same window,
    // but one runner keeps time and the other does not.
    let steady = startDash(0);
    let ragged = startDash(0);
    let side: Side = 'left';

    let steadyT = 0;
    let raggedT = 0;
    for (let i = 0; i < 24; i++) {
      steadyT += 150;
      // Alternating 60ms/240ms averages the same 150ms, but is ragged.
      raggedT += i % 2 === 0 ? 60 : 240;

      steady = press(tick(steady, steadyT), side, steadyT);
      ragged = press(tick(ragged, raggedT), side, raggedT);
      side = side === 'left' ? 'right' : 'left';
    }
    expect(steady.speed).toBeGreaterThan(ragged.speed);
  });

  it('never exceeds the top speed however fast the keys are hit', () => {
    let s = startDash(0);
    let side: Side = 'left';
    for (let t = 0; t < 2000; t += 5) {
      s = press(tick(s, t), side, t);
      side = side === 'left' ? 'right' : 'left';
      expect(s.speed).toBeLessThanOrEqual(MAX_SPEED + 1e-9);
    }
  });
});

describe('tick', () => {
  it('covers ground while moving', () => {
    let s = startDash(0);
    s = press(s, 'left', 0);
    s = press(s, 'right', 130);
    const moved = tick(s, 230);
    expect(moved.distance).toBeGreaterThan(0);
  });

  it('bleeds speed when the player stops pressing', () => {
    let s = startDash(0);
    s = press(s, 'left', 0);
    s = press(s, 'right', 130);
    const fast = s.speed;
    for (let t = 230; t <= 2000; t += 100) s = tick(s, t);
    expect(s.speed).toBeLessThan(fast * 0.5);
  });

  it('finishes exactly at the line and records a time', () => {
    const s = runAt(130);
    expect(s.status).toBe('finished');
    expect(s.distance).toBe(TRACK_LENGTH);
    expect(s.elapsed).toBeGreaterThan(0);
    expect(progress(s)).toBe(1);
  });

  it('produces a time in a believable range for a good run', () => {
    const s = runAt(120);
    expect(s.elapsed).toBeGreaterThan(8);
    expect(s.elapsed).toBeLessThan(20);
  });

  it('ignores further ticks once finished', () => {
    const done = runAt(130);
    expect(tick(done, done.updatedAt + 5000)).toEqual(done);
  });

  it('survives a backgrounded tab without teleporting the runner', () => {
    let s = startDash(0);
    s = press(s, 'left', 0);
    s = press(s, 'right', 120);
    // A 30-second gap must not instantly complete the race.
    s = tick(s, 30_000);
    expect(s.distance).toBeLessThan(TRACK_LENGTH);
  });
});

describe('minStridesFor', () => {
  it('demands more keypresses for more ground', () => {
    expect(minStridesFor(100)).toBeGreaterThan(minStridesFor(50));
  });

  it('is satisfied by a genuine run', () => {
    const s = runAt(130);
    expect(s.strides).toBeGreaterThanOrEqual(minStridesFor(TRACK_LENGTH));
  });

  it('rejects a run that claims the distance with far too few presses', () => {
    expect(minStridesFor(TRACK_LENGTH)).toBeGreaterThan(5);
  });
});
