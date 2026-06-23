# Community Chess Game (Plan B) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or subagent-driven-development) to implement task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Make the chess station a live, persistent, human-only community game: any visitor plays the next legal move for the side on move, signs it with a (profanity-filtered) name, and the move is saved; when a game ends it is archived and a fresh one is seeded. Past games are viewable.

**Architecture:** Pure chess logic (chess.js wrapper) + a pure name filter + a pure game-transition function are TDD-tested. Persistence sits behind a `GameRepository` interface with two impls: `InMemoryGameRepository` (default, runs locally now) and a `SupabaseGameRepository` (REST via `fetch`, activated when `SUPABASE_URL`/keys are set). Next.js Route Handlers expose `state`/`move`/`archive`. A client hook polls state and submits moves; `ChessPanel`/`ChessArchive` render the HUD in `CHESS_FOCUS`/`CHESS_ARCHIVE`.

**Tech Stack:** Next.js Route Handlers, `chess.js` (installed), Zustand, Tailwind, Vitest. **No new deps** (Supabase via REST `fetch`; profanity filter in-house).

> **Spec:** `docs/specs/2026-06-22-garden-portfolio-design.md` §7. **Env:** Windows/PowerShell; npm. `npm test`/`tsc`/`eslint` local. Network only for `npm run build` (`NODE_EXTRA_CA_CERTS=...`).
>
> **Backend reality:** With no Supabase env vars, the app uses `InMemoryGameRepository` — fully playable locally but NOT shared across visitors / serverless instances and reset on restart. Real persistence requires the user to create a Supabase project, run `supabase/schema.sql`, and set env vars (Task 9).

---

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/chessGame.ts` (+test) | Pure chess.js wrapper: legal moves, apply UCI, side to move, status |
| `src/lib/nameFilter.ts` (+test) | Pure display-name validation + profanity filter |
| `src/server/gameTransition.ts` (+test) | Pure: apply a move to an `ActiveGame`, detect end, seed next |
| `src/server/gameRepo.ts` (+test) | `GameRepository` interface, types, `InMemoryGameRepository`, `getGameRepo()` selector |
| `src/server/supabaseGameRepo.ts` | Supabase REST adapter (no SDK) |
| `supabase/schema.sql` | Postgres tables + indexes for games/moves |
| `src/app/api/chess/state/route.ts` | `GET` active game state |
| `src/app/api/chess/move/route.ts` | `POST` a move (validate → persist → maybe finish/seed) |
| `src/app/api/chess/archive/route.ts` | `GET` finished games |
| `src/ui/chess/useChessGame.ts` | Client hook: poll state, submit move, one-move-per-load lock |
| `src/ui/ChessPanel.tsx` (+test) | HUD in CHESS_FOCUS: turn, legal-move list, name entry, move feed |
| `src/ui/ChessArchive.tsx` (+test) | List + replay finished games in CHESS_ARCHIVE |
| `src/app/page.tsx`, `.env.example` | Wire overlays; document env |

---

### Task 1: Pure chess logic (TDD)

**Files:** Create `src/lib/chessGame.ts`, `src/lib/chessGame.test.ts`

- [ ] **Step 1: Test**

```ts
import { describe, it, expect } from 'vitest';
import { START_FEN, legalMoves, sideToMove, applyMoveUci, statusOf } from './chessGame';

describe('chessGame', () => {
  it('has 20 legal moves and white to move at start', () => {
    expect(legalMoves(START_FEN)).toHaveLength(20);
    expect(sideToMove(START_FEN)).toBe('w');
  });
  it('applies a legal UCI move and returns SAN + new fen', () => {
    const r = applyMoveUci(START_FEN, 'e2e4');
    expect(r?.san).toBe('e4');
    expect(r?.fen).not.toBe(START_FEN);
    expect(sideToMove(r!.fen)).toBe('b');
  });
  it('rejects an illegal move', () => {
    expect(applyMoveUci(START_FEN, 'e2e5')).toBeNull();
  });
  it('detects status', () => {
    expect(statusOf(START_FEN)).toBe('active');
    // Fool's mate position (black checkmated white? this is white mated):
    const mated = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    expect(statusOf(mated)).toBe('checkmate');
  });
});
```

- [ ] **Step 2: Run → fails.** `npm test -- src/lib/chessGame.test.ts`

- [ ] **Step 3: Implement `src/lib/chessGame.ts`**

```ts
import { Chess } from 'chess.js';

