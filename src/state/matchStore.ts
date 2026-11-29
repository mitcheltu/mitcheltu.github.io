import { create } from 'zustand';
import { postScore } from '@/lib/scores';
import {
  START_FEN,
  applyMoveUci,
  sideToMove,
  statusOf,
  type GameStatus,
} from '@/lib/chessGame';
import { requestMove, cancelMove } from '@/engine/engineClient';
import { LEVELS, type LevelId } from '@/engine/levels';
import type { NetKind } from '@/engine/types';

// One private game against the engine.
//
// Entirely client-side while it is being played: the server has no idea a game
// is happening and never computes a move. It only sees the finished game, once,
// if the player won and chooses to sign the board — and then it replays the
// whole thing before believing it (see lib/verifyGame.ts).
//
// This replaces chessStore, which coordinated the shared community game.
// See docs/specs/2026-08-20-chess-policy-value-engine-design.md.

export type Stage = 'SETUP' | 'PLAYING' | 'OVER';
export type Result = 'win' | 'loss' | 'draw';
export type Color = 'w' | 'b';

/** How long the engine waits before its opening move, so it does not feel
 *  like the board moved before the player sat down. */
const OPENING_BEAT_MS = 600;
/** The shortest the engine takes to reply. */
const MIN_THINK_MS = process.env.NODE_ENV === 'test' ? 0 : 650;

interface MatchState {
  stage: Stage;
  fen: string;
  /** Every move of this game in UCI, in order. The leaderboard's evidence. */
  moves: string[];
  playerColor: Color;
  level: LevelId;
  /** True while the engine is searching. */
  thinking: boolean;
  status: GameStatus;
  result: Result | null;
  /** Which brain played the last engine move — a missing model stays visible. */
  netKind: NetKind | null;
  /** A win, not yet submitted. */
  canSubmit: boolean;
  submitting: boolean;
  submitted: boolean;
  error: string | null;

  begin: (color: Color, level: LevelId) => void;
  /** Before a game: sit on this side, so the board is seen the way you will play it. */
  preview: (color: Color) => void;
  playerMove: (uci: string) => Promise<void>;
  abandon: () => void;
  submit: (name: string) => Promise<void>;
}

const IDLE = {
  stage: 'SETUP' as Stage,
  fen: START_FEN,
  moves: [] as string[],
  thinking: false,
  status: 'active' as GameStatus,
  result: null,
  netKind: null,
  canSubmit: false,
  submitting: false,
  submitted: false,
  error: null,
};

export const useMatch = create<MatchState>((set, get) => {
  /** Settle the game if it has ended, and return whether it had. */
  function settle(fen: string): boolean {
    const status = statusOf(fen);
    if (status === 'active') return false;

    // In a checkmate the mated side is the one to move, so the player won iff
    // it is now the engine's turn.
    const result: Result =
      status === 'checkmate'
        ? sideToMove(fen) !== get().playerColor
          ? 'win'
          : 'loss'
        : 'draw';

    set({
      stage: 'OVER',
      status,
      result,
      thinking: false,
      canSubmit: result === 'win',
    });
    return true;
  }

  /** Ask the engine to reply, and apply whatever it says. */
  async function engineTurn() {
    const { fen, level } = get();
    set({ thinking: true, error: null });
    try {
      // Never answer instantly: the last move gets to land first, and an
      // instant reply reads as the board moving on its own.
      const [move] = MIN_THINK_MS
        ? await Promise.all([requestMove(fen, level), new Promise((r) => setTimeout(r, MIN_THINK_MS))])
        : [await requestMove(fen, level)];
      // The player may have abandoned or restarted while the engine thought;
      // applying a move from a position that is no longer on the board would
      // corrupt the game.
      if (get().fen !== fen || get().stage !== 'PLAYING') return;

      const applied = applyMoveUci(fen, move.uci);
      if (!applied) {
        set({ thinking: false, error: 'The engine returned an illegal move.' });
        return;
      }
      set({
        fen: applied.fen,
        moves: [...get().moves, move.uci],
        netKind: move.kind,
        thinking: false,
      });
      settle(applied.fen);
    } catch (err) {
      // A cancelled search is the expected result of walking away, not a fault.
      const message = err instanceof Error ? err.message : String(err);
      if (message === 'cancelled') {
        set({ thinking: false });
        return;
      }
      set({ thinking: false, error: 'The engine stopped responding.' });
    }
  }

  return {
    ...IDLE,
    playerColor: 'w',
    level: 'club',

    preview: (color) => {
      if (get().stage === 'SETUP' && get().playerColor !== color) set({ playerColor: color });
    },

    begin: (color, level) => {
      set({ ...IDLE, stage: 'PLAYING', playerColor: color, level });
      if (color === 'b') {
        // Black means the engine opens. The beat is cosmetic; the search itself
        // starts immediately after it.
        setTimeout(() => {
          if (get().stage === 'PLAYING' && get().moves.length === 0) engineTurn();
        }, OPENING_BEAT_MS);
      }
    },

    playerMove: async (uci) => {
      const { stage, fen, playerColor, thinking } = get();
      // Guard rather than trust the caller: the 3D board can fire a drop while
      // the engine is mid-search.
      if (stage !== 'PLAYING' || thinking) return;
      if (sideToMove(fen) !== playerColor) return;

      const applied = applyMoveUci(fen, uci);
      if (!applied) return;

      set({ fen: applied.fen, moves: [...get().moves, uci], error: null });
      if (settle(applied.fen)) return;
      await engineTurn();
    },

    abandon: () => {
      cancelMove();
      set({ ...IDLE, playerColor: get().playerColor, level: get().level });
    },

    submit: async (name) => {
      const { canSubmit, submitting, moves, playerColor, level } = get();
      if (!canSubmit || submitting) return;

      set({ submitting: true, error: null });
      // The whole game is the evidence: it is replayed to a checkmate before it is posted.
      const result = await postScore('beat-the-engine', name, LEVELS[level].score, {
        moves,
        engineColor: playerColor === 'w' ? 'b' : 'w',
      });
      if (result.ok) set({ submitting: false, submitted: true, canSubmit: false });
      else set({ submitting: false, error: result.reason === 'name' ? 'Pick another name.' : 'Could not post that win.' });
    },
  };
});

// Development only: a handle for scripts that check the board's views.
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
  (window as unknown as { __match?: typeof useMatch }).__match = useMatch;
}
