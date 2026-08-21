# Chess: Policy-Value Network + MCTS, Played In-Browser

**Date:** 2026-08-20
**Status:** Approved design (pre-implementation-plan)
**Supersedes:** `2026-06-20-chess-engine-training-design.md` (Rust/WASM NNUE, server-side)
**Companion spec:** `2026-08-19-riso-landing-and-first-person-world-design.md`

---

## 1. Purpose

Replace the shared community chess game with a **private match against a custom-trained
policy-value network**, searched by **MCTS in the browser**. Beating the engine earns a
place on a leaderboard, ranked by the strength you beat.

The engine is the point. It is a portfolio piece, so the whole pipeline — dataset, training
notebook, ONNX export, browser inference, search — has to be legible and reproducible, not
just functional.

### Success criteria

- A runnable **Kaggle notebook** that goes from a public dataset to an exported `.onnx` file.
- The exported net loads in the browser and plays **legal, non-random** chess.
- Three difficulty levels that feel meaningfully different to play.
- Winning submits a **server-verified** result to the `beat-the-engine` leaderboard.
- Pressing <kbd>E</kbd> at the board plays the darkness-and-side-choice sequence.
- The site works, and chess is playable, **even when the `.onnx` file is absent**.

### Non-goals (YAGNI)

- Not competing with real engines. Club strength is the ceiling and that is fine.
- No self-play reinforcement learning. Supervised imitation only.
- No opening book, no endgame tablebases.
- No server-side engine. The server never computes a move.
- No resumption of abandoned matches, no cross-device match state.

---

## 2. What is removed

The community game is deleted in full.

| Deleted | Reason |
|---|---|
| `src/app/api/chess/state/route.ts` | Server no longer owns a live game |
| `src/app/api/chess/move/route.ts` | Moves are local; only results are submitted |
| `src/app/api/chess/archive/route.ts` | No archive |
| `src/server/gameRepo.ts` + test | " |
| `src/server/supabaseGameRepo.ts` | " |
| `src/server/gameTransition.ts` + test | " |
| `src/ui/ChessPanel.tsx` + test | Replaced by `ChessMatch` |
| `src/ui/ChessArchive.tsx` + test | No archive |
| `src/state/chessStore.ts` + test | Replaced by `matchStore` |
| `CHESS_ARCHIVE` phase, `viewArchive()` | No archive |
| `games`, `moves` tables (`supabase/schema.sql`) | Nothing reads or writes them |

**Kept unchanged:** `src/lib/chessGame.ts`. Its `legalMoves`, `applyMoveUci`, `boardPieces`,
`legalTargets`, `findUci` and `statusOf` are the shared rules layer for the browser engine,
the match store, and the server-side replay verifier. Keeping one rules module means the
verifier and the client cannot disagree about legality.

**Kept, lightly rewired:** `src/scene/InteractiveChessBoard.tsx` keeps its drag physics and
piece rendering; only its move-submission path changes (it now calls `matchStore.playerMove`
instead of `chessStore.setPending`).

The `dropped` Supabase tables are removed from `schema.sql` with a comment, not silently:
existing deployments need a manual `drop table moves; drop table games;`.

---

## 3. Architecture

```
Kaggle notebook (Python, offline)
        │  exports
        ▼
public/models/chess-policy-value.onnx      ~1.4 MB, int8-quantised
public/models/chess-fixtures.json          encoding fixtures, checked into git
        │  loaded by
        ▼
src/engine/
  encode.ts        FEN → Float32Array(19·8·8)          pure, unit-tested
  policy.ts        move ↔ policy index                 pure, unit-tested
  heuristicNet.ts  fallback NetFn (material + PSQT)    pure, unit-tested
  mcts.ts          PUCT search over a NetFn            pure, unit-tested
  levels.ts        difficulty → { sims, temperature }  pure, unit-tested
  types.ts         NetFn, Evaluation, Level
  worker.ts        Web Worker: onnxruntime-web session thin adapter
  engineClient.ts  main-thread handle to the worker    thin adapter
        │  consumed by
        ▼
src/state/matchStore.ts    the match: fen, history, whose turn, stage
        │  rendered by
        ▼
src/ui/ChessIntro.tsx      side + strength chooser
src/ui/ChessMatch.tsx      in-match HUD, result, name entry
src/ui/ChessDarkness.tsx   the vignette overlay
src/scene/InteractiveChessBoard.tsx   the 3D board
        │  on a win, POSTs to
        ▼
POST /api/leaderboard/beat-the-engine   → replays and verifies the move list
```