export const START_FEN = new Chess().fen();
export type GameStatus = 'active' | 'checkmate' | 'stalemate' | 'draw';
export interface LegalMove { uci: string; san: string; from: string; to: string; }

export function legalMoves(fen: string): LegalMove[] {
  const c = new Chess(fen);
  return c.moves({ verbose: true }).map((m) => ({
    uci: m.from + m.to + (m.promotion ?? ''),
    san: m.san,
    from: m.from,
    to: m.to,
  }));
}

export function sideToMove(fen: string): 'w' | 'b' {
  return new Chess(fen).turn();
}

export function applyMoveUci(fen: string, uci: string): { fen: string; san: string } | null {
  const c = new Chess(fen);
  const from = uci.slice(0, 2);
  const to = uci.slice(2, 4);
  const promotion = uci.length > 4 ? uci[4] : undefined;
  try {
    const m = c.move({ from, to, promotion });
    if (!m) return null;
    return { fen: c.fen(), san: m.san };
  } catch {
    return null;
  }
}

export function statusOf(fen: string): GameStatus {
  const c = new Chess(fen);
  if (c.isCheckmate()) return 'checkmate';
  if (c.isStalemate()) return 'stalemate';
  if (c.isDraw()) return 'draw';
  return 'active';
}
```

- [ ] **Step 4: Run → passes.** **Step 5: Commit** `feat: add pure chess.js game-logic helpers`

---

### Task 2: Name filter (TDD)

**Files:** Create `src/lib/nameFilter.ts`, `src/lib/nameFilter.test.ts`

- [ ] **Step 1: Test**

```ts
import { describe, it, expect } from 'vitest';
import { cleanName } from './nameFilter';

