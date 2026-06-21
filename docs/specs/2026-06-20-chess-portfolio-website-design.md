# Chess Portfolio Website — Design Spec

**Date:** 2026-06-20
**Status:** Approved design (pre-implementation-plan)
**Companion spec:** `2026-06-20-chess-engine-training-design.md`

---

## 1. Purpose

A personal portfolio built around a high-resolution, interactive 3D chess scene. Each of ~5 projects is represented by a **white opening**. Selecting an opening plays a cinematic: the relevant piece is thrust forward into its opening square while an orbital camera rotates and zooms onto the side of that piece, where a project panel is revealed. After exploring the projects, a visitor can switch into **Play Mode** and play a full game against a custom-trained chess engine that runs entirely in their browser.

### Success criteria
- Loads to an interactive orbiting board on a modern laptop in < 4s on a warm cache; first meaningful 3D frame < 2s.
- Each opening cinematic reads as deliberate and "filmic" — synchronized piece motion + camera move, no jank, ~3–5s.
- Project content is data-driven: adding/editing an opening+project is an array edit, no scene surgery.
- Play Mode enforces legal chess and returns engine moves with no perceptible UI freeze (engine off the main thread).
- Graceful degradation: reduced-motion users, low-end GPUs, and mobile all get a usable experience.

### Non-goals (YAGNI)
- No accounts, backend, or database. Fully static.
- No multiplayer / online play. Single visitor vs. local engine only.
- No CMS. Project content is committed source.
- No move analysis/engine-eval UI for the visitor (the engine just plays).

---

## 2. Tech stack

| Concern | Choice | Rationale |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Static export, file routing, good DX, Vercel-native. |
| 3D | **React Three Fiber (`@react-three/fiber`) + `drei`** | Declarative scene graph; orchestrates camera/models/UI with React state. |
| Camera tweening | **`camera-controls`** (yomotsu) via `drei`'s `<CameraControls>` | Smooth `setLookAt` tween-to-target; far better than hand-rolled lerp for cinematics. |
| 2D UI overlay | **Tailwind CSS** + plain DOM (portal over canvas) | Project panels, menus, HUD. |
| App state | **Zustand** | Single source of truth shared by 3D scene + DOM overlay; framework-agnostic, no context churn. |
| Chess rules | **`chess.js`** | Battle-tested legality, SAN/FEN, game state. |
| Engine | **WASM module + Web Worker** | See engine spec; site treats it as a black-box worker. |
| Asset pipeline | **`gltf-transform` CLI** (Draco + KTX2) | Offline optimization of sourced GLB models. |
| Hosting | **Vercel** (static export) | CDN for large GLB/WASM assets, free tier, custom domain. |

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
<Overlay />                // DOM: menu, project panel, play-mode HUD
```

### Coordinate model
- A pure helper maps chess squares (`a1`..`h8`) ↔ world `(x, z)` positions, with `y` for piece height. Single source of truth used by both cinematics and Play Mode so animations and logic never disagree.
- Board state is a plain array/object of `{ pieceId, type, color, square }`. `chess.js` is the authority in Play Mode; in cinematic mode a lightweight scripted state is used.

---

## 5. Experience state machine

State held in Zustand (`useExperienceStore`). Single enum drives both the 3D scene and the overlay.

```
IDLE ──select opening──▶ OPENING_SELECTED ──▶ PLAYING_OPENING ──(timeline done)──▶ PROJECT_REVEALED
  ▲                                                                                      │
  └───────────────── back / deselect ◀──────────────────────────────────────────────────┘
                                                                                          │
