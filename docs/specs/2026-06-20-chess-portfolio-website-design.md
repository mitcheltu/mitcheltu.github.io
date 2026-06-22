# Chess Portfolio Website — Design Spec

> ⚠️ **SUPERSEDED (2026-06-22)** by `2026-06-22-garden-portfolio-design.md`. The concept pivoted away from chess-as-navigation to a tilt-shift miniature *garden* where projects sit on tables and chess is a single background community game. Kept for history. The companion engine spec is **deferred**, not deleted (returns with the later "vs bot" game).

**Date:** 2026-06-20
**Status:** Superseded
**Companion spec:** `2026-06-20-chess-engine-training-design.md`

---

## 1. Purpose

A personal portfolio built around a high-resolution 3D chess scene set in nature. Each of ~5 projects is represented by a **white opening**. Selecting an opening plays a cinematic: the relevant piece is thrust forward into its opening square while the camera dollies and zooms onto the side of that piece — framing it so it fills most of the view — where a project panel is revealed. Each opening also hosts a **shared, persistent community game** against a custom-trained chess engine: any visitor can contribute **one move per page-load**, the bot replies, and the game persists across all visitors until it ends — then that opening's game resets and is kept in a **per-opening archive** of past games.

### Camera & entry experience (director-controlled, non-interactive)
The camera is **fully director-controlled — the user can never orbit, pan, or zoom it themselves.** The experience is a guided sequence of framed shots:
1. **Establishing shot:** the page opens on the chess set seen **from a distance, at a low three-quarter angle**, nestled in its natural surroundings. No UI chrome yet.
2. **Approach:** a single click (anywhere on the scene) dollies the camera in and settles into a **top-down-ish view from White's side** of the board, as if a player seated at White is looking down at their pieces. The opening selector buttons then fade in.
3. **Opening cinematic:** choosing an opening tweens the camera to the **side of that opening's hero piece**, zooming close so the piece dominates the frame, with the project panel revealed alongside it.

There is intentionally **no idle auto-orbit** — shots are static once settled; all camera motion is a deliberate tween between these scripted states.

### Environment & ambiance (vision — later visual pass)
The board sits in a small **natural diorama** rather than a void: greenery/terrain around the board, **little bugs crawling** across the board and ground, and **birds flying in the distance**. These are atmospheric, non-interactive details that reinforce the "garden chess table" mood. Scope/perf of the nature layer is a later visual pass; the foundation just needs the scene composed so this can be layered in (ground plane, distance fog/skybox, room for instanced critters).

### Success criteria
- Loads to the distant establishing shot of the board in nature on a modern laptop in < 4s on a warm cache; first meaningful 3D frame < 2s.
- Each opening cinematic reads as deliberate and "filmic" — synchronized piece motion + camera move, no jank, ~3–5s.
- Project content is data-driven: adding/editing an opening+project is an array edit, no scene surgery.
- The community board is authoritative and race-free: concurrent submissions resolve cleanly (first valid move wins), and the bot's reply is consistent for everyone.
- A contributed move round-trips (validate → persist → bot reply → broadcast) in a responsive time and updates all live viewers.
- Finished games are retained and replayable per opening.
- Graceful degradation: reduced-motion users, low-end GPUs, and mobile all get a usable experience.

### Non-goals (YAGNI)
- No user **accounts / auth**. Contributors are anonymous (identified only by a hashed IP for rate limiting).
- No CMS. Project content is committed source.
- No move analysis/engine-eval UI for the visitor (the engine just plays).
- No private single-visitor play. Play is the **shared community game** only (see §7).

> **Architecture note (supersedes earlier decisions):** the Community Game feature (§7) requires persistence, so the site is **no longer fully static** — it adds a **Supabase (Postgres + realtime)** backend and **serverless API routes**, and the **engine runs server-side** (not in a browser worker). The 3D front-end is still statically served; only the game API is dynamic.

---

## 2. Tech stack

