> **SUPERSEDED (2026-08-19)** by `2026-08-19-riso-landing-and-first-person-world-design.md`.
> The tilt-shift miniature garden, projects-on-tables and click-to-focus navigation described
> below are all gone. Kept for history only.

# Garden Portfolio — Design Spec

**Date:** 2026-06-22
**Status:** Approved design (pre-implementation-plan)
**Supersedes:** `2026-06-20-chess-portfolio-website-design.md` (chess-as-navigation concept). The custom-engine spec `2026-06-20-chess-engine-training-design.md` is **deferred**, not discarded — it returns with the later "vs bot" game.

---

## 1. Purpose & vision

A personal portfolio presented as a **cozy miniature garden** rendered with a **tilt-shift lens** so the whole scene looks like a tiny handmade model. The visitor looks down on a small diorama — a river winding past wooden **tables**, **trees, brush, tall grass**, and ambient life (bugs, birds, butterflies, shimmering water).

- **Projects** are displayed on the **tables**: each table shows a project as a **title above an image** (placeholder art for now). Clicking a table focuses the camera on it and reveals a project panel.
- A single **chess set** in the garden runs one **persistent community game** that all visitors collaborate on. There is **no bot** (for now): each visitor plays the **next move** for whichever side is to move, signs it with a **name** (profanity-filtered), and the move is saved. The game runs until it ends, is archived, and a fresh game starts. Past games and their moves are viewable.

Chess is no longer the navigation metaphor — it is one charming interactive centerpiece among the garden's attractions.

### Success criteria
- Reads instantly as a *miniature model* (tilt-shift) — cozy, warm, alive.
- A visitor understands how to explore (click a table → see a project; click the chess set → make a move) **without any chess knowledge required to navigate**.
- Project content is data-driven: adding/editing a project is an array edit, no scene surgery.
- The community game is authoritative and race-free: concurrent submissions resolve cleanly (first valid move for a ply wins), and the saved history is consistent for everyone.
- Inappropriate names are filtered before they are stored or shown.
- Graceful degradation: reduced-motion users, low-end GPUs, and mobile get a usable experience (tilt-shift/critters scale down).

### Non-goals (YAGNI, for now)
- **No bot / chess engine.** The community game is human-vs-human-vs-everyone. The Rust→WASM engine + training (old companion spec) is deferred to a later "vs bot" game.
- No user **accounts/auth**. Players are anonymous; they type a display name per move (rate-limited by hashed IP).
- No CMS — project content is committed source.
- No free-roam camera. Navigation is **click-to-focus hotspots** only.

---

## 2. Look & feel

- **Tilt-shift miniature:** strong, smoothly-falling-off depth-of-field (or a true tilt-shift blur band) plus slightly boosted saturation so the diorama looks like a physical model. This is the defining visual.
- **Cozy garden diorama:** a river crossing the scene; wooden tables alongside it (one per project); trees, bushes, tall grass clumps; warm sunny key light; blue sky.
- **Ambient life (animations):** bugs crawling on tables/ground, birds/butterflies drifting, gentle grass sway, animated water on the river. All non-interactive, instanced/cheap, purely atmospheric.
- **Mood:** calm, inviting, "look at this tiny world I made."

---

## 3. Tech stack

Mostly carried over from the prior build.

| Concern | Choice | Notes |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | unchanged |
| 3D | React Three Fiber + drei | unchanged |
| Post-processing | **`@react-three/postprocessing`** | tilt-shift via `DepthOfField` / `TiltShift` + slight `HueSaturation`. **New dependency.** |
| Camera | `camera-controls` via drei | director-controlled; click-to-focus tweens; user input disabled |
| State | Zustand | scene + overlay state machine |
| 2D overlay | Tailwind + DOM | project panels, chess HUD, name entry, archive |
| Chess rules | `chess.js` | legality, SAN/FEN, end-of-game detection (client + server) |
| Backend / DB | **Supabase** (Postgres + Realtime) | the single community game, moves, archive; realtime push |
| Server logic | Next.js Route Handlers | authoritative move endpoint: validate → persist → broadcast |
| Profanity filter | a maintained word-filter lib (e.g. `leo-profanity`) | applied to names server-side before persist |
| Asset pipeline | `gltf-transform` (Draco + KTX2) | for sourced garden + table + chess assets |
| Hosting | Vercel | static front-end + serverless API; Supabase env vars |

