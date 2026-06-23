# Project Handoff — Chess Portfolio + Custom Engine

**Last updated:** 2026-06-22
**Branch:** `master`
**Status:** **CONCEPT PIVOTED (2026-06-22).** The project moved from "chess openings = projects" to a **tilt-shift miniature garden**: projects sit on tables (title + image), navigation is click-to-focus hotspots, and chess is reduced to a **single background community game (no bot)**. See the new authoritative spec `docs/specs/2026-06-22-garden-portfolio-design.md` (supersedes the 2026-06-20 chess-portfolio spec; engine spec deferred to a later "vs bot" game).

The original Plan 1 (foundation + R3F scene + GLB chess set + director camera + scenery) is built and merged on `master` — much of it (scaffold, coords, modelNormalize, Stage/Scene/Scenery, GLB chess models, IntroGate/BackButton) is **reused**; the openings/cinematic/selector pieces are **replaced**. The user will **supply all 3D models**; build with **primitives** until then. New plan roadmap A–D is in §13 of the new spec.

**✅ 3D drag-and-drop chess (post-Plan-B enhancement)** — committed on `master`. The board renders the live game from FEN (`lib/chessGame.boardPieces`); pick up any piece (legal targets shown as green markers), drag with a spring/pendulum swing (`scene/InteractiveChessBoard`), drop on a legal square → `pending` move in the shared `state/chessStore` → confirm with name + "Make move" (or Back) in `ui/ChessPanel`. Illegal drops swing back. Camera frames from the side of the player on move (`cameraPoses.chessPose`). Shared `pieceModels.usePiecePrototypes` used by both `Pieces` and the interactive board; `useChessGame` hook removed. **57 tests pass, lint+tsc clean, build green.** Physics feel / drag sensitivity / framing are first-pass and need visual tuning. Move input via 3D drag (the DOM move-list is gone).

**✅ Plan B (Community chess game) COMPLETE** — `docs/plans/2026-06-22-community-chess-game.md`, all 10 tasks committed on `master`. Human-only persistent community game (no bot): pure `lib/chessGame` (chess.js wrapper), `lib/nameFilter` (in-house profanity filter), `server/gameTransition` (pure move/end/seed logic), `server/gameRepo` (`GameRepository` + `InMemoryGameRepository` + `getGameRepo()` selector), `server/supabaseGameRepo` (REST/PostgREST adapter, **no SDK**), `supabase/schema.sql`, API routes `GET /api/chess/state` · `POST /api/chess/move` · `GET /api/chess/archive`, client `useChessGame` hook (poll + submit, one-move-per-load), `ui/ChessPanel` (turn + legal-move buttons + name entry + move feed), `ui/ChessArchive`. **51 tests pass, lint+tsc clean, build green.** API smoke-tested live: move applies, profanity → 400, stale ply → 409. **Move input is a DOM legal-move list (v1); 3D click-to-move is a later enhancement.** Realtime is client polling (4s); Supabase realtime/per-IP cooldown deferred.
>
> **To go live with real persistence:** create a Supabase project, run `supabase/schema.sql`, set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (see `.env.example`). Without them it uses the in-memory repo (local only, resets per process). **Next: Plan C (garden dressing when models arrive) or Plan D (vs-bot + engine).**

**✅ Plan A (Garden foundation) COMPLETE** — `docs/plans/2026-06-22-garden-foundation.md`, all 11 tasks committed on `master`. Tilt-shift miniature garden: reworked phase store (INTRO→OVERVIEW→PROJECT_FOCUS/CHESS_FOCUS/CHESS_ARCHIVE), `data/projects.ts` (5 placeholders, replaces openings), `scene/cameraPoses.ts` (pure focus math), `scene/Tables.tsx` (click-to-focus project tables), `scene/ChessStation.tsx` (chess set as one hotspot), `scene/PostFX.tsx` (tilt-shift DoF + saturation via `@react-three/postprocessing`), hotspot-driven `CinematicCamera`, `ui/ProjectNav` + `ui/ProjectPanel`. **34 tests pass, lint+tsc clean, build green, dev serves 200.** Camera framing / tilt-shift strength / table+hill layout still need visual tuning. **Next: Plan B (community chess game — Supabase backend, move API, name+profanity filter, archive).**

