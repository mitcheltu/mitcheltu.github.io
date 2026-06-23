import {
  applyMove,
  type ActiveGame, type ArchivedGame, type MoveRecord, type MoveInput,
} from './gameTransition';
import { START_FEN, type GameStatus } from '@/lib/chessGame';
import type { GameRepository, SubmitResult } from './gameRepo';

// REST (PostgREST) adapter for Supabase — no SDK. Uses the service-role key,
// so it must only ever run server-side (API routes).

interface GameRow {
  id: string;
  status: string;
  result: string | null;
  current_fen: string;
  ply_count: number;
  finished_at: string | null;
  moves?: MoveRow[];
}
interface MoveRow {
  ply: number; san: string; uci: string; fen_after: string; player_name: string; created_at: string;
}

const MOVE_SELECT = 'moves(ply,san,uci,fen_after,player_name,created_at)';

function mapMove(m: MoveRow): MoveRecord {
  return {
    ply: m.ply, san: m.san, uci: m.uci, fenAfter: m.fen_after,
    playerName: m.player_name, createdAt: m.created_at,
  };
}
function sortedMoves(rows: MoveRow[] = []): MoveRecord[] {
  return rows.map(mapMove).sort((a, b) => a.ply - b.ply);
}

export class SupabaseGameRepository implements GameRepository {
  constructor(
    private url = process.env.SUPABASE_URL!,
    private key = process.env.SUPABASE_SERVICE_ROLE_KEY!,
  ) {}

  private async rest(path: string, init: RequestInit & { prefer?: string } = {}): Promise<Response> {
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

  private async fetchActiveRow(): Promise<GameRow | null> {
    const res = await this.rest(
      `games?status=eq.active&select=*,${MOVE_SELECT}&order=started_at.desc&limit=1`,
    );
    const rows = (await res.json()) as GameRow[];
    return rows[0] ?? null;
  }

  private async seedActiveRow(): Promise<GameRow> {
    const res = await this.rest('games', {
      method: 'POST',
      prefer: 'return=representation',
      body: JSON.stringify({ status: 'active', current_fen: START_FEN, ply_count: 0 }),
    });
    const rows = (await res.json()) as GameRow[];
    return { ...rows[0], moves: [] };
  }

  private toActive(row: GameRow): ActiveGame {
    return {
      id: row.id, fen: row.current_fen, ply: row.ply_count,
      status: 'active', moves: sortedMoves(row.moves),
    };
  }

  async getActive(): Promise<ActiveGame> {
    const row = (await this.fetchActiveRow()) ?? (await this.seedActiveRow());
    return this.toActive(row);
  }

  async submitMove(input: MoveInput): Promise<SubmitResult> {
    const row = (await this.fetchActiveRow()) ?? (await this.seedActiveRow());
    const active = this.toActive(row);

    const r = applyMove(active, input);
    if (!r.ok) return { ok: false, reason: r.reason, game: active };

    const move = r.game.moves[r.game.moves.length - 1];
    // Insert the move; unique(game_id, ply) rejects a race (409) — first wins.
    const insert = await this.rest('moves', {
      method: 'POST',
      prefer: 'return=minimal',
      body: JSON.stringify({
        game_id: active.id, ply: move.ply, san: move.san, uci: move.uci,
        fen_after: move.fenAfter, player_name: move.playerName,
      }),
    });
    if (insert.status === 409) {
      return { ok: false, reason: 'Someone already moved — board updated.', game: await this.getActive() };
    }

    if (r.finished) {
      const result: GameStatus = r.finished.result;
      await this.rest(`games?id=eq.${active.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'finished', result, current_fen: r.game.fen,
          ply_count: r.game.ply, finished_at: new Date().toISOString(),
        }),
      });
      const fresh = await this.seedActiveRow();
      return { ok: true, game: this.toActive(fresh) };
    }

    await this.rest(`games?id=eq.${active.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ current_fen: r.game.fen, ply_count: r.game.ply }),
    });
    return { ok: true, game: r.game };
  }

  async listArchive(): Promise<ArchivedGame[]> {
    const res = await this.rest(
      `games?status=eq.finished&select=*,${MOVE_SELECT}&order=finished_at.desc&limit=50`,
    );
    const rows = (await res.json()) as GameRow[];
    return rows.map((row) => ({
      id: row.id,
      result: (row.result ?? 'draw') as GameStatus,
      plyCount: row.ply_count,
      finishedAt: row.finished_at ?? '',
      moves: sortedMoves(row.moves),
    }));
  }
}