Removed for now: Rust→WASM engine, engine bundle/worker, GPU-tier-gated engine logic.

---

## 4. Scene model

A single persistent garden scene, viewed top-down-ish through the tilt-shift lens.

```
<Canvas>
  <Scenery />        // sky, ground/terrain, river, trees, brush, grass, water
  <Critters />       // instanced bugs/birds/butterflies (ambient animation)
  <Tables />         // one table per project; each a click-to-focus hotspot
  <ChessStation />   // the community chess set; a click-to-focus hotspot
  <CinematicCamera />// camera-controls; overview + focus tweens, input locked
  <PostFX />         // tilt-shift DoF + saturation
</Canvas>
<Overlay />          // DOM: project panel, chess HUD/name entry, archive
```

### Layout & hotspots
- A **hotspot** is a world anchor + a focus camera pose. Tables and the chess station are hotspots.
- The garden has a hand-authored layout: N tables arranged along the river, the chess set on its own table. Positions live in data so layout is editable without scene surgery.
- The existing pure **square↔world** coord helper is reused for the chess set's 8×8 board; `modelNormalize` is reused for fitting sourced models.

---

## 5. Experience state machine

Zustand `useExperience`. Single enum drives scene + overlay.

```
INTRO ──click──▶ OVERVIEW ──focus table──▶ PROJECT_FOCUS ──back──▶ OVERVIEW
                     │                                                 ▲
                     └────focus chess────▶ CHESS_FOCUS ──back──────────┘
                                               │
                                       CHESS_FOCUS ──view archive──▶ CHESS_ARCHIVE ──back──▶ CHESS_FOCUS
```

