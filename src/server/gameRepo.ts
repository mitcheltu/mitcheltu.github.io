import { seedGame, applyMove, type ActiveGame, type ArchivedGame, type MoveInput } from './gameTransition';
import { SupabaseGameRepository } from './supabaseGameRepo';

export type SubmitResult =
  | { ok: true; game: ActiveGame }
  | { ok: false; reason: string; game: ActiveGame };

export interface GameRepository {
  getActive(): Promise<ActiveGame>;
  submitMove(input: MoveInput): Promise<SubmitResult>;
  listArchive(): Promise<ArchivedGame[]>;
}

let gameSeq = 1;

export class InMemoryGameRepository implements GameRepository {
  private active: ActiveGame = seedGame(`g${gameSeq++}`);
  private archive: ArchivedGame[] = [];

  async getActive() { return this.active; }

  async submitMove(input: MoveInput): Promise<SubmitResult> {
    const r = applyMove(this.active, input);
    if (!r.ok) return { ok: false, reason: r.reason, game: this.active };
    if (r.finished) {
      this.archive = [r.finished, ...this.archive];
      this.active = seedGame(`g${gameSeq++}`);
    } else {
      this.active = r.game;
    }
    return { ok: true, game: this.active };
  }

  async listArchive() { return this.archive; }
}

let singleton: GameRepository | null = null;

export function getGameRepo(): GameRepository {
  if (singleton) return singleton;
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    singleton = new SupabaseGameRepository();
  } else {
    singleton = new InMemoryGameRepository();
  }
  return singleton;
}
