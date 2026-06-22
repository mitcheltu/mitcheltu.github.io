'use client';
import { EffectComposer, DepthOfField, HueSaturation } from '@react-three/postprocessing';

// Tilt-shift miniature look: a shallow in-focus band + slight saturation pop.
export function PostFX() {
  return (
    <EffectComposer>
      <DepthOfField focusDistance={0.02} focalLength={0.05} bokehScale={6} height={480} />
      <HueSaturation saturation={0.15} />
    </EffectComposer>
  );
}