| State | Camera | Overlay |
|---|---|---|
| `INTRO` | distant establishing shot of the whole garden | "click to enter" hint |
| `OVERVIEW` | settled tilt-shift overview of the garden | none (hotspots are hover/clickable) |
| `PROJECT_FOCUS` | eased in on the focused table | project panel (title, image, description, tags, links) |
| `CHESS_FOCUS` | eased in on the chess set | live board, whose-turn, make-a-move + name entry, move feed, "past games" |
| `CHESS_ARCHIVE` | held on the chess set | list of finished games (result, #moves, date) + replay transport |

- `selectedProjectId: string | null` and chess sub-state live alongside `phase`.
- Camera is **director-controlled**; all user camera input disabled. Transitions are eased tweens; selecting a different hotspot retargets cleanly.

---

## 6. Projects data model

Single source array, `src/data/projects.ts` (replaces `openings.ts`).

```ts
interface Project {
  id: string;
  title: string;
  image: string;            // path under /public; placeholder for now
  description: string;
  tags: string[];
  links: { label: string; url: string }[];
  table: {                  // where this project's table sits + how to frame it
    position: [number, number, number];
    rotationY?: number;
  };
}
```

- A small Zod schema validates entries (as the openings schema did).
- Each project renders as a table with its **title above its image** (a small in-world panel or a DOM `<Html>` billboard). Clicking focuses it.

---

## 7. Community chess game (multiplayer, no bot)

One **persistent shared game** that everyone contributes to. Each visitor plays the **next move** for whichever side is on move; there is no AI opponent.

### 7.1 Turn & contribution model
- A single **active game** at a time, seeded from the standard start position.
- On load, the visitor sees the current position and whose turn it is. They may make **one legal move per page-load**, gated by a **per-IP-hash cooldown**.
- Submitting requires a **display name** (1–24 chars), run through a **profanity filter** server-side; rejected or masked if inappropriate.
- After a visitor submits, their client locks ("you've made your move — reload to play again later").
- When the game ends (checkmate / stalemate / draw by repetition / 50-move / insufficient material — detected with `chess.js`), it is marked finished, archived, and a fresh active game is seeded.

### 7.2 Authority & concurrency
- The move endpoint is **server-authoritative**: validate turn + legality against the server's current FEN → persist → broadcast. The client uses `chess.js` only for highlighting legal moves.
- Optimistic concurrency on **ply number**: `UNIQUE(game_id, ply)`. The first valid move for a ply wins; a loser gets the updated position and may try again (subject to cooldown).
- Realtime: clients subscribe to the active game and receive new moves live.

### 7.3 Data model (Supabase / Postgres)
```
games(id, status['active'|'finished'], result, current_fen, ply_count,
      started_at, finished_at)
moves(id, game_id → games, ply, san, uci, fen_after,
      player_name, ip_hash, created_at, UNIQUE(game_id, ply))
```
- "The active game" = the single row with `status='active'`.
- Archive view reads finished `games` + their `moves` (move feed shows player names).

### 7.4 API
- `GET  /api/chess/state` → active game FEN, ply, status, recent moves.
- `POST /api/chess/move { ply, uci, name }` → validate (turn, legality, ply match, cooldown, name filter) → persist → maybe finish+reseed → return new state. Broadcast via Supabase realtime.
- `GET  /api/chess/archive` and `/api/chess/archive/:id` → finished games + moves for replay.

---

## 8. Camera

- **Director-controlled, no free roam.** `camera-controls` is used purely to tween between an overview pose and per-hotspot focus poses; mouse/touch input actions are set to NONE.
- INTRO snaps to a distant establishing shot; a click eases to the OVERVIEW pose; clicking a hotspot eases to its focus pose; Back returns to OVERVIEW.
- Tilt-shift is maintained across all poses (focus distance/aperture may adjust per pose so the focused subject stays sharp).

---

## 9. Tilt-shift implementation

- Use `@react-three/postprocessing`: a `DepthOfField` (or dedicated tilt-shift) effect with a narrow in-focus band centered on the scene/subject, plus mild `HueSaturation` for the toy-model pop.
- Focus target updates with the camera so the focused table/board stays crisp while foreground/background blur.
- Gated by perf: disabled under `prefers-reduced-motion`-style "reduce effects" and on low GPU tiers (`detect-gpu`), where a cheaper static blur or none is used.

---

## 10. Performance, accessibility, fallbacks

- **Render budget:** clamp `dpr` to `[1, 1.75]`; instanced critters/grass; `frameloop="demand"` when settled (still frames get a render on state change); contact shadows over full shadow maps on low-end.
- **Tilt-shift cost:** post-processing is the main GPU cost; scale it down / off on weak GPUs.
- **Reduced motion:** skip camera tweens (hard-cut), freeze critter/water animation.
- **Accessibility:** all project content is real DOM (keyboard-navigable, screen-reader friendly); a non-3D list of projects + a link to the chess game exist as fallback. Chess move entry is keyboard-usable.
- **SEO:** project text server-rendered in the DOM overlay; per-project metadata.

---

## 11. Asset pipeline

- **The user supplies all 3D models.** Until they are provided, **everything is built with primitives** (boxes for tables, simple shapes for foliage, the current GLB/primitive chess set) so the system is always runnable with zero art. Components are structured so swapping a primitive for a supplied GLB is a localized change (load via `useGLTF`, normalize via `modelNormalize`, drop into the same hotspot/anchor).
- When models arrive, optimize with `gltf-transform` (weld/dedup/prune + Draco + KTX2) into `public/models/` via the existing `npm run models` pipeline.

---

## 12. Migration from the current build

Reuse: Next/R3F scaffold, `lib/coords`, `lib/startPosition`, `scene/modelNormalize`, `lib/loaders`, `scene/Stage`, `scene/Scene`, `scene/Scenery` (expand), the GLB chess models, `ui/IntroGate`, `ui/BackButton`.

Replace/remove: `data/openings.ts` → `data/projects.ts`; delete `ui/OpeningSelector`; rework `state/experienceStore` phases (§5); rework `scene/CinematicCamera` from per-opening spherical keyframes + 90° roll to hotspot focus poses (no roll); the chess board/pieces become the single `ChessStation` rather than the whole scene.

---

## 13. Plan roadmap (re-decomposed)

| Plan | Produces | Depends on |
|---|---|---|
| **A. Garden foundation** | tilt-shift miniature scene, OVERVIEW + click-to-focus camera, project tables (placeholder title+image), project panels, reworked state machine | current scaffold |
| **B. Community game (no bot)** | Supabase schema, authoritative move API, live board + legal-move entry, name entry + profanity filter, move feed, archive/replay | Plan A |
| **C. Garden dressing** | sourced river/trees/brush/grass/water + animated critters, refined tilt-shift & lighting | Plan A |
| **D. (later) vs-bot game + engine** | second game vs the custom Rust→WASM engine (revives the deferred engine spec) | Plan B + engine spec |

Each plan is written via the writing-plans workflow and executed in order.
```
