# Custom Chess Engine — Training & Integration Design Spec

> **⚠️ SUPERSEDED — 2026-08-20.** This spec described a Rust→WASM NNUE engine with
> alpha-beta search, running **server-side** inside the community game's move endpoint.
> The community game has been removed, and the engine is now a **policy-value network
> with MCTS running in the browser**. See
> `2026-08-20-chess-policy-value-engine-design.md`. Kept for history; do not implement.

**Date:** 2026-06-20
**Status:** Approved design (pre-implementation-plan)
**Companion spec:** `2026-06-20-chess-portfolio-website-design.md`

---

## 1. Purpose

Build a **custom-trained** chess engine that powers the shared community game, playing at an **adjustable club-to-strong** level (~1800–2400). The engine = a classical **alpha-beta search** using a **trained NNUE evaluation network**, compiled to **WASM and run server-side** inside the site's move API route (the authoritative bot — see website spec §7). Training runs on **Kaggle free GPUs** within their session/quota limits.

> **Runtime note (supersedes earlier "fully client-side" framing):** because the community game is shared and server-authoritative, the engine runs in the **serverless move endpoint**, not the browser. The same Rust→WASM build is instantiated there; the browser never downloads the engine. (A native build is an option if WASM perf in the function is insufficient.)

### Success criteria
- Reproducible training pipeline as a **runnable Kaggle notebook** (`.ipynb`): data → train → quantize → export weights.
- Exported weights + WASM engine play legal, reasonable chess at the configured level.
- Server-side move computation fits comfortably inside the Vercel function time budget (default level search ≤ ~1s of compute; tune so cold-start + search stay within limits).
- Estimated strength validated by match games vs. Stockfish at capped levels.
- Entire training run fits Kaggle limits via checkpoint-resume (no single >12h session required).

### Non-goals (YAGNI)
- Not trying to beat top engines. "Club-to-strong + fun + custom" is the target.
- No distributed/multi-node training. No expensive long self-play (that was the AlphaZero option we did not pick).
- No online/server inference. Client-side only.

---

## 2. Two artifacts

### 2.1 The engine (search) — Rust → WASM
A from-scratch engine compiled to WebAssembly:
- **Board/movegen:** bitboard representation, legal move generation, make/unmake.
- **Search:** iterative deepening, alpha-beta with principal variation, **transposition table** (Zobrist hashing), **move ordering** (TT move, MVV-LVA captures, killers, history), **quiescence search** (captures/checks), null-move pruning, late-move reductions (LMR) as budget allows.
- **Evaluation:** the trained **NNUE** (see §2.2) with an **efficiently-updatable accumulator** (incremental feature updates on make/unmake — the "U" in NNUE).
- **Time/level control:** depth cap + soft time budget per level.
- **Interface:** a tiny message API (UCI-subset internally) exposed to JS — `init`, `go {fen, level}`, `bestmove`.

> **Why Rust→WASM:** evaluation + search are hot loops; Rust/WASM is ~order(s) of magnitude faster than a TS engine, which is what makes int16 NNUE inference at useful depth feasible in a browser. Approved over the simpler-but-slower TypeScript engine.

### 2.2 The evaluation network — NNUE
- **Feature set:** **HalfKP-lite** perspective features (piece-square relative to own king), sized down for browser speed. Two perspectives (side-to-move / opponent) feed a shared accumulator.
- **Topology (starting point, tune in planning):**
  - Input → **feature transformer** to accumulator of size **256** per perspective (512 concatenated).
  - → clipped-ReLU → small dense layers (e.g. 512→32→32→1).
- **Output:** centipawn-style evaluation (optionally an auxiliary **WDL** head for better calibration).
- **Quantization:** weights/activations quantized to **int16/int8** with fixed scaling factors matching the WASM inference code. Quantization-aware scaling validated against the float model.

---

## 3. Training data

Bootstrap from existing data (no expensive self-play):

1. **Primary:** **Lichess open evaluations** dataset (FENs with Stockfish evals) and/or Lichess game database positions.
2. **Augment (optional):** generate additional labeled positions with **`python-chess` + a bundled Stockfish** at fixed depth/nodes, sampling positions from real games to cover the distribution the engine will actually face.
3. **Labels:** Stockfish eval (centipawns, clamped/scaled) and, where available, **game result (WDL)** for the auxiliary head. Use the standard NNUE practice of blending eval and game outcome.
4. **Encoding:** convert FEN → packed binary feature stream offline once, stored as a Kaggle dataset, so each training epoch streams compact tensors rather than re-parsing FENs.

### Data hygiene
- Deduplicate near-identical positions; filter mate-in-N extremes and obviously won/lost noise toward sane clamps.
- Train/val/test split by **game**, not by position, to avoid leakage.

---

## 4. Training pipeline (Kaggle)

Implemented as a **Kaggle notebook** (PyTorch). Designed around Kaggle limits: ~12h max session, weekly GPU quota (P100 / T4×2), ~20GB working storage, persistent **Kaggle Datasets** for inputs/checkpoints.

