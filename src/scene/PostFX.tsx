'use client';
import { EffectComposer, DepthOfField, HueSaturation } from '@react-three/postprocessing';

// Tilt-shift miniature look: focus on the garden centre and blur only the
// far foreground/background, plus a slight saturation pop.
//
// Tuning knobs (all on <DepthOfField>):
//   target      — world point kept sharp ([x,y,z]); aim at the garden centre.
//   focalLength — width of the in-focus band; LARGER = more of the scene sharp.
//   bokehScale  — blur strength; LOWER = subtler. Set to 0 to disable blur.
//   height      — internal resolution of the effect (perf vs quality).
export function PostFX() {
  return (
    <EffectComposer>
      <DepthOfField
        target={[0, 0.3, 1.2]}
        focalLength={0.4}
        bokehScale={0.5}
        height={480}
      />
      <HueSaturation saturation={0.15} />
    </EffectComposer>
  );
}
