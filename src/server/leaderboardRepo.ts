import { withFallback } from './withFallback';
import {
  BOARDS,
  insertScore,
  rank,
  TOP_N,
  type BoardId,
  type ScoreEntry,
} from '@/lib/leaderboard';

// Storage for leaderboards, following the same shape the game repo used: an interface,
// an in-memory implementation, a PostgREST adapter, and a selector that falls
// back to memory when Supabase is not configured.
//
// The fallback is not only for first-run convenience — it is what keeps local
// development working on a machine whose antivirus intercepts HTTPS and breaks
// Node's TLS verification against Supabase.

export interface LeaderboardRepository {
  top(board: BoardId, limit?: number): Promise<ScoreEntry[]>;
  submit(board: BoardId, entry: ScoreEntry): Promise<ScoreEntry[]>;
  clear(board: BoardId): Promise<void>;
}

export class InMemoryLeaderboardRepository implements LeaderboardRepository {
  private boards = new Map<BoardId, ScoreEntry[]>();

  async top(board: BoardId, limit = TOP_N) {
    return (this.boards.get(board) ?? []).slice(0, limit);
  }

  async submit(board: BoardId, entry: ScoreEntry) {
    const next = insertScore(this.boards.get(board) ?? [], entry, BOARDS[board]);
    this.boards.set(board, next);
    return next;
  }

  async clear(board: BoardId) {
    this.boards.delete(board);
  }
}

interface ScoreRow {
  board: string;
  name: string;
  score: number;
  created_at: string;
}

export class SupabaseLeaderboardRepository implements LeaderboardRepository {
  constructor(
    private url = process.env.SUPABASE_URL!,
    private key = process.env.SUPABASE_SERVICE_ROLE_KEY!,
  ) {}

  private rest(path: string, init: RequestInit & { prefer?: string } = {}) {
    const { prefer, headers, ...rest } = init;
    return fetch(`${this.url}/rest/v1/${path}`, {
      ...rest,
      cache: 'no-store',
      headers: {
        apikey: this.key,
        Authorization: `Bearer ${this.key}`,
        'Content-Type': 'application/json',
        ...(prefer ? { Prefer: prefer } : {}),
        ...headers,
      },
    });
  }

  async top(board: BoardId, limit = TOP_N): Promise<ScoreEntry[]> {
    const spec = BOARDS[board];
    const dir = spec.order === 'asc' ? 'asc' : 'desc';
    const res = await this.rest(
      `scores?board=eq.${board}&select=board,name,score,created_at`
        + `&order=score.${dir},created_at.asc&limit=${limit}`,
    );
    const rows = (await res.json()) as ScoreRow[];
    return rows.map((r) => ({
      name: r.name,
      score: r.score,
      createdAt: r.created_at,
    }));
  }

  async submit(board: BoardId, entry: ScoreEntry): Promise<ScoreEntry[]> {
    // Every attempt is stored; ranking and trimming happen on read. Keeping the
    // full history means the owner can audit or purge a single bad entry rather
    // than only ever seeing a pre-trimmed board.
    await this.rest('scores', {
      method: 'POST',
      prefer: 'return=minimal',
      body: JSON.stringify({
        board,
        name: entry.name,
        score: entry.score,
        created_at: entry.createdAt,
      }),
    });
    return this.top(board);
  }

  async clear(board: BoardId): Promise<void> {
    await this.rest(`scores?board=eq.${board}`, { method: 'DELETE' });
  }
}

let singleton: LeaderboardRepository | null = null;

export function getLeaderboardRepo(): LeaderboardRepository {
  if (singleton) return singleton;

  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    // Configured, but not necessarily reachable — an unreachable database must
    // not take the leaderboard down with it.
    singleton = withFallback<LeaderboardRepository>(
      new SupabaseLeaderboardRepository(),
      new InMemoryLeaderboardRepository(),
      'leaderboard',
    );
  } else {
    singleton = new InMemoryLeaderboardRepository();
  }
  return singleton;
}

/** Exposed for tests, which need a clean board per case. */
export function __resetLeaderboardRepo() {
  singleton = null;
}

export { rank };