describe('cleanName', () => {
  it('accepts a normal name (trimmed)', () => {
    expect(cleanName('  Mitch ')).toEqual({ ok: true, name: 'Mitch' });
  });
  it('rejects empty and too-long names', () => {
    expect(cleanName('').ok).toBe(false);
    expect(cleanName('x'.repeat(25)).ok).toBe(false);
  });
  it('rejects profanity, including simple leetspeak', () => {
    expect(cleanName('shit').ok).toBe(false);
    expect(cleanName('sh1t').ok).toBe(false);
    expect(cleanName('A$$hole').ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run → fails.**

- [ ] **Step 3: Implement `src/lib/nameFilter.ts`**

```ts
// Minimal in-house profanity filter. Extend BANNED as needed.
const BANNED = ['shit', 'fuck', 'bitch', 'asshole', 'cunt', 'nigger', 'faggot', 'dick', 'pussy', 'bastard'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };

function normalize(s: string): string {
  return s.toLowerCase().replace(/[013457@$]/g, (c) => LEET[c] ?? c).replace(/[^a-z]/g, '');
}

export interface CleanNameResult { ok: boolean; name?: string; reason?: string; }

export function cleanName(raw: string): CleanNameResult {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 1) return { ok: false, reason: 'Name is required.' };
  if (name.length > 24) return { ok: false, reason: 'Name must be 24 characters or fewer.' };
  const norm = normalize(name);
  if (BANNED.some((w) => norm.includes(w))) return { ok: false, reason: 'Please choose a different name.' };
  return { ok: true, name };
}
```

- [ ] **Step 4: Run → passes. Step 5: Commit** `feat: add in-house name profanity filter`

---

### Task 3: Pure game transition (TDD)

**Files:** Create `src/server/gameTransition.ts`, `src/server/gameTransition.test.ts`

Defines the shared types and the pure logic both repos use.

- [ ] **Step 1: Test**

```ts
import { describe, it, expect } from 'vitest';
import { seedGame, applyMove } from './gameTransition';

describe('gameTransition', () => {
  it('seeds an active game from the start position', () => {
    const g = seedGame('g1');
    expect(g.status).toBe('active');
    expect(g.ply).toBe(0);
    expect(g.moves).toHaveLength(0);
  });
  it('applies a legal move at the expected ply', () => {
    const g = seedGame('g1');
    const r = applyMove(g, { ply: 0, uci: 'e2e4', playerName: 'Mitch' });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.game.ply).toBe(1);
      expect(r.game.moves[0]).toMatchObject({ san: 'e4', playerName: 'Mitch' });
      expect(r.finished).toBeUndefined();
    }
  });
  it('rejects a stale ply (someone already moved)', () => {
    const g = seedGame('g1');
    const r = applyMove(g, { ply: 5, uci: 'e2e4', playerName: 'x' });
    expect(r.ok).toBe(false);
  });
  it('rejects an illegal move', () => {
    const g = seedGame('g1');
    const r = applyMove(g, { ply: 0, uci: 'e2e5', playerName: 'x' });
    expect(r.ok).toBe(false);
  });
});
```

- [ ] **Step 2: Run → fails.**

- [ ] **Step 3: Implement `src/server/gameTransition.ts`**

```ts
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
```

- [ ] **Step 4: Run → passes. Step 5: Commit** `feat: add pure community-game transition logic`

---

### Task 4: Repository interface + in-memory impl (TDD)

**Files:** Create `src/server/gameRepo.ts`, `src/server/gameRepo.test.ts`

- [ ] **Step 1: Test**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryGameRepository } from './gameRepo';

describe('InMemoryGameRepository', () => {
  let repo: InMemoryGameRepository;
  beforeEach(() => { repo = new InMemoryGameRepository(); });

  it('serves a fresh active game', async () => {
    const g = await repo.getActive();
    expect(g.ply).toBe(0);
    expect(g.status).toBe('active');
  });
  it('applies a move and advances ply', async () => {
    const g = await repo.getActive();
    const r = await repo.submitMove({ ply: g.ply, uci: 'e2e4', playerName: 'Mitch' });
    expect(r.ok).toBe(true);
    expect((await repo.getActive()).ply).toBe(1);
  });
  it('rejects a stale ply', async () => {
    await repo.submitMove({ ply: 0, uci: 'e2e4', playerName: 'a' });
    const r = await repo.submitMove({ ply: 0, uci: 'd2d4', playerName: 'b' });
    expect(r.ok).toBe(false);
  });
  it('archives a finished game and seeds a new one', async () => {
    // Scholar's mate: white mates on move 4 (ply 6 → 7).
    for (const uci of ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7']) {
      const g = await repo.getActive();
      await repo.submitMove({ ply: g.ply, uci, playerName: 'p' });
    }
    expect(await repo.listArchive()).toHaveLength(1);
    expect((await repo.getActive()).ply).toBe(0); // new game seeded
  });
});
```

- [ ] **Step 2: Run → fails.**

- [ ] **Step 3: Implement `src/server/gameRepo.ts`**

```ts
import { seedGame, applyMove, type ActiveGame, type ArchivedGame, type MoveInput } from './gameTransition';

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
  // Supabase wiring (Task 9) selects SupabaseGameRepository when env is set.
  singleton = new InMemoryGameRepository();
  return singleton;
}
```

- [ ] **Step 4: Run → passes. Step 5: Commit** `feat: add game repository interface + in-memory impl`

---

### Task 5: API routes

**Files:** Create `src/app/api/chess/state/route.ts`, `src/app/api/chess/move/route.ts`, `src/app/api/chess/archive/route.ts`

- [ ] **Step 1: `state/route.ts`**

```ts
import { NextResponse } from 'next/server';
import { getGameRepo } from '@/server/gameRepo';

export async function GET() {
  const game = await getGameRepo().getActive();
  return NextResponse.json({ game });
}
```

- [ ] **Step 2: `move/route.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getGameRepo } from '@/server/gameRepo';
import { cleanName } from '@/lib/nameFilter';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.ply !== 'number' || typeof body.uci !== 'string' || typeof body.name !== 'string') {
    return NextResponse.json({ ok: false, reason: 'Bad request.' }, { status: 400 });
  }
  const named = cleanName(body.name);
  if (!named.ok) return NextResponse.json({ ok: false, reason: named.reason }, { status: 400 });

  const result = await getGameRepo().submitMove({ ply: body.ply, uci: body.uci, playerName: named.name! });
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
```

- [ ] **Step 3: `archive/route.ts`**

```ts
import { NextResponse } from 'next/server';
import { getGameRepo } from '@/server/gameRepo';

export async function GET() {
  const games = await getGameRepo().listArchive();
  return NextResponse.json({ games });
}
```

- [ ] **Step 4: Verify build compiles the routes** (later, Task 10). **Commit** `feat: add chess game API routes`

---

### Task 6: Client hook

**Files:** Create `src/ui/chess/useChessGame.ts`

- [ ] **Step 1: Implement**

```ts
'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveGame } from '@/server/gameTransition';

const POLL_MS = 4000;

export function useChessGame(active: boolean) {
  const [game, setGame] = useState<ActiveGame | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [movedThisLoad, setMovedThisLoad] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/chess/state', { cache: 'no-store' });
      const data = await res.json();
      setGame(data.game);
    } catch { /* keep last state */ }
  }, []);

  useEffect(() => {
    if (!active) return;
    refresh();
    timer.current = setInterval(refresh, POLL_MS);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [active, refresh]);

  const submit = useCallback(async (uci: string, name: string) => {
    if (!game) return;
    setError(null);
    const res = await fetch('/api/chess/move', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ply: game.ply, uci, name }),
    });
    const data = await res.json();
    setGame(data.game);
    if (data.ok) setMovedThisLoad(true);
    else setError(data.reason ?? 'Move rejected.');
  }, [game]);

  return { game, error, movedThisLoad, submit, refresh };
}
```

- [ ] **Step 2: Commit** `feat: add client chess game hook (poll + submit)`

---

### Task 7: Chess HUD panel (TDD)

**Files:** Create `src/ui/ChessPanel.tsx`, `src/ui/ChessPanel.test.tsx`

The panel mocks the hook in tests so it renders deterministically.

- [ ] **Step 1: Test**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useExperience } from '@/state/experienceStore';

vi.mock('./chess/useChessGame', () => ({
  useChessGame: () => ({
    game: { id: 'g1', fen: 'startpos', ply: 0, status: 'active', moves: [] },
    error: null, movedThisLoad: false, submit: vi.fn(), refresh: vi.fn(),
  }),
}));
// chessGame.legalMoves is used to list moves; stub to 2 moves.
vi.mock('@/lib/chessGame', () => ({
  legalMoves: () => [
    { uci: 'e2e4', san: 'e4', from: 'e2', to: 'e4' },
    { uci: 'd2d4', san: 'd4', from: 'd2', to: 'd4' },
  ],
  sideToMove: () => 'w',
}));

import { ChessPanel } from './ChessPanel';

describe('ChessPanel', () => {
  beforeEach(() => { useExperience.getState().reset(); useExperience.getState().enter(); useExperience.getState().focusChess(); });

  it('shows whose turn and the legal moves in CHESS_FOCUS', () => {
    render(<ChessPanel />);
    expect(screen.getByText(/white to move/i)).toBeInTheDocument();
    expect(screen.getByText('e4')).toBeInTheDocument();
    expect(screen.getByText('d4')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run → fails.**

- [ ] **Step 3: Implement `src/ui/ChessPanel.tsx`**

```tsx
'use client';
import { useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { useChessGame } from './chess/useChessGame';
import { legalMoves, sideToMove } from '@/lib/chessGame';

export function ChessPanel() {
  const phase = useExperience((s) => s.phase);
  const viewArchive = useExperience((s) => s.viewArchive);
  const active = phase === 'CHESS_FOCUS';
  const { game, error, movedThisLoad, submit } = useChessGame(active);
  const [name, setName] = useState('');

  if (!active) return null;
  if (!game) return <div className="fixed right-6 top-1/2 z-10 -translate-y-1/2 rounded-2xl bg-black/60 p-6 text-white backdrop-blur">Loading game…</div>;

  const turn = sideToMove(game.fen) === 'w' ? 'White' : 'Black';
  const moves = game.status === 'active' ? legalMoves(game.fen) : [];

  return (
    <aside className="fixed right-6 top-1/2 z-10 flex max-h-[80vh] w-96 -translate-y-1/2 flex-col gap-3 overflow-auto rounded-2xl bg-black/60 p-6 text-white backdrop-blur">
      <h2 className="text-xl font-semibold">Community Game</h2>
      <p className="text-sm text-white/80">
        {game.status === 'active' ? `${turn} to move` : `Game over — ${game.status}. A new game has started.`}
      </p>

      {game.status === 'active' && !movedThisLoad && (
        <>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            maxLength={24}
            className="rounded-lg bg-white/10 px-3 py-2 text-white placeholder-white/40 outline-none"
          />
          <div className="grid grid-cols-4 gap-1">
            {moves.map((m) => (
              <button
                key={m.uci}
                disabled={!name.trim()}
                onClick={() => submit(m.uci, name)}
                className="rounded bg-emerald-800/70 px-2 py-1 text-sm enabled:hover:bg-emerald-700 disabled:opacity-40"
              >
                {m.san}
              </button>
            ))}
          </div>
        </>
      )}
      {movedThisLoad && <p className="text-sm text-emerald-300">Move submitted — reload to play again later.</p>}
      {error && <p className="text-sm text-red-300">{error}</p>}

      <div>
        <h3 className="mb-1 text-sm font-semibold text-white/70">Moves</h3>
        <ol className="text-xs text-white/70">
          {game.moves.map((m) => (
            <li key={m.ply}>{m.ply + 1}. {m.san} — <span className="text-white/50">{m.playerName}</span></li>
          ))}
        </ol>
      </div>

      <button onClick={viewArchive} className="self-start text-sm text-emerald-300 hover:underline">Past games →</button>
    </aside>
  );
}
```

- [ ] **Step 4: Run → passes. Step 5: Commit** `feat: add community chess HUD panel`

---

### Task 8: Archive panel (TDD)

**Files:** Create `src/ui/ChessArchive.tsx`, `src/ui/ChessArchive.test.tsx`

- [ ] **Step 1: Test**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useExperience } from '@/state/experienceStore';

const sample = [{ id: 'g1', result: 'checkmate', plyCount: 7, finishedAt: '2026-06-22T00:00:00Z', moves: [] }];

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ games: sample }) })) as unknown as typeof fetch);
});

import { ChessArchive } from './ChessArchive';

describe('ChessArchive', () => {
  beforeEach(() => { useExperience.getState().reset(); useExperience.getState().enter(); useExperience.getState().focusChess(); useExperience.getState().viewArchive(); });

  it('lists finished games in CHESS_ARCHIVE', async () => {
    render(<ChessArchive />);
    expect(await screen.findByText(/checkmate/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run → fails.**

- [ ] **Step 3: Implement `src/ui/ChessArchive.tsx`**

```tsx
'use client';
import { useEffect, useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import type { ArchivedGame } from '@/server/gameTransition';

export function ChessArchive() {
  const phase = useExperience((s) => s.phase);
  const [games, setGames] = useState<ArchivedGame[]>([]);

  useEffect(() => {
    if (phase !== 'CHESS_ARCHIVE') return;
    fetch('/api/chess/archive', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setGames(d.games ?? []))
      .catch(() => setGames([]));
  }, [phase]);

  if (phase !== 'CHESS_ARCHIVE') return null;
  return (
    <aside className="fixed right-6 top-1/2 z-10 max-h-[80vh] w-96 -translate-y-1/2 overflow-auto rounded-2xl bg-black/60 p-6 text-white backdrop-blur">
      <h2 className="text-xl font-semibold">Past games</h2>
      {games.length === 0 && <p className="mt-2 text-sm text-white/60">No finished games yet.</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {games.map((g) => (
          <li key={g.id} className="rounded-lg bg-white/5 p-3 text-sm">
            <div className="font-medium capitalize">{g.result}</div>
            <div className="text-white/60">{g.plyCount} plies · {new Date(g.finishedAt).toLocaleDateString()}</div>
            <ol className="mt-1 text-xs text-white/50">{g.moves.map((m) => <span key={m.ply}>{m.san} </span>)}</ol>
          </li>
        ))}
      </ul>
    </aside>
  );
}
```

- [ ] **Step 4: Run → passes. Step 5: Commit** `feat: add community chess archive panel`

---

### Task 9: Supabase adapter + schema + env wiring

**Files:** Create `src/server/supabaseGameRepo.ts`, `supabase/schema.sql`, `.env.example`; Modify `src/server/gameRepo.ts` (`getGameRepo` selector)

- [ ] **Step 1: `supabase/schema.sql`**

```sql
create table if not exists games (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'active',
  result text,
  current_fen text not null,
  ply_count int not null default 0,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create table if not exists moves (
  id bigint generated always as identity primary key,
  game_id uuid not null references games(id) on delete cascade,
  ply int not null,
  san text not null,
  uci text not null,
  fen_after text not null,
  player_name text not null,
  created_at timestamptz not null default now(),
  unique (game_id, ply)
);
create index if not exists moves_game_idx on moves(game_id, ply);
```

- [ ] **Step 2: `.env.example`**

```
# Leave unset to use the in-memory game (local dev only).
# Set these to use Supabase for real cross-visitor persistence.
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
```

- [ ] **Step 3: Implement `src/server/supabaseGameRepo.ts`** using `fetch` against PostgREST: `getActive` (select active game + its moves; seed one if none), `submitMove` (compute next state with `applyMove`, INSERT move relying on `unique(game_id, ply)` to reject races, UPDATE game, archive+seed on finish), `listArchive` (finished games + moves). Use `SUPABASE_URL` + service-role key with headers `apikey`/`Authorization: Bearer`.

- [ ] **Step 4: Update `getGameRepo()`** to return `new SupabaseGameRepository()` when `process.env.SUPABASE_URL` and key are set, else in-memory.

- [ ] **Step 5: Commit** `feat: add supabase game repository + schema + env`

---

### Task 10: Wire overlays + verification

**Files:** Modify `src/app/page.tsx`

- [ ] **Step 1: Add panels to `page.tsx`**

```tsx
import { Stage } from '@/scene/Stage';
import { IntroGate } from '@/ui/IntroGate';
import { ProjectNav } from '@/ui/ProjectNav';
import { ProjectPanel } from '@/ui/ProjectPanel';
import { ChessPanel } from '@/ui/ChessPanel';
import { ChessArchive } from '@/ui/ChessArchive';
import { BackButton } from '@/ui/BackButton';

export default function Home() {
  return (
    <main>
      <Stage />
      <IntroGate />
      <ProjectNav />
      <ProjectPanel />
      <ChessPanel />
      <ChessArchive />
      <BackButton />
    </main>
  );
}
```

- [ ] **Step 2: Full verification.** `npm run lint && npx tsc --noEmit && npm test` → all green.

- [ ] **Step 3: Build.** `NODE_EXTRA_CA_CERTS=... npm run build` → succeeds.

- [ ] **Step 4: Manual smoke.** `npm run dev` → enter → Community Chess → type a name → click a legal move → it appears in the feed and the turn flips; refresh shows persistence (within the same server process). Play Scholar's mate → game archives, new game seeds, "Past games" lists it.

- [ ] **Step 5: Commit** `feat: wire community chess panels into the page`

---

## Self-Review

**Spec coverage (§7):** turn/contribution model — any visitor plays side-to-move, one move per load, name signed (Tasks 6,7); authority/concurrency — server validates legality + ply optimistic lock (Tasks 3,4,5,9); profanity filter (Task 2); persistence + archive + reseed on game end (Tasks 3,4,9); API §7.4 (Task 5). **Deferred:** Supabase realtime (polling used now; SDK/realtime later), per-IP cooldown (noted; add with Supabase), 3D click-to-move (DOM move list v1), vs-bot (Plan D).

**Placeholder scan:** Task 9 step 3 describes the adapter at the method level rather than full code because it can't be run/verified without live credentials; all runnable-now tasks (1–8, 10) have complete code + tests.

**Type consistency:** `ActiveGame`/`ArchivedGame`/`MoveRecord`/`MoveInput` defined in Task 3 used by Tasks 4,5,6,8,9; `GameRepository`/`getGameRepo`/`SubmitResult` (Task 4) used by Tasks 5,9; `legalMoves`/`sideToMove`/`applyMoveUci`/`statusOf`/`START_FEN` (Task 1) used by Tasks 3,7; `cleanName` (Task 2) used by Task 5.
