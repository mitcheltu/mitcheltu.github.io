'use client';
import { cellIndex, MAX_CELLS_PER_FLUSH } from '@/lib/wornPaths';

// Client half of the worn-path system.
//
// The player's position is sampled on a timer rather than every frame — at 60fps
// a 30-second walk would be 1,800 samples covering maybe 40 distinct cells, so
// per-frame sampling is almost entirely redundant work.

/** Minimum gap between position samples. */
const SAMPLE_INTERVAL_MS = 250;
/** How often accumulated cells are sent to the server. */
const FLUSH_INTERVAL_MS = 15_000;

let pending: number[] = [];
let lastSample = 0;
let flushTimer: ReturnType<typeof setInterval> | null = null;

/** Called from the render loop; cheap and self-throttling. */
export function recordStep(x: number, z: number, now = Date.now()) {
  if (now - lastSample < SAMPLE_INTERVAL_MS) return;
  lastSample = now;

  const cell = cellIndex(x, z);
  if (cell < 0) return;
  // Consecutive samples in the same cell add nothing — the server counts a
  // visit, not a dwell.
  if (pending[pending.length - 1] === cell) return;
  if (pending.length >= MAX_CELLS_PER_FLUSH) return;
  pending.push(cell);
}

export function flushSteps(useBeacon = false) {
  if (pending.length === 0) return;
  const body = JSON.stringify({ cells: pending });
  pending = [];

  // On unload, fetch() is cancelled as the page tears down; sendBeacon is the
  // only thing guaranteed to survive it.
  if (useBeacon && typeof navigator !== 'undefined' && navigator.sendBeacon) {
    navigator.sendBeacon('/api/paths', new Blob([body], { type: 'application/json' }));
    return;
  }

  void fetch('/api/paths', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {
    // A dropped flush costs a few footprints. Never worth surfacing.
  });
}

/** Start periodic flushing. Returns a teardown that sends whatever is left. */
export function startPathReporting(): () => void {
  if (typeof window === 'undefined') return () => {};

  flushTimer ??= setInterval(() => flushSteps(false), FLUSH_INTERVAL_MS);

  const onHidden = () => {
    if (document.visibilityState === 'hidden') flushSteps(true);
  };
  document.addEventListener('visibilitychange', onHidden);

  return () => {
    document.removeEventListener('visibilitychange', onHidden);
    if (flushTimer) {
      clearInterval(flushTimer);
      flushTimer = null;
    }
    flushSteps(true);
  };
}

/** Test seam: drop accumulated state. */
export function resetPathReporting() {
  pending = [];
  lastSample = 0;
}
