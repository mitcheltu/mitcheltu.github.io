// Posting and reading leaderboard scores, from the browser, into the same
// Supabase database as the mailbox (see db.ts).
//
// The checks that used to run on a server now run here, before anything is
// sent: the name filter, the plausibility bounds and each board's evidence
// (the sprint's stride count; the chess game, replayed to a checkmate). The
// database repeats the bounds as constraints. Someone determined can still post
// a fake score straight to the API; the owner can delete it in the dashboard.

import { BOARDS, insertScore, isPlausibleScore, rank, TOP_N, validateMeta, type BoardId, type ScoreEntry } from './leaderboard';
import { cleanName } from './nameFilter';
import { dbConfigured, insertRow, selectRows } from './db';

const LOCAL_KEY = (board: BoardId) => `scores:${board}`;

function readLocal(board: BoardId): ScoreEntry[] {
  try { return JSON.parse(window.localStorage.getItem(LOCAL_KEY(board)) ?? '[]') as ScoreEntry[]; } catch { return []; }
}

export type PostResult = { ok: true } | { ok: false; reason: 'name' | 'score' | 'network' };

export async function topScores(board: BoardId, limit = TOP_N): Promise<ScoreEntry[]> {
  const spec = BOARDS[board];
  if (!dbConfigured) return rank(readLocal(board), spec).slice(0, limit);
  const rows = await selectRows<{ name: string; score: number; created_at: string }>(
    'scores',
    `board=eq.${board}&select=name,score,created_at&order=score.${spec.order},created_at.asc&limit=${limit}`,
  );
  return rows.map((r) => ({ name: r.name, score: r.score, createdAt: r.created_at }));
}

export async function postScore(board: BoardId, rawName: string, score: number, meta?: unknown): Promise<PostResult> {
  const named = cleanName(rawName);
  if (!named.ok || !named.name) return { ok: false, reason: 'name' };
  const spec = BOARDS[board];
  if (!isPlausibleScore(spec, score) || !validateMeta(board, meta).ok) return { ok: false, reason: 'score' };
  const entry: ScoreEntry = { name: named.name, score, createdAt: new Date().toISOString() };
  if (!dbConfigured) {
    try { window.localStorage.setItem(LOCAL_KEY(board), JSON.stringify(insertScore(readLocal(board), entry, spec))); } catch { /* private mode */ }
    return { ok: true };
  }
  try {
    await insertRow('scores', { board, name: entry.name, score, meta: meta ?? null });
    return { ok: true };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
