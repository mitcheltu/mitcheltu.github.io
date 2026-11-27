import { describe, it, expect } from 'vitest';
import { bobAt, fovOffset, DEFAULT_BOB } from './headBob';

const CFG = DEFAULT_BOB;

describe('bobAt', () => {
  it('is completely still when the player is not moving', () => {
    // The point of driving bob by distance rather than time: standing still
    // must not sway, no matter how far you have walked previously.
    for (const d of [0, 1.3, 7.9, 240]) {
      expect(bobAt(d, 0, CFG)).toEqual({ y: 0, roll: 0 });
    }
  });

  it('is zero at the start of a stride', () => {
    const b = bobAt(0, CFG.referenceSpeed, CFG);
    expect(b.y).toBeCloseTo(0, 10);
    expect(b.roll).toBeCloseTo(0, 10);
  });

  it('dips twice vertically per stride but rolls once', () => {
    const s = CFG.referenceSpeed;
    // Quarter and three-quarter stride are the vertical extremes, and they
    // point opposite ways — two footfalls.
    expect(bobAt(CFG.strideLength * 0.25, s, CFG).y).toBeCloseTo(
      CFG.amplitudeY,
      6,
    );
    expect(bobAt(CFG.strideLength * 0.75, s, CFG).y).toBeCloseTo(
      -CFG.amplitudeY,
      6,
    );
    // Roll peaks once, at mid-stride.
    expect(bobAt(CFG.strideLength * 0.5, s, CFG).roll).toBeCloseTo(
      CFG.amplitudeRoll,
      6,
    );
  });

  it('repeats every two strides', () => {
    const s = CFG.referenceSpeed;
    const a = bobAt(0.4, s, CFG);
    const b = bobAt(0.4 + CFG.strideLength * 2, s, CFG);
    expect(b.y).toBeCloseTo(a.y, 6);
    expect(b.roll).toBeCloseTo(a.roll, 6);
  });

  it('scales amplitude with speed', () => {
    const d = CFG.strideLength * 0.25;
    const slow = bobAt(d, CFG.referenceSpeed * 0.25, CFG);
    const fast = bobAt(d, CFG.referenceSpeed, CFG);
    expect(Math.abs(slow.y)).toBeLessThan(Math.abs(fast.y));
    expect(slow.y).toBeCloseTo(CFG.amplitudeY * 0.25, 6);
  });

  it('clamps amplitude at the reference speed rather than growing forever', () => {
    const d = CFG.strideLength * 0.25;
    const atRef = bobAt(d, CFG.referenceSpeed, CFG);
    const wayOver = bobAt(d, CFG.referenceSpeed * 10, CFG);
    expect(wayOver.y).toBeCloseTo(atRef.y, 10);
  });

  it('never exceeds the configured amplitudes', () => {
    for (let d = 0; d < 20; d += 0.037) {
      const b = bobAt(d, CFG.referenceSpeed * 3, CFG);
      expect(Math.abs(b.y)).toBeLessThanOrEqual(CFG.amplitudeY + 1e-12);
      expect(Math.abs(b.roll)).toBeLessThanOrEqual(CFG.amplitudeRoll + 1e-12);
    }
  });

  it('is pure — same inputs, same output', () => {
    expect(bobAt(3.21, 2.5, CFG)).toEqual(bobAt(3.21, 2.5, CFG));
  });
});

describe('fovOffset', () => {
  it('does not zoom at or below walking speed', () => {
    expect(fovOffset(0, CFG)).toBe(0);
    expect(fovOffset(CFG.referenceSpeed, CFG)).toBe(0);
  });

  it('reaches the full kick at sprint speed', () => {
    expect(fovOffset(CFG.fovReferenceSpeed, CFG)).toBeCloseTo(CFG.fovKick, 6);
  });

  it('ramps monotonically between walk and sprint', () => {
    const mid = (CFG.referenceSpeed + CFG.fovReferenceSpeed) / 2;
    const v = fovOffset(mid, CFG);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(CFG.fovKick);
  });

  it('clamps above sprint speed', () => {
    expect(fovOffset(CFG.fovReferenceSpeed * 5, CFG)).toBeCloseTo(CFG.fovKick, 6);
  });
});
