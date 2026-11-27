'use client';
import { useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useMatch, type Color } from '@/state/matchStore';
import { LEVEL_IDS, LEVELS } from '@/engine/levels';

/**
 * The chooser that stands between sitting down and playing.
 *
 * Two decisions, and they are deliberately weighted differently: colour is a
 * pair of radios you may never touch, while difficulty is the button that
 * starts the game. Making the level the commit means there is no third "begin"
 * click to find, and no way to start a match without having consciously picked
 * an opponent strength — which is the number the leaderboard scores.
 *
 * See docs/specs/2026-08-20-chess-policy-value-engine-design.md §9.
 */
export function ChessIntro() {
  const phase = useExperience((s) => s.phase);
  const stage = useMatch((s) => s.stage);
  const begin = useMatch((s) => s.begin);
  const [color, setColor] = useState<Color>('w');

  if (phase !== 'FOCUS_CHESS' || stage !== 'SETUP') return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center">
      <div className="w-[min(30rem,90vw)] bg-black/70 p-8 text-[var(--paper)] backdrop-blur">
        <p className="font-mono text-xs uppercase tracking-[0.35em] text-[var(--paper)]/60">
          The board
        </p>
        <h2 className="mt-3 text-3xl font-extrabold leading-none tracking-[-0.02em]">
          Play the engine
        </h2>

        <fieldset className="mt-8">
          <legend className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--paper)]/60">
            Your side
          </legend>
          <div className="mt-3 flex gap-3">
            {(['w', 'b'] as const).map((c) => (
              <label
                key={c}
                className={`flex-1 cursor-pointer border px-4 py-3 text-center font-mono text-sm ${
                  color === c
                    ? 'border-[var(--bloom)] bg-[var(--bloom)]/15 text-[var(--paper)]'
                    : 'border-[var(--paper)]/25 text-[var(--paper)]/70 hover:border-[var(--paper)]/50'
                }`}
              >
                <input
                  type="radio"
                  name="chess-color"
                  className="sr-only"
                  checked={color === c}
                  onChange={() => setColor(c)}
                />
                {c === 'w' ? 'White' : 'Black'}
              </label>
            ))}
          </div>
          <p className="mt-2 font-mono text-xs text-[var(--paper)]/50">
            {color === 'w' ? 'You open.' : 'The engine opens.'}
          </p>
        </fieldset>

        <div className="mt-8">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--paper)]/60">
            Opponent
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {LEVEL_IDS.map((id) => {
              const level = LEVELS[id];
              return (
                <button
                  key={id}
                  onClick={() => begin(color, id)}
                  className="group flex items-baseline justify-between gap-4 border border-[var(--paper)]/25 px-4 py-3 text-left hover:border-[var(--bloom)] hover:bg-[var(--bloom)]/10"
                >
                  <span className="font-mono text-sm">{level.label}</span>
                  <span className="flex-1 text-xs text-[var(--paper)]/60">
                    {level.blurb}
                  </span>
                  <span className="font-mono text-xs text-[var(--bloom)]">
                    {level.score} pt{level.score === 1 ? '' : 's'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-8 font-mono text-xs text-[var(--paper)]/40">
          Beat it and you can sign the leaderboard. Esc to walk away.
        </p>
      </div>
    </div>
  );
}
