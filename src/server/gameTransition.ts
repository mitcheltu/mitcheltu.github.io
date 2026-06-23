import { START_FEN, applyMoveUci, statusOf, type GameStatus } from '@/lib/chessGame';

export interface MoveRecord {
  ply: number; uci: string; san: string; fenAfter: string; playerName: string; createdAt: string;
}
export interface ActiveGame {
  id: string; fen: string; ply: number; status: GameStatus; moves: MoveRecord[];
}
export interface ArchivedGame {
  id: string; result: GameStatus; plyCount: number; finishedAt: string; moves: MoveRecord[];
}
export interface MoveInput { ply: number; uci: string; playerName: string; }

export type ApplyResult =
  | { ok: true; game: ActiveGame; finished?: ArchivedGame }
  | { ok: false; reason: string };

export function seedGame(id: string): ActiveGame {
  return { id, fen: START_FEN, ply: 0, status: 'active', moves: [] };
}

export function applyMove(game: ActiveGame, input: MoveInput): ApplyResult {
  if (game.status !== 'active') return { ok: false, reason: 'Game is over.' };
  if (input.ply !== game.ply) return { ok: false, reason: 'Someone already moved — board updated.' };
  const applied = applyMoveUci(game.fen, input.uci);
  if (!applied) return { ok: false, reason: 'Illegal move.' };
  const status = statusOf(applied.fen);
  const move: MoveRecord = {
    ply: game.ply, uci: input.uci, san: applied.san, fenAfter: applied.fen,
    playerName: input.playerName, createdAt: new Date().toISOString(),
  };
  const game2: ActiveGame = {
    ...game, fen: applied.fen, ply: game.ply + 1, status, moves: [...game.moves, move],
  };
  if (status !== 'active') {
    const finished: ArchivedGame = {
      id: game.id, result: status, plyCount: game2.ply, finishedAt: move.createdAt, moves: game2.moves,
    };
    return { ok: true, game: game2, finished };
  }
  return { ok: true, game: game2 };
}