### The critical seam

`mcts.ts` depends on a **function**, not on onnxruntime:

```ts
export type Evaluation = { policy: Float32Array; value: number };
export type NetFn = (planes: Float32Array) => Promise<Evaluation>;
```

Everything expensive, asynchronous and untestable lives behind that one type. The search is
therefore exercised in Vitest against a stub net — deterministic, no model file, no WASM, no
worker — which is the only way a bug in PUCT stays findable. The ONNX worker and the
heuristic fallback are two implementations of the same one-line interface.

### Guarding the Python/TypeScript boundary

The notebook and the browser must agree on two conventions: the 19-plane encoding and the
policy index. A silent disagreement produces an engine that plays legal but senseless moves —
the worst kind of bug, because nothing errors.

The notebook therefore exports `chess-fixtures.json`: a handful of positions with their
expected plane tensors (sparse, as `[plane, rank, file]` triples) and expected policy indices
for known moves. `encode.test.ts` and `policy.test.ts` assert against that file. A mismatch
becomes a failing test instead of a mystery.

---

## 4. Input encoding (`encode.ts`)

**19 planes of 8×8, float32, length 1216.** The board is **oriented from the mover's
perspective**: for Black to move, ranks are mirrored so the mover's back rank is always rank
0. The net thus only ever learns to "play White", halving what it has to represent.

| Planes | Contents |
|---|---|
| 0–5 | Mover's pawn, knight, bishop, rook, queen, king |
| 6–11 | Opponent's, same order |
| 12 | Mover's kingside castling right (uniform 0 or 1) |
| 13 | Mover's queenside castling right |
| 14 | Opponent's kingside castling right |
| 15 | Opponent's queenside castling right |
| 16 | En-passant target square (single 1, else all 0) |
| 17 | Halfmove clock ÷ 100, uniform |
| 18 | Constant 1 |

No position history. History planes exist in AlphaZero mainly for repetition detection;
omitting them costs little here and shrinks the first convolution.

Plane 18 is constant on purpose: it gives padded convolutions a way to distinguish the board
edge from empty space.

---

## 5. Policy encoding (`policy.ts`)

**4096 logits, indexed `from * 64 + to`**, in oriented-square coordinates. Promotions are
always assumed to be to a queen.

The alternative — the Leela-style 1968-entry move table — represents underpromotions
correctly, but requires a byte-identical generated index table in both Python and TypeScript.
That is a coupling with a bad failure mode and no test that naturally catches it.
Underpromotion is well under 0.1% of human moves. `from * 64 + to` needs no shared table at
all.

At search time the raw policy is **masked to the legal moves** from `chessGame.legalMoves`
and renormalised, so illegal indices can never be selected regardless of what the net says.

---

## 6. Search (`mcts.ts`)

Standard PUCT, as in AlphaZero:

```
select   argmax_a  Q(s,a) + c_puct · P(s,a) · √ΣN(s,·) / (1 + N(s,a))
expand   evaluate leaf with NetFn, mask policy to legal moves, renormalise
backup   propagate −value up the path (values are from the mover's perspective)
```

- `c_puct = 1.5`.
- **Terminal nodes** are not evaluated by the net. Checkmate scores −1 for the side to move;
  stalemate and draws score 0.
- **No Dirichlet root noise.** Noise exists to force exploration during self-play training.
  Against a human it only makes the engine play worse for no benefit; variety comes from
  temperature instead.
- Values are always **from the perspective of the side to move** at that node, negated on
  each backup step. This is the single easiest thing to get backwards, so it gets a dedicated
  test: a position with mate-in-one must return the mating move at any simulation count ≥ 2.

Search is sequential — one leaf evaluated at a time — because the browser gives no batching
worth the complexity. Expect a few hundred evaluations per second under WASM SIMD.

---

## 7. Difficulty (`levels.ts`)