| Concern | Choice | Rationale |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Static export, file routing, good DX, Vercel-native. |
| 3D | **React Three Fiber (`@react-three/fiber`) + `drei`** | Declarative scene graph; orchestrates camera/models/UI with React state. |
| Camera tweening | **`camera-controls`** (yomotsu) via `drei`'s `<CameraControls>` | Smooth `setLookAt` tween-to-target; far better than hand-rolled lerp for cinematics. |
| 2D UI overlay | **Tailwind CSS** + plain DOM (portal over canvas) | Project panels, menus, HUD. |
| App state | **Zustand** | Single source of truth shared by 3D scene + DOM overlay; framework-agnostic, no context churn. |
| Chess rules | **`chess.js`** | Battle-tested legality, SAN/FEN, game state. Used on the client for highlights and on the server for authoritative validation. |
| Backend / DB | **Supabase** (Postgres + Realtime) | Stores the shared game/move/archive rows; realtime subscriptions push live moves to all viewers. Generous free tier. |
| Server logic | **Next.js Route Handlers** (serverless functions on Vercel) | Authoritative move endpoint: validate → persist → run engine for Black → persist → broadcast. |
| Engine | **Rust→WASM, instantiated server-side** | Same engine module as the training spec, run inside the move API route (not shipped to the browser). |
| Asset pipeline | **`gltf-transform` CLI** (Draco + KTX2) | Offline optimization of sourced GLB models. |
| Hosting | **Vercel** | Static front-end on CDN + serverless API routes; env vars hold Supabase keys. |

---

## 3. Asset pipeline (3D models)

1. **Source** a cohesive high-res chess set (board + 6 piece types) from a CC/licensed pack (Quaternius, Sketchfab CC-BY, Poly Haven materials). One GLB per piece type + one board, or a single packed GLB.
2. **Optimize** offline with `gltf-transform`:
   - `weld` + `dedup` + `prune`
   - **Draco** geometry compression
   - **KTX2 (Basis)** texture compression (`etc1s` for color, `uastc` for normal/roughness where quality matters)
   - Generate LODs only if poly counts demand it (decide after measuring).
3. **Output** to `public/models/`. Target total initial 3D payload < ~6–8 MB compressed.
4. **Load** at runtime with `useGLTF` (Draco + KTX2 loaders registered once). Piece meshes are cloned/instanced from loaded prototypes.

> Pieces of the same type+color render via **instanced meshes** where feasible (notably the 8 pawns per side) to keep draw calls down. The hero piece in a cinematic is temporarily a standalone mesh so it can animate independently.

---

## 4. Scene model

A single **persistent** scene; we never tear down and rebuild the board between modes.

```
<Canvas>
  <Lighting />              // key + fill + env (HDRI), shadows on hero area
  <Board />                // static board mesh, 8x8 coordinate helpers
  <Pieces />               // 32 pieces, positioned from a board-state model
  <CinematicCamera />      // CameraControls instance, driven by state machine
  <SceneFX />              // contact shadows, optional bloom/DOF (post)
</Canvas>
<Overlay />                // DOM: menu, project panel, community board + archive HUD
```

### Coordinate model
- A pure helper maps chess squares (`a1`..`h8`) ↔ world `(x, z)` positions, with `y` for piece height. Single source of truth used by cinematics, the community board, and the archive replay viewer so animations and logic never disagree.
- Board state is a plain array/object of `{ pieceId, type, color, square }`. In the community board the **server's FEN** (via Supabase) is authoritative; the client renders from it and uses `chess.js` only for legality highlights. In cinematic mode a lightweight scripted state is used.

---

## 5. Experience state machine

State held in Zustand (`useExperienceStore`). Single enum drives both the 3D scene and the overlay.

```
INTRO ──click──▶ IDLE ──select opening──▶ OPENING_SELECTED ──▶ PLAYING_OPENING ──(timeline done)──▶ PROJECT_REVEALED
         ▲         ▲                                                                                     │
         │         └───────────────── back / deselect ◀─────────────────────────────────────────────────┘
         └─ (back to establishing shot, optional)                                                         │
                                                                                                          │
PROJECT_REVEALED ──"Contribute a move"──▶ COMMUNITY_GAME ──"View past games"──▶ ARCHIVE
                          ▲                       │                               │
                          └───────────────────────┴───────────────────────────────┘ (back)
```

