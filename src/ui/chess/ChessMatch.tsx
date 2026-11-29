'use client';
import { useEffect, useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useMatch } from '@/state/matchStore';
import { sideToMove } from '@/lib/chessGame';
import { LEVELS } from '@/engine/levels';
import { Leaderboard, PostScore } from '../Leaderboard';
import { AgainIcon, CheckIcon, CloseIcon, DrawIcon, KingIcon, SpinnerIcon, TrophyIcon, WarnIcon } from '../icons';

/**
 * The match, in a corner: whose turn (a king pulsing for you, a spinner while
 * the engine thinks), how it ended (a trophy, a cross, or two bars for a
 * draw), and on a win, the one place a name is asked for.
 *
 * Walking away abandons the game, the same rule as the sprint.
 *
 * See docs/specs/2026-08-20-chess-policy-value-engine-design.md §9.
 */
export function ChessMatch() {
  const phase = useExperience((s) => s.phase);
  const { stage, fen, moves, playerColor, level, thinking, status, result, canSubmit, submitting, submitted, error, begin, abandon, submit } = useMatch();
  const [refresh, setRefresh] = useState(0);
  const [posted, setPosted] = useState<string | undefined>();

  const at = phase === 'FOCUS_CHESS';

  // Leaving the board ends the game and cancels any search still running.
  useEffect(() => {
    if (!at) abandon();
  }, [at, abandon]);

  if (!at || stage === 'SETUP') return null;

  const yourTurn = sideToMove(fen) === playerColor;
  const ended = stage === 'OVER';
  const opening = stage === 'PLAYING' && moves.length === 0;

  return (
    <>
    {/* The game is on: a stamp across the board, then out of the way. */}
    {opening && (
      <div className="w-ui pointer-events-none fixed inset-x-0 top-[38%] z-30 text-center" role="status">
        <p key={`${playerColor}-${level}`} className="w-big w-call w-chess-stamp m-0">
          <span className="w-row justify-center gap-4">
            <KingIcon filled={playerColor === 'b'} size={48} />
            {yourTurn ? 'Your move' : 'Engine first'}
          </span>
        </p>
      </div>
    )}
    <aside data-testid="chess-match" className={`w-ui w-panel w-stack fixed right-6 z-30 w-[min(17rem,88vw)] overflow-auto ${ended ? 'top-1/2 max-h-[80vh] -translate-y-1/2' : 'top-24 max-h-[60vh]'}`}>
      <div className="w-row justify-between">
        <span className="w-row" aria-label={`${LEVELS[level].label}, playing ${playerColor === 'w' ? 'white' : 'black'}`}>
          <KingIcon filled={playerColor === 'b'} size={20} />
          <span className="w-dim">{LEVELS[level].label}</span>
        </span>
        {!ended && (
          <span role="status" aria-label={thinking ? 'Thinking' : yourTurn ? 'Your move' : 'Waiting'} className={yourTurn && !thinking ? 'w-good animate-pulse' : 'w-dim'}>
            {thinking ? <SpinnerIcon size={20} /> : <KingIcon filled={playerColor === 'b'} size={20} />}
          </span>
        )}
      </div>

      {ended && (
        <p role="status" className="w-row m-0 justify-center" aria-label={result === 'win' ? 'You won' : result === 'loss' ? 'You lost' : `Draw: ${status}`}>
          {result === 'win' ? <TrophyIcon size={44} className="w-good" /> : result === 'loss' ? <CloseIcon size={44} className="w-bad" /> : <DrawIcon size={44} />}
        </p>
      )}

      {error && <p className="w-row w-bad m-0 text-[10px]" role="alert"><WarnIcon size={16} /> {error}</p>}

      {canSubmit && !submitted && (
        <PostScore label="Post the win" busy={submitting} problem={null} onPost={async (name) => { await submit(name); if (useMatch.getState().submitted) { setPosted(name); setRefresh((r) => r + 1); } }} />
      )}
      {submitted && <p className="w-row w-good m-0 justify-center"><CheckIcon /></p>}

      {ended && (
        <>
          <div className="w-row justify-center">
            <button type="button" onClick={() => begin(playerColor, level)} className="w-hexbtn" aria-label="Play again" title="Play again"><AgainIcon /></button>
          </div>
          <Leaderboard board="beat-the-engine" refreshKey={refresh} you={posted} />
        </>
      )}
    </aside>
    </>
  );
}
