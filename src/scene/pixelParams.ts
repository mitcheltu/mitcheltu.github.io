// Tuning for the pixelation filter.
//
// Kept out of the shader so the numbers can be validated and adjusted without
// touching GLSL.

import type { Phase } from '@/state/experienceStore';

export interface PixelParams {
  /** Width of one output pixel, in device pixels. Larger = chunkier. */
  pixelSize: number;
  /** Levels per colour channel. Low values posterise into a limited palette,
   *  which is what makes it read as pixel art rather than as a blurry render. */
  colorLevels: number;
  /** How much of the posterisation to apply, 0…1. */
  posterize: number;
  /** Strength of the ordered-dither that hides banding, 0…1. */
  dither: number;
  /** Darkening at the edge of each block, 0…1. Suggests a chunky pixel grid
   *  without drawing literal gridlines. */
  edge: number;
}

export const DEFAULT_PIXEL: PixelParams = {
  pixelSize: 5,
  colorLevels: 12,
  posterize: 0.85,
  dither: 0.5,
  edge: 0.12,
};

export const PIXEL_LIMITS = {
  pixelSize: { min: 1, max: 32 },
  colorLevels: { min: 2, max: 64 },
  posterize: { min: 0, max: 1 },
  dither: { min: 0, max: 1 },
  edge: { min: 0, max: 1 },
} as const;

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/** Clamp a partial override into something the shader can render sensibly. */
export function resolvePixelParams(
  overrides: Partial<PixelParams> = {},
): PixelParams {
  const p = { ...DEFAULT_PIXEL, ...overrides };
  return {
    // Rounded: a fractional block size makes some blocks a pixel wider than
    // others, and the uneven grid is immediately visible.
    pixelSize: Math.round(
      clamp(p.pixelSize, PIXEL_LIMITS.pixelSize.min, PIXEL_LIMITS.pixelSize.max),
    ),
    colorLevels: Math.round(
      clamp(p.colorLevels, PIXEL_LIMITS.colorLevels.min, PIXEL_LIMITS.colorLevels.max),
    ),
    posterize: clamp(p.posterize, PIXEL_LIMITS.posterize.min, PIXEL_LIMITS.posterize.max),
    dither: clamp(p.dither, PIXEL_LIMITS.dither.min, PIXEL_LIMITS.dither.max),
    edge: clamp(p.edge, PIXEL_LIMITS.edge.min, PIXEL_LIMITS.edge.max),
  };
}

// ---------------------------------------------------------------------------
// Clarity
//
// How much the filter backs off, per phase. 0 = full pixelation, 1 = a clean
// render.
//
// The pixelation is atmosphere, and atmosphere must not fight legibility. A
// chess board at 5px blocks is genuinely hard to read — you cannot tell a
// bishop from a pawn — and the entire reason to walk over and sit down at it is
// to read it. So focusing the board dissolves the filter, and stepping away
// brings it back.
//
// Deliberately NOT applied to the sprint: the track is about motion, and it
// needs no fine detail read off it. Sharpening there would cost the look for
// nothing.
// ---------------------------------------------------------------------------

export const CLARITY_BY_PHASE: Record<Phase, number> = {
  GATE: 0,
  EXPLORING: 0,
  // Reading the board is the whole point of being here.
  FOCUS_CHESS: 1,
  // The catch gauge is DOM, but you still want to see the fish on the line.
  FOCUS_POND: 0.6,
  // Motion, not detail. Keep the texture.
  FOCUS_TRACK: 0,
  // Writing a letter: the mailbox should be crisp behind the form.
  FOCUS_MAIL: 0.6,
};

export function clarityForPhase(phase: Phase): number {
  return CLARITY_BY_PHASE[phase] ?? 0;
}

/** How fast clarity eases in and out, as an exponential rate constant.
 *  Roughly a third of a second to settle — fast enough to feel responsive,
 *  slow enough to read as focusing rather than as a hard cut. */
export const CLARITY_EASE = 9;