**Stages (each a notebook section):**
1. **Setup** — install deps, attach the positions dataset, detect GPU.
2. **Data prep** — load/stream packed features; build `Dataset`/`DataLoader` (memory-mapped binary for speed).
3. **Model** — define the NNUE module (feature transformer + dense head) in PyTorch.
4. **Train** — regression loss on scaled eval (MSE/Huber on a sigmoid-mapped "win prob"), optional WDL cross-entropy term; AdamW + LR schedule; **checkpoint every N steps to Kaggle output**, and **resume from the latest checkpoint dataset** at session start so multi-session training stays within quota.
5. **Quantize & export** — fold/scale weights to int16/int8, export the **binary weights blob** in the exact layout the WASM engine reads; emit a small JSON manifest (sizes, scales, version).
6. **Validate** — see §5.

**Resumability contract:** a checkpoint = model weights + optimizer + RNG + step count, saved as a versioned Kaggle dataset. A run is "restartable from zero context" — re-running the notebook attaches the latest checkpoint and continues.

---

## 5. Validation

- **Sanity:** legal-move and perft checks on the engine; the network produces sane evals on known positions (start ≈ 0, up a queen ≈ large +).
- **Tactics:** run a small tactics suite (e.g. WAC/ECM subset); track % solved per training checkpoint.
- **Strength:** automated match games (engine vs. **Stockfish at capped skill/nodes**) using `python-chess` to drive games; estimate Elo from results. Track per-level Elo so the difficulty mapping is grounded in measurement, not guesswork.
- **Regression gate:** new weights ship only if tactics% and match score are ≥ the current deployed weights.

---

## 6. Difficulty levels

Layered at inference (no separate networks):
- **Level → (depth/time cap, move-selection temperature).**
  - Low levels: shallow depth + sample from top-N moves with higher temperature (more human, more mistakes).
  - High levels: full depth/time budget + best-move (temperature → 0).
- Optional **contempt/anti-draw** nudge at higher levels for livelier play.
- Mapping calibrated against the §5 match results so each UI level corresponds to a measured rough Elo.

---

## 7. Integration with the website (server-side)

The engine is consumed by the site's **authoritative move endpoint** (website spec §7.3), not the browser. It is exposed as a server module with a simple synchronous-ish call:

```ts
// server module (Node serverless function)
const engine = await loadEngine();           // instantiate WASM + weights once per warm function
const best = engine.bestMove(fen, {          // called inside POST /api/openings/:id/move
  level,                                      // depth/time + temperature preset
  maxTimeMs,                                  // hard cap to stay within the function budget
});
// → { uci, san, info: { depth, scoreCp, nodes } }
```

- **Artifacts:** the WASM + weights blob + `manifest.json` are **bundled into the serverless function** (not in `public/`, not downloaded by clients).
- **Instance reuse:** load WASM + weights **once per warm function instance** (module-level singleton); subsequent calls are cheap. Cold starts pay the instantiation cost once.
- **Time budget:** `maxTimeMs` is set so cold-start + search comfortably fit the Vercel function limit; the bot level is an env setting (`BOT_LEVEL`).
- **Determinism option:** for reproducibility/debugging, the engine accepts a seed so a given (fen, level, seed) yields a stable move.
- **Versioning:** manifest version must match the engine-expected version; mismatch fails loudly rather than mis-reading weights.

> The site's public-facing contract is the HTTP API in website spec §7.3; this engine module is an internal dependency of that endpoint.

---

## 8. Repository layout (engine)

```
engine/
├─ crate/                # Rust engine (bitboards, search, nnue inference)
│  ├─ src/
│  └─ Cargo.toml         # wasm target; wasm-bindgen / wasm-pack build
├─ training/
│  ├─ kaggle_nnue_train.ipynb   # the deliverable notebook
│  ├─ nnue_model.py             # model def (importable + notebook-mirrored)
│  ├─ data_prep.py              # FEN → packed features
│  ├─ quantize_export.py        # float → int16 blob + manifest
│  └─ validate.py               # tactics + match harness
├─ weights/              # exported nnue.bin + manifest.json (versioned)
└─ README.md             # how to train, export, and wire into the site API
```

Boundaries: `crate` (search+inference) depends only on the weights **binary format**; `training` depends only on producing that format; the **site's move API** depends only on the engine's `bestMove(fen, opts)` interface (§7). Any side can be reworked internally as long as the binary layout + manifest version + call interface hold.

---

## 9. Risks & mitigations
- **Kaggle quota exhaustion mid-run** → checkpoint-resume contract (§4) makes runs idempotent and restartable.
- **Quantization quality loss** → validate int model vs. float (§2.2/§5); fall back to int8-only on the head, int16 on the transformer if needed.
- **WASM perf insufficient for target depth in the function budget** → tune accumulator/hidden sizes down; rely on the incremental accumulator; cap the level's depth/time; if needed, ship a **native** server build instead of WASM.
- **Serverless cold starts** → module-level singleton so WASM+weights instantiate once per warm instance; keep the weights blob small; budget `maxTimeMs` to leave headroom under the function limit.
- **NNUE training complexity** → start from the well-documented HalfKP recipe; keep the first network small and prove the end-to-end path before scaling.

---

## 10. Open items to resolve during planning
- Final feature-set size + network dims (after a first end-to-end smoke train).
- Exact dataset(s) and license confirmation for Lichess data + bundled Stockfish.
- How much, if any, Stockfish-generated augmentation is needed beyond the open dataset.
- Pruning aggressiveness (null-move/LMR) tuned against the strength target.
```