| Level | Sims | Temperature | Leaderboard score |
|---|---|---|---|
| Casual | 64 | 1.0 | 1 |
| Club | 256 | 0.3 | 2 |
| Master | 800 | 0.0 | 3 |

Move selection samples from visit counts raised to `1/temperature`; temperature 0 means
argmax. Temperature falls as strength rises, so weak levels vary their play instead of
replaying one identical game forever, while the top level always plays its best move.

Difficulty comes **entirely from search depth**, not from separate networks. That is what
makes "engine strength" an honest single number for the leaderboard.

---

## 8. Leaderboard (`beat-the-engine`)

A third entry in the existing `BOARDS` registry in `src/lib/leaderboard.ts`:

```ts
'beat-the-engine': {
  id: 'beat-the-engine',
  label: 'Beat the engine',
  unit: '',
  order: 'desc',     // higher difficulty ranks higher
  min: 1,
  max: 3,
  precision: 0,
  labels: { 1: 'Casual', 2: 'Club', 3: 'Master' },
}
```

`BoardSpec` gains **one optional field**, `labels?: Record<number, string>`, and
`formatScore` uses it when present. Existing boards are unaffected.

### Server-side verification

The client submits the full game, and the server replays it:

```jsonc
POST /api/leaderboard/beat-the-engine
{
  "name": "…",
  "score": 3,
  "meta": { "moves": ["e2e4", "e7e5", …], "engineColor": "b" }
}
```

`validateMeta('beat-the-engine', meta)` — pure, in `lib/leaderboard.ts`, using
`chessGame.applyMoveUci` and `statusOf` — requires:

1. `moves` is an array of ≤ 300 UCI strings; `engineColor` is `'w'` or `'b'`.
2. Replaying from the start position, **every move is legal**.
3. The final position is **checkmate**.
4. The **mated side is the engine's colour** — i.e. it is the engine's turn and it is mated.

This cannot prove the *engine* played the other side; someone could hand-craft a fool's mate.
It does prove a real, legal, won game of chess was submitted, which is a large step up from
trusting a boolean, and it is consistent with the honesty posture already documented for the
dash board: deterrence, with the owner's ability to purge as the real backstop.

Draws, losses and abandoned games submit nothing.

---

## 9. The E-press sequence

Pressing <kbd>E</kbd> at the chess table sets phase `FOCUS_CHESS` with the match store in
stage `SETUP`.

1. **Darkness closes.** `ChessDarkness` fades a radial-gradient overlay in over ~700 ms:
   transparent at the board's screen position, opaque at the edges. It is a DOM element above
   the canvas, animated with a CSS transition — no shader work.
2. **Choose.** `ChessIntro` offers White or Black, and Casual / Club / Master.
3. **Begin.** The camera swings to `chessPose(playerColor)` — the existing function, with its
   parameter's meaning changed from *side to move* to *the player's side*, since the framing
   should no longer follow whose turn it is.
4. **The darkness stays** for the whole match. It separates playing the engine from wandering
   the garden, and it covers the 180° camera swing when the player picks Black, which would
   otherwise sweep jarringly across the whole scene.
5. If the player is Black, the engine opens after a ~600 ms beat.
6. **Escape / BackButton abandons** the match. The darkness lifts, the phase returns to
   `EXPLORING`, and nothing is submitted.

On checkmate with the player winning, `ChessMatch` reveals a name field and a submit button.
On any other ending it offers a rematch and an exit.

---

## 10. Graceful degradation

The `.onnx` file will not exist until the notebook has been run, and a missing or corrupt
model must never break the site.

`engineClient` therefore attempts to load the ONNX session and, on any failure — file absent,
`404`, WASM unsupported, corrupt model — falls back to `heuristicNet`: a pure-TypeScript
`NetFn` scoring material plus piece-square tables, with a softmax over a cheap move-ordering
heuristic for the policy. MCTS is identical either way, because it only ever sees a `NetFn`.

Consequences worth stating plainly:

- The whole feature is **buildable, testable and playable before any training happens**.
- Dropping in the trained model is a one-file change with no code edit.
- The UI shows which brain is playing ("neural net" vs "fallback"), so a silently missing
  model is visible rather than mysterious.

