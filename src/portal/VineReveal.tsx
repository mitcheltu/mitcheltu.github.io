'use client';
import { useEffect, useRef, useState } from 'react';
import { drawUngrowing, HANDOFF_KEY, makeVines, type PortalHandoff } from './vines';

/**
 * The second half of the portal: arriving from the home page through the
 * name, the screen is still covered in the vines that grew there. They hold
 * until the world has drawn, then ungrow from the same point to reveal it.
 */
export function VineReveal() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    // The handoff is only cleared once the reveal is over: effects can run twice in development.
    const finish = () => {
      try { window.sessionStorage.removeItem(HANDOFF_KEY); } catch { /* nothing to clear */ }
      document.body.style.background = '';
      delete document.body.dataset.entry;
      setDone(true);
    };
    let handoff: PortalHandoff | null = null;
    try { handoff = JSON.parse(window.sessionStorage.getItem(HANDOFF_KEY) ?? 'null') as PortalHandoff | null; } catch { handoff = null; }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !handoff || Date.now() - handoff.at > 60_000 || reduced) { finish(); return; }

    document.body.dataset.entry = 'portal';
    const W = window.innerWidth, H = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    // The same vines, from the same points along the name, scaled to this window.
    const sources = (handoff.sources ?? [[handoff.x / handoff.w, handoff.y / handoff.h]]).map(([fx, fy]) => ({ x: fx * W, y: fy * H }));
    const vines = makeVines(W, H, sources, dpr);
    drawUngrowing(ctx, vines, 0);

    let raf = 0, start = 0;
    const frame = (t: number) => {
      if (!start) start = t;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (drawUngrowing(ctx, vines, (t - start) / 1000)) { finish(); return; }
      raf = requestAnimationFrame(frame);
    };
    const go = () => {
      if (raf || start) return;
      document.body.style.background = '';
      // One more frame so the world is on screen under the first gap.
      raf = requestAnimationFrame(frame);
    };
    if (window.__worldReady) go();
    window.addEventListener('world:ready', go);
    const fallback = window.setTimeout(go, 9000);
    return () => {
      window.removeEventListener('world:ready', go);
      window.clearTimeout(fallback);
      if (raf) cancelAnimationFrame(raf);
      document.body.style.background = '';
      delete document.body.dataset.entry;
    };
  }, []);

  if (done) return null;
  return <canvas ref={ref} className="world-vines" aria-hidden="true" />;
}
