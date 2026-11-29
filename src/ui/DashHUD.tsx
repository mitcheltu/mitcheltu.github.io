'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useDash } from '@/state/dashStore';
import { TRACK_LENGTH, type Side } from '@/lib/dash';
import { Leaderboard, PostScore } from './Leaderboard';
import { AgainIcon, ArrowIcon, CheckIcon, CloseIcon, PlayIcon, RunIcon } from './icons';
import { armGun, fireGun } from '@/lib/starterGun';
import { MY_100M } from '@/data/sprint';

const CALLS = { marks: 'On your marks', set: 'Get set', go: 'Go', false: 'False start' } as const;

interface Float { id: number; side: Side; ok: boolean }

/**
 * The 100 m. The starter calls you to your marks, then set, then fires the gun
 * after a pause you cannot guess; move before it and it is a false start.
 * Alternate left and right; every press throws up an arrow from its side of
 * the screen, green when it kept the rhythm and red when you hit the same key
 * twice and tripped. The keys are drawn, not explained, and there are pads to
 * tap on a touch screen.
 */
export function DashHUD() {
  const phase = useExperience((s) => s.phase);
  const { run, call, shots, start: startRun, press, reset, submit, submitting, submitted, error } = useDash();
  const [floats, setFloats] = useState<Float[]>([]);
  const [hit, setHit] = useState<Side | null>(null);
  const [posted, setPosted] = useState<string | undefined>();
  const [refresh, setRefresh] = useState(0);
  const nextId = useRef(0);

  const active = phase === 'FOCUS_TRACK';

  // Leave the event cleanly if the player backs out mid-run.
  useEffect(() => {
    if (!active) reset();
  }, [active, reset]);

  // The gun has to be armed from the gesture that starts the run, or the browser keeps it quiet.
  const start = useCallback(() => { armGun(); startRun(); }, [startRun]);
  useEffect(() => { if (shots > 0) fireGun(); }, [shots]);

  const step = useCallback((side: Side) => {
    const { run: before, call: now } = useDash.getState();
    if (before.status !== 'running' && now !== 'set') return;
    // Going on "set" is wrong whichever key it is.
    const ok = now !== 'set' && before.lastKey !== side;
    press(side);
    const id = nextId.current++;
    setFloats((f) => [...f.slice(-14), { id, side, ok }]);
    setHit(side);
    window.setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 950);
    window.setTimeout(() => setHit((h) => (h === side ? null : h)), 90);
  }, [press]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const { run: r, call: c } = useDash.getState();
      const waiting = r.status !== 'running' && (c === null || r.status === 'finished');
      if ((e.code === 'Space' || e.code === 'Enter') && waiting && !(e.target as Element | null)?.closest?.('input, textarea')) {
        e.preventDefault();
        start();
        return;
      }
      if (r.status !== 'running' && c !== 'set') return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); step('left'); }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); step('right'); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, start, step]);

  if (!active) return null;

  const pct = Math.min(100, (run.distance / TRACK_LENGTH) * 100);
  const clock = run.status === 'finished' ? run.elapsed : run.status === 'running' ? (run.updatedAt - run.startedAt) / 1000 : 0;

  return (
    <div className="w-ui">
      {call && call !== 'go' && run.status !== 'finished' && (
        <div className="fixed inset-x-0 top-[22vh] z-30 text-center pointer-events-none" role="status">
          <p key={call} className={`w-big w-call m-0 ${call === 'false' ? 'w-bad' : ''}`}>{CALLS[call]}</p>
        </div>
      )}
      {call === 'go' && run.status === 'running' && (
        <div className="fixed inset-x-0 top-[22vh] z-30 text-center pointer-events-none" role="status">
          <p key={shots} className="w-big w-call w-call-go w-good m-0">{CALLS.go}</p>
        </div>
      )}

      {run.status === 'idle' && call === null && (
        <div className="fixed inset-0 z-30 grid place-items-center pointer-events-none">
          <div className="w-panel w-stack items-center pointer-events-auto">
            <p className="w-row w-title m-0"><RunIcon size={24} /> 100M</p>
            <div className="w-stack gap-2" aria-label="Alternate left and right. The same key twice trips you.">
              <span className="w-row"><span className="w-demo"><span className="w-key">←</span><span className="w-key">→</span></span><CheckIcon className="w-good" /></span>
              <span className="w-row"><span className="w-row gap-1.5"><span className="w-key">←</span><span className="w-key">←</span></span><CloseIcon className="w-bad" /></span>
            </div>
            <button type="button" onClick={start} className="w-hexbtn" data-size="big" aria-label="Start" title="Start (Space)">
              <PlayIcon size={32} />
            </button>
            <a href={MY_100M.url} target="_blank" rel="noopener noreferrer" className="w-beat" aria-label={`${MY_100M.line} ${MY_100M.time} seconds. Watch the video.`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={MY_100M.thumbnail} alt="" width={120} height={68} />
              <span><PlayIcon size={12} /> {MY_100M.time.toFixed(2)}</span>
            </a>
          </div>
        </div>
      )}

      {(run.status === 'running' || call === 'set' || call === 'false') && (
        <>
          <div className="fixed left-1/2 top-6 z-30 w-[min(28rem,80vw)] -translate-x-1/2 text-center">
            <p className="w-big m-0" aria-live="off">{clock.toFixed(2)}</p>
            <div className="w-track mt-3" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
          </div>
          <div className="w-arrows" aria-hidden="true">
            {floats.map((f) => (
              <span key={f.id} className="w-arrow" data-ok={f.ok} style={f.side === 'left' ? { left: 'calc(50% - 150px)' } : { left: 'calc(50% + 86px)' }}>
                <ArrowIcon turn={f.side === 'left' ? 180 : 0} size={28} />
              </span>
            ))}
          </div>
          <div className="w-pads">
            {(['left', 'right'] as const).map((side) => (
              <button
                key={side}
                type="button"
                className="w-hexbtn"
                data-tone="dark"
                data-hit={hit === side}
                aria-label={side}
                onPointerDown={(e) => { e.preventDefault(); step(side); }}
              >
                <ArrowIcon turn={side === 'left' ? 180 : 0} size={34} />
              </button>
            ))}
          </div>
        </>
      )}

      {run.status === 'finished' && (
        <div className="fixed inset-0 z-30 grid place-items-center pointer-events-none">
          <div className="w-panel w-stack pointer-events-auto w-[min(22rem,88vw)]">
            <p className="w-big w-good m-0 text-center">{run.elapsed.toFixed(2)}</p>
            {!submitted
              ? <PostScore label="Post your time" busy={submitting} problem={error} onPost={async (name) => { await submit(name); if (!useDash.getState().error) { setPosted(name); setRefresh((r) => r + 1); } }} />
              : <p className="w-row w-good m-0 justify-center"><CheckIcon /></p>}
            <div className="w-row justify-center">
              <button type="button" onClick={start} className="w-hexbtn" aria-label="Run again" title="Run again (Space)"><AgainIcon /></button>
            </div>
            <Leaderboard board="dash-100m" refreshKey={refresh} you={posted} />
          </div>
        </div>
      )}

      {run.status === 'idle' && call === null && (
        <aside className="w-panel fixed bottom-6 right-6 z-30 w-64">
          <Leaderboard board="dash-100m" refreshKey={refresh} you={posted} />
        </aside>
      )}
    </div>
  );
}