| State | Camera | Pieces | Overlay |
|---|---|---|---|
| `INTRO` | distant low three-quarter establishing shot of the set in nature; static | resting at start position | none (a subtle "click to enter" hint allowed) |
| `IDLE` | settled top-down-ish view from **White's side**; static, non-interactive | resting at start position | opening selector (5 entries) |
| `OPENING_SELECTED` | begin ease toward keyframe | — | selector fades out |
| `PLAYING_OPENING` | dolly + rotate to hero piece side (synced to move) | hero piece tweens along move path | none (or subtle title) |
| `PROJECT_REVEALED` | settled on hero piece side | hero piece in place | project panel + "Contribute a move" / "Past games" |
| `COMMUNITY_GAME` | playing camera (gentle top-angled orbit, locked tilt) | live shared board from server FEN | turn/status, "your move" or "you've moved — reload", live move feed, link to archive |
| `ARCHIVE` | same playing camera | replays the selected finished game | list of past games (result, #moves, date) + replay transport controls |

Transitions are **interruptible**: selecting a different opening mid-cinematic cleanly retargets (camera-controls tweens are cancelable; piece tween is reset).

---

## 6. Cinematic opening system

### 6.1 Opening data schema
Single source array, `src/data/openings.ts`:

```ts
interface CameraKeyframe {
  // where the camera ends up, expressed relative to the hero piece
  targetSquare: Square;       // look-at anchor (usually hero's destination)
  azimuthDeg: number;         // orbit angle to frame the piece's "side"
  polarDeg: number;           // elevation
  distance: number;           // zoom
  roll?: number;              // optional dutch tilt for drama
}

interface Project {
  title: string;
  subtitle?: string;
  description: string;        // markdown-ish
  tags: string[];
  links: { label: string; url: string }[];
  media?: { type: 'image' | 'video'; src: string }[];
}

interface Opening {
  id: string;
  name: string;               // "Ruy Lopez"
  eco?: string;               // "C60"
  sanMoves: string[];         // white's line; e.g. ["e4","e5","Nf3","Nc6","Bb5"]
  heroPieceId: string;        // which piece the camera frames
  camera: CameraKeyframe;
  project: Project;
}
```

> Five placeholder entries ship in the doc/scaffold; **the user fills in real openings + projects later** (per decision). The system is fully data-driven.

### 6.2 Timeline
On `PLAYING_OPENING`:
1. Resolve the move sequence to piece destination(s) via the coordinate helper.
2. Drive **two parallel tweens**:
   - **Piece tween:** position lerp along an eased arc (slight "thrust" overshoot + settle), with a small lift on knights to imply the hop. Implemented with a per-frame interpolation in `useFrame` driven by a normalized clock (or `maath`/`@react-spring/three`).
   - **Camera tween:** `cameraControls.setLookAt(...)` to the keyframe, eased over the same duration so motion feels coupled.
3. On completion → `PROJECT_REVEALED`; reveal the project panel (CSS transition / spring), anchored to the hero piece's screen-projected side.

### 6.3 Panel anchoring
The project panel is **DOM**, not in-canvas, for crisp text/SEO. We project the hero piece's world side-point to screen space each frame (or freeze it once settled) and position the panel beside it with a connector line. `drei`'s `<Html>` is an alternative; we default to DOM-projection for layout control and accessibility.

---

## 7. Community Game (shared, persistent per opening)

Each opening hosts **one persistent game that all visitors collaborate on**, played by the community (White) against the bot (Black). A visitor may contribute **one move per page-load**; after submitting, the client locks ("you've made your move — reload to play another"), gated by a per-IP cooldown. The board updates live for everyone via Supabase realtime. When a game ends (checkmate/stalemate/draw) it is archived and a fresh game seeded from the opening's line takes its place.

### 7.1 Turn model
- **Community = White, bot = Black**, always.
- Each game is **seeded** from the opening's `sanMoves`. The game always **rests on "White (community) to move"** — if seeding leaves Black to move, the server makes the bot's reply at creation time so visitors always arrive on their turn.

### 7.2 Contribution flow (client)
- **Input:** click a piece → legal destinations highlight (`chess.js` on the client, purely for UX) → click to move → confirm. Drag is a progressive enhancement.
- **Submit:** `POST /api/openings/:id/move { ply, uci }`. On success the server returns the new state (with the bot's reply already applied); the board animates White's move then Black's reply using the cinematic piece-tween. Captures animate to a "captured tray."
- **Lock:** after a successful submit (or a `409`), the local board enters a "you've moved" state; further moves require a reload (and the cooldown to elapse).
- **Concurrency:** if another visitor moved first, the server responds `409 Conflict` with the current state; the client re-syncs and shows "someone moved first."
- **Live spectating:** while viewing, a Supabase realtime subscription on the game pushes others' moves; the board animates them in even without contributing.

### 7.3 Server endpoints (authoritative)
```
GET  /api/openings/:id/game            → { gameId, fen, ply, status, moves[] }   // active game
POST /api/openings/:id/move            → { fen, ply, status, lastMoves:[white,black?] } | 409
GET  /api/openings/:id/games           → paginated list of finished games (archive)
GET  /api/games/:gameId                → full move list (PGN) for replay
```

**`POST /move` algorithm:**
1. Rate-limit check on hashed IP (cooldown). Reject `429` if too soon.
2. Load active game; assert `status = in_progress` and it is **White to move**.
3. **Compare-and-set** on `ply`: if request `ply` ≠ current, return `409` + current state.
4. Validate the `uci` move legality; apply White's move (`chess.js` server-side).
5. Check end conditions → if terminal, finalize (§7.5) and return.
6. Else run **the engine** (server-side WASM, §engine-spec) for Black; apply; check end conditions.
7. Persist both moves + new game row (incremented `ply`); broadcast via realtime; return new state.

### 7.4 Difficulty
The bot plays at a fixed configured level per deployment (env-tunable depth/time + temperature); since the community game is shared, level is a site setting, not per-visitor.

### 7.5 Game end & reset
On checkmate/stalemate/draw: set `games.status` to the terminal result, stamp `ended_at`, store final `pgn`. Immediately create a **new** active game for that opening, seeded from the opening line (§7.1). The finished game remains in the table as part of the **archive** (§7.6).

### 7.6 Archive (past games per opening)
- `GET /api/openings/:id/games` lists finished games for that opening: result, move count, start/end timestamps.
- Selecting one enters `ARCHIVE` state and opens a **replay viewer**: the 3D board steps through the stored moves with prev / next / play-pause / scrub controls, reusing the coordinate helper and piece-tween. PGN export available.
- Active and finished games live in the same `games` table, distinguished by `status`.

### 7.7 Data model (Supabase / Postgres)
```sql
games (
  id           uuid pk default gen_random_uuid(),
  opening_id   text not null,                 -- matches Opening.id
  fen          text not null,                 -- current position
  ply          int  not null,                 -- concurrency token (half-moves applied)
  status       text not null,                 -- 'in_progress' | 'white_win' | 'black_win' | 'draw'
  result       text,                          -- e.g. '1-0','0-1','1/2-1/2' when finished
  pgn          text,                          -- filled on finish for archive/replay/export
  started_at   timestamptz not null default now(),
  ended_at     timestamptz
);
-- exactly one in_progress game per opening_id (partial unique index)
create unique index one_active_per_opening
  on games(opening_id) where status = 'in_progress';

moves (
  id          uuid pk default gen_random_uuid(),
  game_id     uuid not null references games(id),
  ply         int  not null,                  -- 1-based half-move number
  san         text not null,
  uci         text not null,
  side        text not null,                  -- 'white' (community) | 'black' (bot)
  actor_ip_hash text,                         -- null for bot moves
  created_at  timestamptz not null default now(),
  unique (game_id, ply)
);

rate_limits (
  ip_hash      text pk,
  last_move_at timestamptz not null
);
```
- **RLS:** anon role gets **read-only** on `games`/`moves` (for live board + archive). All writes go **only** through the server (service-role key in the API route) — clients can never write directly.
- **Realtime:** clients subscribe to `moves`/`games` rows for the active game id to receive live updates.
- IPs are stored **hashed (salted)**, only for cooldown — no PII retained.

---

## 8. Performance, accessibility, fallbacks

- **Loading:** `<Suspense>` with a branded loader; preload board + start-position pieces, lazy-load nothing the first frame doesn't need. (No engine bundle to warm — the engine is server-side now.)
- **Render budget:** clamp `dpr` to `[1, 1.75]`; `frameloop="demand"` during `IDLE`/`PROJECT_REVEALED` where motion is minimal; instanced pawns; contact shadows over full shadow maps on low-end.
- **Network/realtime:** subscribe to realtime only for the currently-viewed opening's game; unsubscribe on navigation. Optimistic UI on submit, reconciled by the server response.
- **Reduced motion:** `prefers-reduced-motion` → skip cinematic tweens, hard-cut camera to keyframe and reveal panel.
- **Mobile / low-end:** detect via GPU tier (`detect-gpu`); drop post-processing, lower shadow res, reduce DPR. The camera is director-controlled (no orbit gesture); a tap advances INTRO→IDLE and selects openings.
- **Camera input:** user camera control (orbit/pan/zoom/dolly) is **disabled** in all states — the camera only moves via scripted tweens. The rig stays mounted (for tweening) but with all input gestures turned off.
- **Accessibility:** all project content exists as real DOM (keyboard-navigable, screen-reader friendly); openings selectable via a standard list, not only via 3D; respect focus order.
- **SEO:** project text server-rendered in DOM overlay; per-project metadata.

---

## 9. Project structure (target)

```
/
├─ public/
│  ├─ models/            # optimized GLB (Draco/KTX2)
│  └─ hdri/              # environment map
├─ engine/               # Rust→WASM engine (shared with training spec); built artifact imported by the API
├─ supabase/             # SQL migrations (schema §7.7), RLS policies
├─ src/
│  ├─ app/
│  │  ├─ (site)/         # pages, layout, metadata
│  │  └─ api/            # Route Handlers: openings/[id]/move, /game, /games; games/[id]
│  ├─ scene/             # Canvas, Board, Pieces, CinematicCamera, FX
│  ├─ cinematic/         # timeline, tweens, panel anchoring
│  ├─ community/         # live board controller, submit client, realtime subscription
│  ├─ archive/           # past-games list + replay viewer/transport
│  ├─ server/            # engine loader (server WASM), supabase service client, rate limit, move algorithm
│  ├─ state/             # zustand stores (experience, board view)
│  ├─ data/              # openings.ts (the 5 entries)
│  └─ lib/               # coords helper, gpu tier, loaders, chess.js glue, supabase browser client
└─ docs/specs/
```

Each unit is independently understandable: `lib/coords` knows nothing about React; `cinematic` consumes `data` + `state`; `community` consumes `state` + the API contract; `server` owns the authoritative move algorithm + engine. Boundaries are well-defined interfaces.

---

## 10. Build & deploy

- `next build` → Vercel. The site uses Next.js **server functions** for the game API, so it is **not** a pure static export; the 3D front-end is still statically served/CDN-cached.
- Large assets (`models/`, `hdri/`) served from `public/` via CDN with long cache headers; hashed for cache-busting.
- **Env vars (Vercel):** `SUPABASE_URL`, `SUPABASE_ANON_KEY` (client, read-only), `SUPABASE_SERVICE_ROLE_KEY` (server only), `IP_HASH_SALT`, `BOT_LEVEL`, engine config.
- The engine WASM artifact is built from `engine/` and bundled into the API route's serverless function.
- CI sanity: typecheck + lint; a headless smoke test that the scene mounts; an API integration test that `POST /move` validates, persists, and returns a bot reply against a test Supabase project.

---

## 11. Open items to resolve during planning
- Exact sourced model set + license confirmation.
- Whether post-processing (bloom/DOF) is worth the budget on the cinematic — decide after a perf spike.
- Drag-and-drop vs. click-only for v1 of the community board (click-only is the floor).
- Serverless engine **time budget vs. cold starts** on Vercel — confirm the chosen `BOT_LEVEL` search time fits the function limit comfortably (see engine spec §7).
- Cooldown duration + whether to also show a lightweight "moves contributed today" stat.
```