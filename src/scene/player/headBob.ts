// View bob. Pure — no three.js, no React, no clock.
//
// The single decision that makes bob feel like walking rather than like a sine
// wave bolted to a camera: the phase is driven by **distance travelled**, not by
// elapsed time.
//
// Time-driven bob keeps swaying while you stand still, and — worse — keeps its
// rhythm when you change speed, so a sprint looks like a slow walk played back
// faster. Distance-driven bob freezes mid-stride the moment you stop, and its
// cadence rises naturally with speed because you cover ground faster.

export interface BobConfig {
  /** World units per stride. Two footfalls per full cycle. */
  strideLength: number;
  /** Peak vertical displacement at full speed, in world units. */
  amplitudeY: number;
  /** Peak roll at full speed, in radians. */
  amplitudeRoll: number;
  /** Speed at which bob reaches full amplitude. */
  referenceSpeed: number;
  /** Extra vertical FOV, in degrees, at full sprint. */
  fovKick: number;
  /** Speed at which the FOV kick is fully applied. */
  fovReferenceSpeed: number;
}

export const DEFAULT_BOB: BobConfig = {
  strideLength: 1.55,
  amplitudeY: 0.055,
  amplitudeRoll: 0.011,
  referenceSpeed: 3.4,
  fovKick: 6,
  fovReferenceSpeed: 6.2,
};

export interface BobOffsets {
  /** Vertical offset to add to eye height. */
  y: number;
  /** Roll, in radians, to add to camera Z rotation. */
  roll: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Bob offsets for a player who has walked `distance` total units and is
 * currently moving at `speed`.
 *
 * Vertical bobs twice per stride (one dip per footfall); roll bobs once, so the
 * body leans alternately onto each leg.
 */
export function bobAt(
  distance: number,
  speed: number,
  cfg: BobConfig = DEFAULT_BOB,
): BobOffsets {
  const scale = clamp01(speed / cfg.referenceSpeed);
  if (scale === 0) return { y: 0, roll: 0 };

  const phase = (distance / cfg.strideLength) * Math.PI;
  return {
    y: cfg.amplitudeY * scale * Math.sin(2 * phase),
    roll: cfg.amplitudeRoll * scale * Math.sin(phase),
  };
}

/** Additional field of view, in degrees, for the current speed. Only the part
 *  of the speed above a walk contributes, so ordinary walking never zooms. */
export function fovOffset(speed: number, cfg: BobConfig = DEFAULT_BOB): number {
  const over = speed - cfg.referenceSpeed;
  if (over <= 0) return 0;
  const range = cfg.fovReferenceSpeed - cfg.referenceSpeed;
  if (range <= 0) return cfg.fovKick;
  return cfg.fovKick * clamp01(over / range);
}
