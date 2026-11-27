'use client';
import { useEffect, useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useDash } from '@/state/dashStore';
import { TRACK_LENGTH } from '@/lib/dash';
import { Leaderboard } from './Leaderboard';

/**
 * The 100m dash overlay.
 *
 * Key handling lives here rather than in the scene because the run is a DOM
 * interaction: the pointer is unlocked, there is a name field, and the keys are
 * the whole mechanic.
 */
export function DashHUD() {
  const phase = useExperience((s) => s.phase);
  const back = useExperience((s) => s.back);
  const { run, start, press, reset, submit, submitting, submitted, error } = useDash();
  const [name, setName] = useState('');
  const [refresh, setRefresh] = useState(0);

  const active = phase === 'FOCUS_TRACK';

  // Leave the event cleanly if the player backs out mid-run.
  useEffect(() => {
    if (!active) reset();
  }, [active, reset]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (run.status !== 'running') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        press('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        press('right');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, run.status, press]);

  if (!active) return null;

  const pct = Math.min(100, (run.distance / TRACK_LENGTH) * 100);

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center p-6">
      <div className="w-full max-w-2xl bg-black/65 p-6 text-white backdrop-blur">
        <div className="flex items-baseline justify-between">
          <h2 className="font-mono text-xs uppercase tracking-[0.25em] text-white/60">
            100m dash
          </h2>
          <button
            onClick={back}
            className="font-mono text-xs uppercase tracking-[0.18em] text-white/60 hover:text-white"
          >
            ← Leave
          </button>
        </div>

        {/* Course progress */}
        <div className="mt-4 h-2 w-full bg-white/15">
          <div
            className="h-full bg-[var(--bloom)] transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-2 flex justify-between font-mono text-[0.65rem] uppercase tracking-[0.16em] text-white/50">
          <span>{run.distance.toFixed(1)}m</span>
          <span>{run.speed.toFixed(1)} m/s</span>
          <span>{run.stumbles > 0 ? `${run.stumbles} stumbles` : 'clean'}</span>
        </div>

        {run.status === 'idle' && (
          <div className="mt-6">
            <p className="text-sm leading-relaxed text-white/80">
              Alternate <kbd className="text-[var(--bloom)]">←</kbd> and{' '}
              <kbd className="text-[var(--bloom)]">→</kbd> in a steady
              rhythm. Hitting the same key twice trips you, and a ragged cadence
              is slower than an even one — timing beats mashing.
            </p>
            <button
              onClick={start}
              className="mt-4 bg-white px-8 py-3 font-mono text-sm uppercase tracking-[0.2em] text-black"
            >
              On your marks
            </button>
          </div>
        )}

        {run.status === 'running' && (
          <p className="mt-6 font-mono text-3xl font-bold tabular-nums">
            {/* Driven by the simulation's own clock rather than by reading
                performance.now() during render, which would be impure. Track
                advances the run every frame, so this still counts up live. */}
            {((run.updatedAt - run.startedAt) / 1000).toFixed(2)}s
          </p>
        )}

        {run.status === 'finished' && (
          <div className="mt-6">
            <p className="font-mono text-4xl font-bold tabular-nums text-[var(--bloom)]">
              {run.elapsed.toFixed(2)}s
            </p>

            {!submitted ? (
              <form
                className="mt-4 flex flex-wrap items-center gap-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  await submit(name);
                  setRefresh((r) => r + 1);
                }}
              >
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={24}
                  placeholder="Your name"
                  aria-label="Your name"
                  className="bg-white/10 px-3 py-2 font-mono text-sm outline-none placeholder:text-white/35 focus:bg-white/20"
                />
                <button
                  type="submit"
                  disabled={submitting || name.trim().length === 0}
                  className="bg-white px-6 py-2 font-mono text-xs uppercase tracking-[0.2em] text-black disabled:opacity-40"
                >
                  {submitting ? 'Sending…' : 'Post time'}
                </button>
                <button
                  type="button"
                  onClick={start}
                  className="font-mono text-xs uppercase tracking-[0.18em] text-white/60 hover:text-white"
                >
                  Run again
                </button>
              </form>
            ) : (
              <div className="mt-4 flex items-center gap-4">
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-white/60">
                  Posted.
                </p>
                <button
                  onClick={start}
                  className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--bloom)]"
                >
                  Run again
                </button>
              </div>
            )}

            {error && (
              <p role="alert" className="mt-3 font-mono text-xs text-[var(--bloom)]">
                {error}
              </p>
            )}
          </div>
        )}

        <div className="mt-6">
          <Leaderboard board="dash-100m" refreshKey={refresh} />
        </div>
      </div>
    </div>
  );
}
