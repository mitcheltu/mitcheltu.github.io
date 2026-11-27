'use client';
import { useMemo } from 'react';
import { EffectComposer } from '@react-three/postprocessing';
import { PixelateEffect } from './PixelateEffect';
import { clarityForPhase, type PixelParams } from './pixelParams';
import { useExperience } from '@/state/experienceStore';

// The world's entire post-processing stack: one custom pass.
//
// This has been through two predecessors. A tilt-shift depth-of-field sold a
// miniature-diorama look that the first-person rework abandoned — and blurring
// the top and bottom of the frame is actively hostile once the camera is a
// person's eyes. An abstract colour-blotch pass replaced it and was, in turn,
// too busy to look through while walking.
//
// The filter steps aside where it would fight legibility: sitting down at the
// chess board eases it away entirely, because reading the board is the whole
// reason to be there. See CLARITY_BY_PHASE in pixelParams.

export function PostFX({ params }: { params?: Partial<PixelParams> }) {
  // Rebuilding the Effect would recompile the shader, so it is memoised.
  //
  // The phase is read through a getter rather than a subscription: the effect
  // eases itself every frame inside update(), so React never needs to re-render
  // when focus changes, and nothing here mutates the memoised value.
  const effect = useMemo(
    () =>
      new PixelateEffect(params, () =>
        clarityForPhase(useExperience.getState().phase),
      ),
    [params],
  );

  return (
    <EffectComposer>
      <primitive object={effect} />
    </EffectComposer>
  );
}
