import { withFallback } from './withFallback';
import {
  applyHits,
  decodeGrid,
  emptyGrid,
  encodeGrid,
  MAX_CELLS_PER_FLUSH,
} from '@/lib/wornPaths';

// Storage for the worn-path grid.
//
// The whole world's wear is one row holding one base64 grid, not a row per
// cell. 16,384 cells as rows would mean a 16k-row upsert per flush and a table
// that grows without bound; as one blob it is a single read and a single write,
// and the payload is small enough to send whole.

export interface WorldGridRepository {
  /** Raw wear counts. */
  get(): Promise<Uint8Array>;
  /** Apply a batch of cell hits. Returns the updated grid. */
  contribute(indices: readonly number[]): Promise<Uint8Array>;
  /** Wipe the grid. The owner's purge button. */
  clear(): Promise<void>;
}

export class InMemoryWorldGridRepository implements WorldGridRepository {
  private grid = emptyGrid();

  async get() {
    return this.grid;
  }

  async contribute(indices: readonly number[]) {
    applyHits(this.grid, indices, MAX_CELLS_PER_FLUSH);
    return this.grid;
  }

  async clear() {
    this.grid = emptyGrid();
  }
}

const ROW_ID = 'worn-paths';

/** PostgREST adapter, matching the no-SDK approach used by the chess repo. */
export class SupabaseWorldGridRepository implements WorldGridRepository {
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

  async get(): Promise<Uint8Array> {
    const res = await this.rest(`world_grids?id=eq.${ROW_ID}&select=data&limit=1`);
    const rows = (await res.json()) as { data: string | null }[];
    return decodeGrid(rows[0]?.data);
  }

  async contribute(indices: readonly number[]): Promise<Uint8Array> {
    // Read-modify-write. Two visitors flushing in the same instant can lose one
    // batch of footsteps, which is an entirely acceptable outcome for a texture
    // of where people walked — and much cheaper than locking.
    const grid = await this.get();
    applyHits(grid, indices, MAX_CELLS_PER_FLUSH);
    await this.rest('world_grids', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: JSON.stringify({
        id: ROW_ID,
        data: encodeGrid(grid),
        updated_at: new Date().toISOString(),
      }),
    });
    return grid;
  }

  async clear(): Promise<void> {
    await this.rest('world_grids', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: JSON.stringify({
        id: ROW_ID,
        data: encodeGrid(emptyGrid()),
        updated_at: new Date().toISOString(),
      }),
    });
  }
}

let singleton: WorldGridRepository | null = null;

export function getWorldGridRepo(): WorldGridRepository {
  if (singleton) return singleton;

  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    singleton = withFallback<WorldGridRepository>(
      new SupabaseWorldGridRepository(),
      new InMemoryWorldGridRepository(),
      'worn-paths',
    );
  } else {
    singleton = new InMemoryWorldGridRepository();
  }
  return singleton;
}

/** Exposed for tests, which need a clean world per case. */
export function __resetWorldGridRepo() {
  singleton = null;
}