PROJECT_REVEALED ──"Play this line"/"Play the engine"──▶ PLAY_MODE ──exit──▶ IDLE
```

| State | Camera | Pieces | Overlay |
|---|---|---|---|
| `IDLE` | slow auto-orbit around board center | resting at start position | opening selector (5 entries) |
| `OPENING_SELECTED` | begin ease toward keyframe | — | selector dims |
| `PLAYING_OPENING` | dolly + rotate to hero piece side (synced to move) | hero piece tweens along move path | none (or subtle title) |
| `PROJECT_REVEALED` | settled on hero piece side | hero piece in place | project panel anchored to piece side |
| `PLAY_MODE` | playing camera (gentle top-angled orbit, locked tilt) | full interactive set | turn indicator, level selector, captured pieces, resign/new |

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

## 7. Play Mode

- **Rules:** `chess.js` is authoritative. The 3D board renders from its FEN.
- **Input:** click a piece → legal destination squares highlight (lifted tiles / rings) → click to move. Drag-and-drop is a progressive enhancement.
- **Animation:** moves reuse the cinematic piece-tween (shorter, no camera move). Captures animate the taken piece off-board to a "captured tray."
- **Engine turn:** after the human move, post `{ fen, level }` to the engine worker; on `{ bestmove }`, apply via `chess.js` and animate. UI shows a subtle "thinking" indicator; **never blocks the main thread**.
- **Controls:** difficulty/level selector (maps to engine search depth/time + temperature), new game, resign, flip board, optional "start from this opening's line."
- **End states:** checkmate/stalemate/draw detection from `chess.js`, with a result overlay.

### Engine worker interface (site side)
```ts
// → worker
{ type: 'init' }                          // load wasm + weights
{ type: 'go', fen: string, level: 1..5 }  // request a move
{ type: 'stop' }
// ← worker
{ type: 'ready' }
{ type: 'bestmove', uci: string, info?: { depth, scoreCp, nodes } }
```
The site is agnostic to the engine internals; contract is this message protocol (see engine spec §Integration).

---

## 8. Performance, accessibility, fallbacks

- **Loading:** `<Suspense>` with a branded loader; preload board + start-position pieces, lazy-load nothing the first frame doesn't need; warm the engine worker in the background after first paint.
- **Render budget:** clamp `dpr` to `[1, 1.75]`; `frameloop="demand"` during `IDLE`/`PROJECT_REVEALED` where motion is minimal; instanced pawns; contact shadows over full shadow maps on low-end.
- **Reduced motion:** `prefers-reduced-motion` → skip cinematic tweens, hard-cut camera to keyframe and reveal panel.
- **Mobile / low-end:** detect via GPU tier (`detect-gpu`); drop post-processing, lower shadow res, reduce DPR; touch input for orbit + tap-to-move.
- **Accessibility:** all project content exists as real DOM (keyboard-navigable, screen-reader friendly); openings selectable via a standard list, not only via 3D; respect focus order.
- **SEO:** project text server-rendered in DOM overlay; per-project metadata.

---

## 9. Project structure (target)

```
/
├─ public/
│  ├─ models/            # optimized GLB (Draco/KTX2)
│  ├─ engine/            # engine.wasm, nnue weights blob
│  └─ hdri/              # environment map
├─ src/
│  ├─ app/               # Next.js routes, layout, metadata
│  ├─ scene/             # Canvas, Board, Pieces, CinematicCamera, FX
│  ├─ cinematic/         # timeline, tweens, panel anchoring
│  ├─ play/              # play-mode controller, chess.js glue, worker client
│  ├─ state/             # zustand stores (experience, game)
│  ├─ data/              # openings.ts (the 5 entries)
│  ├─ lib/               # coords helper, gpu tier, loaders
│  └─ workers/           # engine.worker.ts
└─ docs/specs/
```

Each unit is independently understandable: `lib/coords` knows nothing about React; `cinematic` consumes `data` + `state`; `play` consumes `state` + the worker contract. Boundaries are well-defined interfaces.

---

## 10. Build & deploy

- `next build` with static export (`output: 'export'`) → Vercel.
- Large assets (`models/`, `engine/`) served from `public/` via CDN with long cache headers; weights/wasm hashed for cache-busting.
- CI sanity: typecheck + lint + a headless smoke test that the scene mounts and the worker initializes.

---

## 11. Open items to resolve during planning
- Exact sourced model set + license confirmation.
- Whether post-processing (bloom/DOF) is worth the budget on the cinematic — decide after a perf spike.
- Drag-and-drop vs. click-only for v1 of Play Mode (click-only is the floor).
```