import { describe, it, expect } from 'vitest';
import {
  DEFAULT_PIXEL,
  PIXEL_LIMITS,
  resolvePixelParams,
  clarityForPhase,
  CLARITY_BY_PHASE,
  CLARITY_EASE,
} from './pixelParams';
import type { Phase } from '@/state/experienceStore';

describe('default parameters', () => {
  it('uses blocks big enough to see but small enough to stay readable', () => {
    expect(DEFAULT_PIXEL.pixelSize).toBeGreaterThanOrEqual(3);
    expect(DEFAULT_PIXEL.pixelSize).toBeLessThanOrEqual(10);
  });

  it('reduces the palette', () => {
    // Snapping UVs alone just looks like a low-resolution render. The palette
    // reduction is what makes it read as pixel art.
    expect(DEFAULT_PIXEL.posterize).toBeGreaterThan(0);
    expect(DEFAULT_PIXEL.colorLevels).toBeLessThan(32);
  });

  it('dithers, so gradients stipple instead of banding', () => {
    expect(DEFAULT_PIXEL.dither).toBeGreaterThan(0);
  });

  it('keeps the block edge subtle', () => {
    expect(DEFAULT_PIXEL.edge).toBeLessThan(0.3);
  });
});

describe('resolvePixelParams', () => {
  it('returns the defaults when given nothing', () => {
    expect(resolvePixelParams()).toEqual(DEFAULT_PIXEL);
  });

  it('applies overrides', () => {
    expect(resolvePixelParams({ pixelSize: 8 }).pixelSize).toBe(8);
  });

  it('rounds the block size to whole pixels', () => {
    // A fractional block size makes some blocks a pixel wider than others, and
    // the uneven grid is immediately visible.
    expect(resolvePixelParams({ pixelSize: 4.6 }).pixelSize).toBe(5);
    expect(Number.isInteger(resolvePixelParams({ pixelSize: 3.2 }).pixelSize)).toBe(true);
  });

  it('never allows a zero or negative block size', () => {
    expect(resolvePixelParams({ pixelSize: 0 }).pixelSize).toBe(
      PIXEL_LIMITS.pixelSize.min,
    );
    expect(resolvePixelParams({ pixelSize: -9 }).pixelSize).toBe(
      PIXEL_LIMITS.pixelSize.min,
    );
  });

  it('clamps the block size so the screen cannot become one giant square', () => {
    expect(resolvePixelParams({ pixelSize: 9999 }).pixelSize).toBe(
      PIXEL_LIMITS.pixelSize.max,
    );
  });

  it('keeps at least two colour levels', () => {
    // One level would quantise the entire render to a single flat colour.
    expect(resolvePixelParams({ colorLevels: 0 }).colorLevels).toBe(2);
    expect(resolvePixelParams({ colorLevels: 1 }).colorLevels).toBe(2);
  });

  it('rounds colour levels to whole steps', () => {
    expect(Number.isInteger(resolvePixelParams({ colorLevels: 7.4 }).colorLevels)).toBe(
      true,
    );
  });

  it('clamps the 0…1 knobs', () => {
    const over = resolvePixelParams({ posterize: 5, dither: 5, edge: 5 });
    expect(over.posterize).toBe(1);
    expect(over.dither).toBe(1);
    expect(over.edge).toBe(1);

    const under = resolvePixelParams({ posterize: -5, dither: -5, edge: -5 });
    expect(under.posterize).toBe(0);
    expect(under.dither).toBe(0);
    expect(under.edge).toBe(0);
  });

  it('does not mutate the defaults', () => {
    const before = JSON.stringify(DEFAULT_PIXEL);
    resolvePixelParams({ pixelSize: 20, posterize: 1 });
    expect(JSON.stringify(DEFAULT_PIXEL)).toBe(before);
  });
});

describe('clarity by phase', () => {
  it('renders the chess board cleanly when you sit down at it', () => {
    // The reason this exists: pieces are unreadable at full block size, and
    // reading the board is the entire point of walking over to it.
    expect(clarityForPhase('FOCUS_CHESS')).toBe(1);
  });

  it('keeps the full filter while walking around', () => {
    expect(clarityForPhase('EXPLORING')).toBe(0);
    expect(clarityForPhase('GATE')).toBe(0);
  });

  it('keeps the full filter during the sprint', () => {
    // The track is about motion, not fine detail. Sharpening there would cost
    // the look for nothing.
    expect(clarityForPhase('FOCUS_TRACK')).toBe(0);
  });

  it('partially clears at the pond, where you look at the catch', () => {
    const pond = clarityForPhase('FOCUS_POND');
    expect(pond).toBeGreaterThan(0);
    expect(pond).toBeLessThan(1);
  });

  it('covers every phase, so a new one cannot silently fall through', () => {
    const phases: Phase[] = [
      'GATE',
      'EXPLORING',
      'FOCUS_CHESS',
      'FOCUS_POND',
      'FOCUS_TRACK',
    ];
    for (const p of phases) {
      expect(CLARITY_BY_PHASE[p]).toBeTypeOf('number');
    }
  });

  it('keeps every clarity value in range', () => {
    for (const value of Object.values(CLARITY_BY_PHASE)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });

  it('eases fast enough to feel responsive but not as a hard cut', () => {
    // Time to close 95% of the gap: -ln(0.05) / rate.
    const settleSeconds = Math.log(1 / 0.05) / CLARITY_EASE;
    expect(settleSeconds).toBeGreaterThan(0.15);
    expect(settleSeconds).toBeLessThan(0.6);
  });
});