---

## 11. Training (Kaggle notebook)

**Dataset:** [`arevel/chess-games`](https://www.kaggle.com/datasets/arevel/chess-games) —
~6.25M Lichess games with moves, Elo and result.

Human games only. Policy target is the move the human played; value target is the game
result (−1 / 0 / +1) from the mover's perspective. This is the original AlphaGo supervised
setup. The net plays **human-like** — recognisable openings, human-shaped mistakes — which
makes a better opponent for a portfolio site than a small joyless Stockfish distillation.
The value head is noisy, since one game result is a poor label for any single position;
MCTS absorbs much of that, and the Stockfish-eval hybrid remains available as an upgrade.

The notebook **inspects the dataset's columns at load** rather than hardcoding them.

**Model:** 6 residual blocks × 64 filters, ~1.3M parameters.

```
input 19×8×8 → conv3x3(64) + BN + ReLU
             → 6 × [conv3x3(64)+BN+ReLU, conv3x3(64)+BN, skip, ReLU]
             ├─ policy head: conv1x1(32) + BN + ReLU → FC → 4096 logits
             └─ value  head: conv1x1(8)  + BN + ReLU → FC(128) → ReLU → FC(1) → tanh
```

Loss: cross-entropy on policy + MSE on value, weighted 1.0 / 1.0, plus weight decay 1e-4.

**Sections:** setup → load and inspect → filter (both players Elo ≥ 2000, no bullet, normal
termination) → sample positions → encode to a packed `uint8`/`int16` memmap → train →
validate → export ONNX → quantise int8 → emit fixtures.

**Kaggle limits** shape this: ~30 GPU-hours/week, a hard 12-hour session cap, ~20 GB working
storage. So the run trains on a **sample** — a few million positions, one or two epochs — not
the full corpus. Checkpoints are written to Kaggle output every N steps and resumed from at
session start, so a run is restartable rather than needing one long session.

**Export:** `torch.onnx.export` at opset 17, dynamic batch axis, then
`onnxruntime.quantization.quantize_dynamic` to int8. Validation asserts the ONNX and PyTorch
outputs agree within tolerance before the file is considered good.

---

## 12. Testing

| Module | What is tested |
|---|---|
| `encode.ts` | Start position planes; orientation mirroring for Black; castling and en-passant planes; agreement with `chess-fixtures.json` |
| `policy.ts` | Round-trip move ↔ index; orientation; agreement with fixtures |
| `mcts.ts` | Mate-in-one found at ≥ 2 sims; value-negation sign; illegal moves never selected; visit counts concentrate with more sims; stub net only |
| `levels.ts` | Temperature-0 is argmax; temperature-1 samples; level → score mapping |
| `heuristicNet.ts` | Prefers capturing a hanging queen; values are in [−1, 1] |
| `leaderboard.ts` | `validateMeta` accepts a real mate; rejects illegal moves, non-mate endings, the wrong side mated, and over-long games |
| `matchStore.ts` | Turn alternation; abandoning submits nothing; result detection |

The worker and `engineClient` are deliberately thin and are not unit-tested; their logic
lives in the pure modules.

---

## 13. Risks

| Risk | Mitigation |
|---|---|
| Python/TS encoding disagreement | Fixture file asserted by unit tests (§3) |
| Net never gets trained | Heuristic fallback keeps chess playable indefinitely (§10) |
| MCTS too slow on phones | Sims are per-level; Casual is 64. Move budget is capped and search yields to the event loop |
| int8 quantisation degrades play | Notebook validates quantised vs float outputs before export; fp32 export is kept as a fallback artifact |
| Value head too noisy from game results | Accepted for v1; Stockfish-eval hybrid is the documented upgrade path (§11) |
| Forged leaderboard wins | Replay verification raises the cost (§8); owner purge remains the backstop |

---

## 14. Open items for planning

- Exact column names in `arevel/chess-games`, resolved by inspection in the notebook.
- Whether `onnxruntime-web` needs `next.config` changes to serve its `.wasm` assets.
- Position sampling rate per game (all positions leaks heavily between train and val; one
  random position per game is wasteful). Split by **game**, not position, either way.
