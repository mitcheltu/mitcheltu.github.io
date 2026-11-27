'use client';
import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';

/** Bounded resolution adaptation; no React state or allocations each frame. */
export function RenderBudget() {
  const setDpr = useThree(s => s.setDpr);
  const get = useThree(s => s.get);
  const sample = useRef({ frames: 0, seconds: 0, windows: 0 });
  useFrame((_, dt) => {
    if (dt > .15 || document.hidden) return;
    const s = sample.current;
    s.frames++; s.seconds += dt;
    if (s.seconds < 3) return;
    const fps = s.frames / s.seconds;
    s.frames = 0; s.seconds = 0; s.windows++;
    // Ignore warmup and shader compilation. Adjust at most once per 3 seconds.
    if (s.windows < 2) return;
    const current = get().viewport.dpr;
    const ceiling = Math.min(window.devicePixelRatio, 1);
    if (fps < 42 && current > .8) setDpr(Math.max(.8, current - .15));
    else if (fps > 58 && current < ceiling) setDpr(Math.min(ceiling, current + .05));
  });
  return null;
}