> ⚠️ **Machine disk was ~100% full mid-session** (a git commit failed with "No space left on device"). Freed space via `rm -rf .next` + `npm cache clean --force` (~1.1 GB free now). The user's disk is near capacity system-wide — flag if commits/builds fail again.

---

### ⚠️ Below this line documents the pre-pivot chess-navigation build (historical). The current direction is the garden spec above.

---

## 1. What this project is

A personal portfolio built around an interactive high-resolution **3D chess scene** (Next.js + React Three Fiber). Each of ~5 projects is a **white opening**: selecting it plays a cinematic (piece thrust forward + orbital camera rotates/zooms to the piece's side) revealing a project panel. Each opening also hosts a **shared, persistent community game** vs a **custom-trained chess engine** — any visitor contributes **one move per page-load**, the bot replies, the game persists across visitors until it ends, then resets. Finished games are kept in a **per-opening archive**.

### Locked design decisions
- **Web stack:** Next.js (App Router) + TypeScript + React Three Fiber + drei + `camera-controls` + Zustand + Tailwind. Hosting: **Vercel**.
- **3D assets:** sourced from a CC asset pack, optimized via `gltf-transform` (Draco + KTX2).
- **Community game backend:** **Supabase** (Postgres + Realtime). Move endpoint is **server-authoritative**: validate → persist → run engine for Black → persist → broadcast. Per-IP cooldown. (This **supersedes** the original "fully static / no backend" idea.)
- **Engine:** custom **NNUE eval + alpha-beta search**, **Rust→WASM**, run **server-side** in the move API route (NOT in the browser). Adjustable ~1800–2400 strength.
- **Engine training:** PyTorch on **Kaggle** free GPUs with checkpoint-resume; deliverable is a runnable `.ipynb`.

---

## 2. Authoritative documents (read these first)

| Doc | Purpose |
|---|---|
| `docs/specs/2026-06-20-chess-portfolio-website-design.md` | Website design spec (scene, cinematic, community game §7, data model §7.7, etc.) |
| `docs/specs/2026-06-20-chess-engine-training-design.md` | Engine + training design spec |
| `docs/plans/2026-06-20-foundation-and-3d-scene.md` | **Plan 1** — the implementation plan currently being executed (14 TDD tasks) |

### Plan roadmap (only Plan 1 is written so far)
| Plan | Produces | Depends on |
|---|---|---|
| **1. Foundation & 3D scene** (in progress) | Next.js+R3F app, interactive orbiting board | — |
| 2. Cinematic opening system | opening select → piece thrust + camera move → project panel | Plan 1 |
| 3. Backend & community game | Supabase schema, authoritative move API, live board, archive (bot stubbed random-legal first) | Plan 1 |
| 4. Chess engine (Rust→WASM) | `bestMove(fen, opts)` replacing the stub | Plan 3 contract |
| 5. Engine training (Kaggle) | `.ipynb` + weights the engine loads | Plan 4 format |

Plans 2–5 still need to be written (each via the writing-plans workflow) before executing.

---

## 3. Execution method in use

**Subagent-driven development** (superpowers skill): per work-unit, dispatch a fresh implementer subagent, then an independent reviewer. Plan 1's 14 micro-tasks were grouped into 4 cohesive **units** for execution efficiency:

- **Unit 1** = Plan Tasks 1–3 (bootstrap)
- **Unit 2** = Plan Tasks 4–7 (pure domain modules)
- **Unit 3** = Plan Tasks 8–12 (asset pipeline + 3D scene)
- **Unit 4** = Plan Tasks 13–14 (UI overlay + page wiring)
- then a final whole-implementation review + finish-branch.

Review policy used: pure-scaffolding (Unit 1) was verified by the controller directly; logic units (2–4) get an independent review subagent doing **spec-compliance then code-quality**.

---

## 4. Current state — exactly what's done

### ✅ Unit 1 (committed) — bootstrap
Commits `9ab1f1f`, `8c169aa`, `585cdf2`, `cd7c9c9`.
- Next.js **16.2.9**, React **19.2.4**, **Tailwind v4** (`@tailwindcss/postcss`, `@import "tailwindcss"`).
- Deps installed: three 0.184, @react-three/fiber 9.6, @react-three/drei 10.7, camera-controls 3.1, zustand 5, zod 4.4, chess.js 1.4; dev: vitest 4, jsdom, @testing-library/*, @react-three/test-renderer 9.1, @gltf-transform/cli, @vitejs/plugin-react.
- Vitest configured (`vitest.config.ts`, `vitest.setup.ts`): jsdom, `@`→`src/`, globals on.
- `package.json` name fixed to `chess-portfolio`; `lint` set to `eslint .` (Next 16 removed `next lint`).
- `npm run build`, `npm test`, `npm run lint` all green.

### ✅ Unit 2 (committed & reviewed-approved) — pure domain modules
Commits `e23a147`, `4a2a5de`, `0db614c`, `f1ceddc`. **16/16 tests pass, `tsc` clean.**
- `src/lib/coords.ts` — `Square`, `Vec3`, `isSquare`, `fileOf`, `rankOf`, `squareToWorld`, `worldToSquare`.
- `src/lib/startPosition.ts` — `PieceType`,`PieceColor`,`PieceState`, `startPosition` (32 pieces; ids like `white-pawn-3`, `white-king-4`).
- `src/data/openings.ts` — `OpeningSchema`/`ProjectSchema`/`CameraKeyframeSchema` (Zod), `Opening` type, 5 placeholder `openings`, `getOpening`. **Note:** uses Zod-4 `z.url()` (not `z.string().url()`).
- `src/state/experienceStore.ts` — Zustand `useExperience`: `phase` ('IDLE'|'OPENING_SELECTED'|'PLAYING_OPENING'|'PROJECT_REVEALED'|'COMMUNITY_GAME'|'ARCHIVE'), `selectedOpeningId`, actions `selectOpening/startCinematic/finishCinematic/enterCommunity/enterArchive/back/reset`.
- **Known non-blocking edge:** `worldToSquare(-4, 0)` returns `'a5'` instead of throwing (JS `Math.round(-0.5)===0`). Doesn't affect any real square. **Add a clamp/guard when click-to-move input starts consuming `worldToSquare` (Plan 3).**

### ✅ Unit 3 (committed) — asset pipeline + 3D scene
Commits `ea8df02`, `ecff77c`, `c0e1975`, `5f1082f`, `2ac3015`.
- Task 8: `scripts/optimize-models.mjs`, `public/models/README.md`, `package.json` `models` script (verified no-ops with no sources).
- Task 9: `src/lib/loaders.ts` (`MODEL` paths + Draco decoder path), `src/scene/Board.tsx` (64 box tiles from `squareToWorld`).
- Task 10: `src/scene/Pieces.tsx` (32 primitive cylinder pieces, `data-piece` marker; gotcha #4 did NOT bite — test renderer exposes the prop, so group-counting is used).
- Task 11: `src/scene/CinematicCamera.tsx` (`CameraControls` rig, idle azimuth auto-orbit via `useFrame`).
- Task 12: `src/scene/Scene.tsx` + `src/scene/Stage.tsx`. `Scene.test.tsx` mocks `./CinematicCamera` per gotcha #3 so the smoke test exercises Board+Pieces+lights.

### ✅ Unit 4 (committed) — UI overlay + page wiring
Commits `70ac958` (selector), `5ab2b79` (lint fix), `0139879` (page wiring).
- Task 13: `src/ui/OpeningSelector.tsx` — fixed-left button list, renders only in `IDLE`, calls `selectOpening`.
- Task 14: wired `src/app/page.tsx` (Stage + OpeningSelector), `layout.tsx` metadata → "Chess Portfolio", `globals.css` full-bleed `#11100e` body. Verified: `npm run lint` clean, `npx tsc --noEmit` clean, `npm test` 21 pass, `npm run build` green, `npm run dev` serves 200 with all 5 opening buttons in the HTML.
- **Drive-by fix:** removed a redundant `as any` in `coords.test.ts` (Unit 2) that failed `eslint .`'s `no-explicit-any` once test files were linted (commit `5ab2b79`).

**Remaining for a human:** the visual acceptance gate — open `npm run dev` → confirm the brown/cream board with 32 pieces slowly orbits and clicking an opening hides the selector. (Headless checks all pass; WebGL render can't be verified without a browser.)

---

## 5. CRITICAL environment gotchas (read before resuming)

1. **Corporate TLS proxy / CA bundle.** Plain `npm install` fails with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`. A CA bundle exists at the repo root: **`.tmp-cacerts.pem`** (153 public root certs, no private keys). For any npm command that hits the network, set:
   ```bash
   export NODE_EXTRA_CA_CERTS="C:/Users/mitch/Personal Website/.tmp-cacerts.pem"
   ```
   This file is **gitignored** (`.tmp-*.pem`) and must **never be committed**. `npm test`, `tsc`, and `eslint` are local and don't need it.
2. **Next.js 16 / Tailwind v4 / Zod 4** are the installed majors — APIs differ from older docs. `next lint` is gone (use `eslint .`). Use `z.url()` not `z.string().url()`.
3. **`@react-three/test-renderer` + drei `CameraControls`:** the test renderer has no real canvas/DOM; `<CameraControls>` may throw under it. Plan Task 12's `Scene.test.tsx` likely needs `vi.mock('./CinematicCamera', () => ({ CinematicCamera: () => null }))` so the smoke test exercises Board+Pieces+lights. Keep `Scene.tsx` production code intact (must include `<CinematicCamera />`).
4. **`data-piece` prop counting:** Plan Tasks 10/12 assert 32 piece groups via `node.props['data-piece']`. If the test renderer doesn't expose arbitrary props, count via `findAllByType('Mesh')` length instead (one cylinder per piece). Keep the strategy consistent between `Pieces.test.tsx` and `Scene.test.tsx`.
5. Windows shows harmless `LF will be replaced by CRLF` git warnings — ignore.
6. There's a stray `C:\Users\mitch\package-lock.json` (parent dir, outside repo) causing a Next "multiple lockfiles" warning — harmless, not ours to touch.
7. Commit author used so far: `-c user.name="mitch" -c user.email="tumk@uci.edu"`. Commit messages end with a `Co-Authored-By: Claude Opus 4.8` trailer (see existing history).

---

## 6. How to resume (next concrete step)

Finish **Unit 3**:
1. First decide what to do with the uncommitted Task 8 artifacts. They match the plan's Task 8 verbatim — verify `npm run models` prints `No *.src.glb found — skipping.` and exits 0, then commit them:
   `git add scripts/optimize-models.mjs public/models/README.md package.json && git commit -m "build: add gltf-transform model optimization pipeline"` (confirm `.tmp-cacerts.pem` is NOT staged).
2. Then implement Plan Tasks 9–12 (loaders + Board + Pieces + CinematicCamera + Scene/Stage) via TDD per the plan, honoring gotchas #3 and #4 above.
3. Verify: `npm test` (all pass), `npx tsc --noEmit` (clean), `npm run build` (succeeds — but do NOT wire components into a page yet; that's Unit 4).
4. Run an independent spec+quality review of Unit 3.
5. Proceed to **Unit 4** (Tasks 13–14): `OpeningSelector`, wire `page.tsx`/`layout.tsx`/`globals.css`, final `npm run lint && npx tsc --noEmit && npm test`, then the manual visual gate (`npm run dev` → orbiting board + 5 opening buttons; clicking one leaves IDLE).
6. Final whole-branch review, then `superpowers:finishing-a-development-branch`.

After Plan 1 lands: write & execute Plans 2–5 in order.

---

## 7. Repo file map (current)

```
docs/
  HANDOFF.md                         # this file
  specs/2026-06-20-chess-portfolio-website-design.md
  specs/2026-06-20-chess-engine-training-design.md
  plans/2026-06-20-foundation-and-3d-scene.md
src/
  lib/coords.ts (+test)              # ✅ committed
  lib/startPosition.ts (+test)       # ✅ committed
  lib/smoke.test.ts                  # scaffolding smoke test
  data/openings.ts (+test)           # ✅ committed
  state/experienceStore.ts (+test)   # ✅ committed
  app/...                            # default create-next-app scaffold (not yet customized)
scripts/optimize-models.mjs          # 🚧 uncommitted (Task 8)
public/models/README.md              # 🚧 uncommitted (Task 8)
.tmp-cacerts.pem                     # gitignored CA bundle — DO NOT COMMIT
vitest.config.ts, vitest.setup.ts    # ✅ committed
```
