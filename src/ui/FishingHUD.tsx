'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Leaderboard } from './Leaderboard';
import { useExperience } from '@/state/experienceStore';
import { useFishing } from '@/state/fishingStore';
import {
  sectorSizeForHit,
  spinSpeedForHit,
  HITS_REQUIRED,
  FISH_MIN,
  FISH_MAX,
  type Fish,
} from '@/scene/fishing';

// DOM overlay for the fishing minigame: the "E to interact" prompt, the spinning
// timing ring (lock the hand in the green sector three times), and the catch
// gauge on the right showing how big the landed fish is within the possible range.

const SIZE = 220;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R = 86;

/** Point on the ring; angle in degrees, 0 = top, clockwise. */
function polar(r: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [CX + r * Math.sin(rad), CY - r * Math.cos(rad)];
}

/** SVG arc path spanning [start, start+size] degrees, clockwise. */
function arcPath(r: number, start: number, size: number): string {
  const [x0, y0] = polar(r, start);
  const [x1, y1] = polar(r, start + size);
  const largeArc = size > 180 ? 1 : 0;
  return `M ${x0} ${y0} A ${r} ${r} 0 ${largeArc} 1 ${x1} ${y1}`;
}

export function FishingHUD() {
  const phase = useExperience((s) => s.phase);
  const status = useFishing((s) => s.status);
  const hits = useFishing((s) => s.hits);
  const sectorStart = useFishing((s) => s.sectorStart);
  const fish = useFishing((s) => s.fish);
  const begin = useFishing((s) => s.begin);
  const exit = useFishing((s) => s.exit);

  const [angle, setAngle] = useState(0);
  const angleRef = useRef(0);

  // Leaderboard submission for the biggest catch.
  //
  // The outcome is stored against the fish it belongs to, so landing a new one
  // clears the previous result by derivation. Resetting it from an effect would
  // cost a cascading render for something the data already tells us.
  const [name, setName] = useState('');
  const [posting, setPosting] = useState(false);
  const [result, setResult] = useState<{ fish: Fish; error: string | null } | null>(null);
  const [refresh, setRefresh] = useState(0);

  const forThisFish = fish && result?.fish === fish ? result : null;
  const posted = forThisFish !== null && forThisFish.error === null;
  const postError = forThisFish?.error ?? null;

  const postCatch = useCallback(async () => {
    const current = useFishing.getState().fish;
    if (!current || posting) return;
    setPosting(true);
    try {
      const res = await fetch('/api/leaderboard/biggest-catch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, score: current.size }),
      });
      const body = await res.json();
      if (!res.ok || !body.ok) {
        setResult({ fish: current, error: body.reason ?? 'Could not post that catch.' });
        return;
      }
      setResult({ fish: current, error: null });
      setRefresh((r) => r + 1);
    } catch {
      setResult({ fish: current, error: 'Could not reach the leaderboard.' });
    } finally {
      setPosting(false);
    }
  }, [name, posting]);

  // Sync the minigame to the camera phase: arrive → prompt, leave → reset.
  useEffect(() => {
    if (phase === 'FOCUS_POND' && useFishing.getState().status === 'idle') begin();
    if (phase !== 'FOCUS_POND' && useFishing.getState().status !== 'idle') exit();
  }, [phase, begin, exit]);

  // Spin the hand while reeling.
  useEffect(() => {
    if (status !== 'reeling') return;
    angleRef.current = 0;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const speed = spinSpeedForHit(useFishing.getState().hits);
      angleRef.current = (angleRef.current + speed * dt) % 360;
      setAngle(angleRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [status]);

  const press = useCallback(() => {
    const s = useFishing.getState();
    if (s.status === 'ready') s.takeRod();
    else if (s.status === 'reeling') s.lockAt(angleRef.current);
    else if (s.status === 'caught') s.recast();
  }, []);

  // E (or space) drives the whole flow.
  useEffect(() => {
    if (phase !== 'FOCUS_POND') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'e' || e.key === 'E' || e.key === ' ') {
        e.preventDefault();
        press();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, press]);

  if (phase !== 'FOCUS_POND') return null;

  const sectorSize = sectorSizeForHit(hits);
  const fraction = fish ? fish.fraction : 0;

  return (
    <>
      {status === 'ready' && (
        <div className="fish-prompt">
          Press <kbd>E</kbd> to cast your line
        </div>
      )}

      {status === 'reeling' && (
        <div className="fish-ring" onClick={press} role="button" aria-label="Lock the line">
          <svg width={SIZE} height={SIZE}>
            <circle cx={CX} cy={CY} r={R} className="ring-track" />
            <path d={arcPath(R, sectorStart, sectorSize)} className="ring-green" />
            <g transform={`rotate(${angle} ${CX} ${CY})`}>
              <line x1={CX} y1={CY} x2={CX} y2={CY - R} className="ring-hand" />
            </g>
            <circle cx={CX} cy={CY} r={6} className="ring-hub" />
          </svg>
          <div className="fish-dots">
            {Array.from({ length: HITS_REQUIRED }, (_, i) => (
              <span key={i} className={i < hits ? 'dot on' : 'dot'} />
            ))}
          </div>
          <div className="fish-hint">
            Press <kbd>E</kbd> in the green · {hits}/{HITS_REQUIRED}
          </div>
        </div>
      )}

      {status === 'caught' && fish && (
        <aside className="fish-gauge">
          <h2>{fish.species}</h2>
          <p className="fish-size">{fish.size.toFixed(1)}″</p>
          <div className="gauge-row">
            <div className="gauge-bar">
              <div className="gauge-fill" style={{ height: `${fraction * 100}%` }} />
              <div className="gauge-marker" style={{ bottom: `${fraction * 100}%` }} />
            </div>
            <div className="gauge-scale">
              <span>{FISH_MAX}″</span>
              <span>{FISH_MIN}″</span>
            </div>
          </div>
          <p className="fish-again">
            Press <kbd>E</kbd> to cast again
          </p>
        </aside>
      )}

      <aside className="fixed bottom-6 left-6 z-20 w-72 bg-black/65 p-5 text-white backdrop-blur">
        {status === 'caught' && fish && !posted && (
          <form
            className="mb-4"
            onSubmit={(e) => {
              e.preventDefault();
              void postCatch();
            }}
          >
            <label
              htmlFor="catch-name"
              className="block font-mono text-[0.6rem] uppercase tracking-[0.2em] text-white/50"
            >
              Post this catch
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="catch-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={24}
                placeholder="Your name"
                className="min-w-0 flex-1 bg-white/10 px-3 py-2 font-mono text-xs outline-none placeholder:text-white/35 focus:bg-white/20"
              />
              <button
                type="submit"
                disabled={posting || name.trim().length === 0}
                className="bg-white px-3 py-2 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-black disabled:opacity-40"
              >
                {posting ? '…' : 'Post'}
              </button>
            </div>
            {postError && (
              <p role="alert" className="mt-2 font-mono text-[0.65rem] text-[var(--bloom)]">
                {postError}
              </p>
            )}
          </form>
        )}

        {posted && (
          <p className="mb-4 font-mono text-[0.6rem] uppercase tracking-[0.2em] text-white/50">
            Posted.
          </p>
        )}

        <Leaderboard board="biggest-catch" refreshKey={refresh} limit={8} />
      </aside>

      <style jsx>{`
        .fish-prompt,
        .fish-hint,
        .fish-again {
          color: #fff;
          text-shadow: 0 1px 4px #000;
          font-size: 15px;
          letter-spacing: 0.02em;
        }
        kbd {
          display: inline-block;
          min-width: 1.4em;
          padding: 1px 6px;
          border-radius: 5px;
          background: rgba(255, 255, 255, 0.9);
          color: #111;
          font-weight: 700;
          text-align: center;
          box-shadow: 0 1px 0 rgba(0, 0, 0, 0.4);
        }
        .fish-prompt {
          position: fixed;
          bottom: 48px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 20;
          padding: 10px 18px;
          border-radius: 9999px;
          background: rgba(0, 0, 0, 0.55);
          backdrop-filter: blur(6px);
        }
        .fish-ring {
          position: fixed;
          bottom: 40px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 20;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          cursor: pointer;
        }
        .ring-track {
          fill: rgba(0, 0, 0, 0.45);
          stroke: rgba(255, 255, 255, 0.25);
          stroke-width: 10;
        }
        .ring-green {
          fill: none;
          stroke: #36d36b;
          stroke-width: 12;
          stroke-linecap: round;
          filter: drop-shadow(0 0 4px rgba(54, 211, 107, 0.7));
        }
        .ring-hand {
          stroke: #ffd23b;
          stroke-width: 4;
          stroke-linecap: round;
        }
        .ring-hub {
          fill: #ffd23b;
        }
        .fish-dots {
          display: flex;
          gap: 10px;
        }
        .dot {
          width: 12px;
          height: 12px;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.25);
          border: 1px solid rgba(255, 255, 255, 0.5);
        }
        .dot.on {
          background: #36d36b;
          border-color: #36d36b;
          box-shadow: 0 0 8px rgba(54, 211, 107, 0.8);
        }
        .fish-gauge {
          position: fixed;
          right: 28px;
          top: 50%;
          transform: translateY(-50%);
          z-index: 20;
          width: 200px;
          padding: 20px;
          border-radius: 18px;
          background: rgba(0, 0, 0, 0.6);
          backdrop-filter: blur(8px);
          color: #fff;
          text-align: center;
        }
        .fish-gauge h2 {
          font-size: 18px;
          font-weight: 700;
          margin: 0;
        }
        .fish-size {
          font-size: 34px;
          font-weight: 800;
          margin: 4px 0 14px;
          color: #8fe3ff;
        }
        .gauge-row {
          display: flex;
          gap: 10px;
          justify-content: center;
          height: 180px;
        }
        .gauge-bar {
          position: relative;
          width: 26px;
          height: 100%;
          border-radius: 13px;
          background: linear-gradient(to top, #14324a, #2f6f9e);
          overflow: visible;
        }
        .gauge-fill {
          position: absolute;
          bottom: 0;
          left: 0;
          right: 0;
          border-radius: 13px;
          background: linear-gradient(to top, #36d36b, #8fe3ff);
        }
        .gauge-marker {
          position: absolute;
          left: -6px;
          right: -6px;
          height: 3px;
          background: #fff;
          box-shadow: 0 0 6px #fff;
        }
        .gauge-scale {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          font-size: 12px;
          color: rgba(255, 255, 255, 0.7);
        }
        .fish-again {
          margin-top: 14px;
        }
      `}</style>
    </>
  );
}
