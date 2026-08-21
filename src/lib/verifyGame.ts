// Server-side proof that a claimed win against the engine actually happened.
//
// The engine runs in the visitor's browser, so the server sees none of the
// game as it is played. Rather than trust a boolean, the client submits the
// whole move list and this replays it from the starting position.
//
// What this proves: a real, legal game of chess was played and ended in
// checkmate with the engine's side mated.
//
// What it cannot prove: that the *engine* chose the losing moves. A determined
// forger can hand-play both sides of a fool's mate. That is accepted — it is
// the same honesty posture already documented for the dash board. This raises
// the cost of a lazy forgery well above "POST a number", and the owner's
// ability to purge a row remains the real backstop.
//
// See docs/specs/2026-08-20-chess-policy-value-engine-design.md §8.

import { START_FEN, applyMoveUci, statusOf, sideToMove } from './chessGame';

/** Longest game accepted. Real games end far short of this; the cap exists so
 *  a hostile payload cannot make the server replay a million plies. */
export const MAX_MOVES = 300;

export interface GameClaim {
  moves: string[];
  engineColor: 'w' | 'b';
}

export type VerifyResult = { ok: true } | { ok: false; reason: string };

const UCI = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

export function verifyWin(meta: unknown): VerifyResult {
  const claim = meta as Partial<GameClaim> | null;

  if (!claim || typeof claim !== 'object') {
    return { ok: false, reason: 'That game is missing its moves.' };
  }
  if (claim.engineColor !== 'w' && claim.engineColor !== 'b') {
    return { ok: false, reason: 'That game does not say which side the engine played.' };
  }
  if (!Array.isArray(claim.moves) || claim.moves.length === 0) {
    return { ok: false, reason: 'That game is missing its moves.' };
  }
  // Checked before replaying, so an absurd payload costs nothing.
  if (claim.moves.length > MAX_MOVES) {
    return { ok: false, reason: 'That game is too long to be real.' };
  }
  if (!claim.moves.every((m) => typeof m === 'string' && UCI.test(m))) {
    return { ok: false, reason: 'That game contains a move that is not a move.' };
  }

  let fen = START_FEN;
  for (const uci of claim.moves) {
    const applied = applyMoveUci(fen, uci);
    if (!applied) return { ok: false, reason: 'That game contains an illegal move.' };
    fen = applied.fen;
  }

  if (statusOf(fen) !== 'checkmate') {
    return { ok: false, reason: 'That game did not end in checkmate.' };
  }
  // In a checkmate the mated side is the one to move — so for the submitter to
  // have won, that must be the engine.
  if (sideToMove(fen) !== claim.engineColor) {
    return { ok: false, reason: 'That game was won by the engine.' };
  }

  return { ok: true };
}
