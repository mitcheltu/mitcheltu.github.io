'use client';
import { useEffect, useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useMatch } from '@/state/matchStore';
import { sideToMove } from '@/lib/chessGame';
import { LEVELS } from '@/engine/levels';
import { Leaderboard } from '../Leaderboard';

/**
 * The match HUD: whose turn, how it ended, and the one place a name is asked
 * for.
 *
 * Also owns the rule that walking away abandons the game — the same shape
 * DashHUD uses for the sprint. Putting it here rather than in experienceStore
 * keeps the dependency pointing UI → store, and keeps the engine worker out of
 * the world's core state module.
 *
 * See docs/specs/2026-08-20-chess-policy-value-engine-design.md §9.
 */
export function ChessMatch() {
  const phase = useExperience((s) => s.phase);
  const back = useExperience((s) => s.back);
  const {
    stage,
    fen,
    playerColor,
    level,
    thinking,
    status,
    result,
    netKind,
    canSubmit,
    submitting,
    submitted,
    error,
    begin,
    abandon,
    submit,
  } = useMatch();
  const [name, setName] = useState('');

  const at = phase === 'FOCUS_CHESS';

  // Leaving the board ends the game and cancels any search still running.
  useEffect(() => {
    if (!at) abandon();
  }, [at, abandon]);

  if (!at || stage === 'SETUP') return null;

  const yourTurn = sideToMove(fen) === playerColor;

  return (
    <aside
      data-testid="chess-match"
      className="fixed right-6 top-1/2 z-30 flex max-h-[80vh] w-[min(22rem,90vw)] -translate-y-1/2 flex-col gap-4 overflow-auto bg-black/70 p-6 text-[var(--paper)] backdrop-blur"
    >
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--paper)]/60">
          {LEVELS[level].label} · {playerColor === 'w' ? 'White' : 'Black'}
        </p>

        {stage === 'PLAYING' && (
          <p className="mt-2 text-lg font-semibold">
            {thinking ? 'Thinking…' : yourTurn ? 'Your move' : 'Waiting…'}
          </p>
        )}

        {stage === 'OVER' && (
          <p className="mt-2 text-lg font-semibold">
            {result === 'win'
              ? 'You won.'
              : result === 'loss'
                ? 'You lost.'
                : `Drawn — ${status}.`}
          </p>
        )}
      </div>

      {netKind && (
        <p className="font-mono text-xs text-[var(--paper)]/50">
          {netKind === 'neural' ? 'Playing: neural net' : 'Playing: fallback brain'}
        </p>
      )}

      {error && (
        <p className="border border-[var(--bloom)]/40 bg-[var(--bloom)]/10 p-3 text-xs text-[var(--paper)]/85">
          {error}
        </p>
      )}

      {canSubmit && !submitted && (
        <div className="flex flex-col gap-2">
          <label
            htmlFor="chess-win-name"
            className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--paper)]/60"
          >
            Name
          </label>
          <input
            id="chess-win-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            className="border border-[var(--paper)]/25 bg-transparent px-3 py-2 font-mono text-sm outline-none focus:border-[var(--bloom)]"
          />
          <button
            onClick={() => submit(name)}
            disabled={submitting || name.trim().length === 0}
            className="bg-[var(--bloom)] px-4 py-2 font-mono text-xs uppercase tracking-[0.18em] text-[#11100e] disabled:opacity-40"
          >
            {submitting ? 'Posting…' : 'Post the win'}
          </button>
        </div>
      )}

      {submitted && (
        <p className="font-mono text-xs text-[var(--bloom)]">Posted. Nice game.</p>
      )}

      {stage === 'OVER' && (
        <div className="flex gap-2">
          <button
            onClick={() => begin(playerColor, level)}
            className="flex-1 border border-[var(--paper)]/25 px-4 py-2 font-mono text-xs uppercase tracking-[0.18em] hover:border-[var(--bloom)]"
          >
            Play again
          </button>
          <button
            onClick={back}
            className="flex-1 border border-[var(--paper)]/25 px-4 py-2 font-mono text-xs uppercase tracking-[0.18em] hover:border-[var(--bloom)]"
          >
            Get up
          </button>
        </div>
      )}

      {stage === 'OVER' && <Leaderboard board="beat-the-engine" />}
    </aside>
  );
}
