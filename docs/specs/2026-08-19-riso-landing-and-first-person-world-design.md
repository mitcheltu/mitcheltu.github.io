# Riso Landing Page + First-Person Contributed World — Design

**Date:** 2026-08-19
**Status:** Approved, in implementation
**Supersedes:** `docs/specs/2026-06-22-garden-portfolio-design.md` (tilt-shift miniature garden, projects-on-tables, book navigation) and `docs/specs/2026-06-22-garden-dressing-design.md`.
**Historical only:** `docs/specs/2026-06-20-chess-portfolio-website-design.md`, `docs/specs/2026-06-20-chess-engine-training-design.md`.

---

## 1. The pivot

The portfolio leaves 3D entirely.

Previously the 3D scene was a **menu**: tables and a physics book existed so a visitor could click them to read project copy. That conflated two jobs — presenting work, and being an interesting place — and did neither well.

The new split:

- **`/` — a 2D landing page** is the portfolio. Projects and experience live here, in a risograph-print visual language. This is the page a recruiter reads.
- **`/world` — a first-person 3D world** is a *place*, not a menu. It contains no project content at all. Its purpose is that **visitors contribute to it** and every later visitor sees the accumulation.

An **Explore** link on the landing page is the seam between them.

### Why routes, not phases

`/world` is a separate Next route rather than another `experienceStore` phase, so the three.js + drei + postprocessing bundle never loads on the landing page. The landing page stays fast, and browser back/forward behave correctly.

---

## 2. Landing page (`/`)

### 2.1 Visual direction — risograph print

Chosen over editorial brutalism (increasingly template-like) and a botanical field-notes look. The deciding argument is conceptual continuity: the world's post-process filter (§5) paints the 3D scene in abstract colour blotches, and the landing page is built from the *same* blotches in 2D. Pressing Explore reads as walking **into** the page rather than leaving it.

Reference techniques drawn from research:

- SVG `feTurbulence` grain overlay at 15–30% for tactile, non-digital surface quality.
- Deliberate imperfection and misregistration as a signal of human authorship.
- Limited ink passes, as real risograph printing has.

### 2.2 Palette

Real riso uses 2–3 ink passes, so the page does too.

| Token | Value | Role |
|---|---|---|
| `--paper` | `#F2EDE4` | ground |
| `--ink` | `#1A1A18` | type |
| `--riso-pink` | `#FF48B0` | first pass (fluorescent pink) |
| `--riso-blue` | `#0078BF` | second pass |
| `--riso-yellow` | `#FFE800` | rare third pass, accents only |

These exact values are re-used as the shader's ink palette in §5.

### 2.3 The blotch substrate

Large soft radial blobs in `mix-blend-mode: multiply`, each routed through one shared SVG `feTurbulence` + `feDisplacementMap` so edges are ragged rather than circular. Where pink and blue overlap, the multiply produces the muddy third colour that makes riso legible as riso.

Motion is **CSS keyframes only** — no `requestAnimationFrame`, no JS animation loop. `prefers-reduced-motion: reduce` freezes them. The whole layer is `aria-hidden` and `pointer-events: none`.

### 2.4 Typography

- **Display:** Bricolage Grotesque (variable, distinctive, not yet ubiquitous).
- **Metadata:** Geist Mono (already installed) for years, tags, indices.
- **Misregistration:** headings render a duplicate of themselves offset a few pixels in the second ink under `multiply`, imitating a misaligned print pass.

### 2.5 Structure

Hero (name, tagline, Explore) → Selected Work → Experience → Contact.

Projects are cards with halftone-screened imagery (CSS mask + SVG dot pattern) and an off-register colour shadow. Experience is a mono-ruled ledger rather than more cards, so the two sections do not visually rhyme.

### 2.6 Components

All under `src/ui/landing/`, each single-purpose:

`BlotchField`, `Grain`, `Hero`, `ProjectCard`, `ProjectGrid`, `ExperienceList`, `ExploreLink`, `Contact`.

### 2.7 Data model changes

- `ProjectSchema` **drops** `table` (nothing is positioned in 3D anymore) and **gains** `year` and `role`.
- `data/site.ts` gains `experience: ExperienceEntry[]` (`org`, `role`, `period`, `detail`).
- Content stays placeholder for now.

---

## 3. Deletions

The book and the click-to-focus navigation are removed outright, not left dormant:

```
src/scene/ProjectBook.tsx      src/scene/CurlPage.tsx        src/scene/CoverBoard.tsx
src/scene/usePageTurn.ts       src/scene/pageCurl.ts(+test)  src/scene/pageTexture.ts
src/scene/Tables.tsx(+test)    src/scene/CinematicCamera.tsx
src/state/bookStore.ts         src/ui/BookControls.tsx
src/ui/ProjectNav.tsx(+test)   src/ui/ProjectPanel.tsx(+test)
src/scene/cameraPoses.ts       — replaced by a trimmed version
```

`cameraPoses` survives in reduced form: first-person still needs fixed **seated** poses for the moment a player sits down at the chess table, the pond, or the track.

---

## 4. First-person player

### 4.1 Pure modules (TDD)

| Module | Responsibility |
|---|---|
| `scene/player/playerPhysics.ts` | input + velocity + dt → new velocity/position |
| `scene/player/headBob.ts` | distance travelled + speed → camera bob offsets |
| `scene/player/terrain.ts` | ground height and walkable bounds |

**Physics.** Velocity approaches a target exponentially:

```
v += (target - v) * (1 - exp(-k * dt))
```

This is frame-rate independent, unlike the `v += (target - v) * 0.3` seen in most three.js tutorials, which changes feel with framerate. Sprint multiplies target speed. No jump — the world is a garden, not a platformer.

**Head bob.** Driven by **distance travelled, not elapsed time**. This is the detail that sells walking: bob freezes mid-stride when you stop, instead of continuing to sway in place.

```
phase   = (distance / strideLength) * PI
bobY    = A * sin(2 * phase)      // two vertical oscillations per stride
bobRoll = B * sin(phase)          // one lateral roll per stride
```

Amplitudes scale with current speed, so a slow walk barely bobs. Sprinting adds a small FOV kick.

**Terrain.** The existing ground is a large sphere read as a hill. Height is analytic:

```
y = sqrt(R^2 - x^2 - z^2) + (HILL_TOP_Y - R)
```

`HILL_RADIUS` increases from 60 to 800 so the surface is walkable over the ~120-unit span the world now needs. The former exaggerated curvature existed to serve the tilt-shift miniature look, which is being scrapped anyway. Distance fog hides the sphere's edge.

### 4.2 `scene/player/Player.tsx`

Thin R3F component: drei `PointerLockControls`, a `useFrame` composing the three pure modules onto the camera, and collision as radius clamps against a static collider list. All decisions live in the pure modules; this file only wires them.

### 4.3 Entering

Pointer lock requires a user gesture, so `/world` opens on a "Click to explore" gate (`ui/WorldGate`, replacing `IntroGate`).

### 4.4 Interaction

Click-to-focus hotspots are replaced by proximity: walk near an interactable, a reticle shows `E — Play a move`, press E. Pointer lock releases and the camera lerps to the seated pose. Esc returns you to exactly where you were standing.

`experienceStore` phases become:

```
GATE | EXPLORING | FOCUS_CHESS | FOCUS_POND | FOCUS_TRACK | CHESS_ARCHIVE
```

---

## 5. The blotch post-process filter

`PostFX.tsx` is rewritten. The tilt-shift `DepthOfField` and `HueSaturation` passes are deleted.

`BlotchEffect` extends `postprocessing`'s `Effect` (already a dependency) and is wrapped with `wrapEffect` from `@react-three/postprocessing`.

### 5.1 Shader

Following Inigo Quilez-style domain warping:

1. **Warp.** `q = fbm(uv*s + t)`, `r = fbm(uv*s + 4q + t)`, `f = fbm(uv*s + 4r)`. Nesting noise inside noise produces swirling organic shapes; a single noise layer only produces clouds.
2. **Quantize.** `f` is cut into 3–5 hard bands with a narrow `smoothstep` edge. **This is the step that makes it blotches rather than fog** — unquantized domain warp reads as haze; quantized, it reads as ink patches with defined borders.
3. **Colour.** Each band draws from the riso palette, with hash-seeded per-band hue and offset jitter so no two blotches are identical. This is the "little randomness".
4. **Displace.** The scene's own UVs are offset slightly by the same warp field *before* sampling. The render itself wobbles, which is what makes the result read as paint rather than as an overlay pasted on top.
5. **Grain.** Hash noise on top, matching the landing page's paper.

### 5.2 Parameters

`scale`, `warpStrength`, `bands`, `drift`, `intensity`, `inkA/inkB/inkC`, `grain`.

Defaults live in a pure `scene/blotchParams.ts` with a validation test. The shader itself gets **visual acceptance, not unit tests** — GLSL is not meaningfully unit-testable here and pretending otherwise would be theatre.

---

## 6. Worn paths

The cheapest contribution mechanic and the only one with **zero moderation surface**, because it accepts no text.

- A **128×128 grid** covers the walkable disc.
- The client samples player position every ~250ms, accumulates cell hits locally, and flushes a batch on an interval and on `visibilitychange`.
- The server increments, rate-limits per IP, and caps cells per request.
- **Storage is a single row holding a byte grid**, not a row per cell — one read, one upsert, no table bloat.
- The client uploads the grid as a `DataTexture` masking dirt colour and roughness into the ground material.
- Wear is **log-scaled and normalized against the observed max**, so early visitors are visible and a spammer only saturates their own trail rather than flattening everyone else's.

Pure module `lib/wornPaths.ts` owns cell indexing, clamping, and normalization.

---

## 7. Leaderboard substrate

Three contribution types now exist, so this is generalized rather than copy-pasted, mirroring the existing `gameRepo` pattern:

- `lib/leaderboard.ts` — pure: insert, keep top N, tie-break on earliest submission.
- `server/leaderboardRepo.ts` — interface + in-memory + Supabase REST adapters, with the same automatic in-memory fallback `getGameRepo()` already uses. That fallback also keeps local dev working around the known Avast TLS interception issue.
- `GET|POST /api/leaderboard/[board]` — POST validates the name through the existing `lib/nameFilter`, checks score plausibility, and rate-limits per IP.

Boards: `dash-100m`, `biggest-catch`.

### 7.1 100m dash

`scene/Track.tsx`, pure `lib/dash.ts`, `ui/DashHUD.tsx`.

Mechanic: alternating left/right keys in rhythm, arcade track-and-field style. Speed comes from **cadence consistency**, not raw key count — a wrong key stumbles you. Rhythm rewards skill over mashing and is incidentally less trivial to bot.

The run uses a side-on tracking camera rather than first-person; leaving first-person for the duration reads as intentional and makes the run legible.

**Anti-cheat, stated honestly.** The server rejects times below a hard floor and checks keystroke count against distance. This is deterrence, not security — a determined person can forge a POST. The real mitigation for a portfolio site is that the leaderboard is purgeable by the owner.

### 7.2 Biggest catch

Wires the existing `scene/fishing.ts` / `scene/Pond.tsx` / `state/fishingStore.ts` to the same substrate, prompting for a name on a new personal record.

---

## 8. Moderation posture

Every write path is server-authoritative. Defence in depth:

1. **Prefer mechanics with no text.** Worn paths, and eventually planting and lanterns, accept no free-form input at all.
2. **Names only, never free text** for leaderboards — passed through `lib/nameFilter` (normalization, leetspeak folding, banned list, 24-char cap).
3. **Rate limiting per IP** on every POST.
4. **Value plausibility checks** server-side (dash time floor, catch size bounds).
5. **Owner purge.** Any contributed data must be deletable without a migration.

Free-form message stones were considered and **deferred** — they are the emotionally strongest idea and the most likely to attract abuse. They wait until the substrate has proven itself on lower-stakes mechanics.

---

## 9. Testing

TDD on every pure module: `playerPhysics`, `headBob`, `terrain`, `dash`, `leaderboard`, `wornPaths`, `blotchParams`.

R3F components get smoke tests with `Player` mocked — the existing test-renderer gotcha with drei `CameraControls` applies equally to `PointerLockControls`.

Landing page gets React Testing Library tests. API routes are tested against the in-memory repos.

Two things stay **manual**: the shader's look, and the walking feel. Both are tuning, not correctness.

---

## 10. Dependencies

No new runtime dependencies. `postprocessing` is already installed for the custom `Effect`; fonts come from `next/font/google`.

---

## 11. Future contribution ideas (not in scope)

Ranked by moderation risk. Recorded so the substrate is built to accommodate them.

**No text, no moderation surface:**

- **Plant a seed** — pick a spot, plant one thing; it grows on real-world time, so the garden is visibly older on every return visit.
- **Lantern release** — float a lantern on the pond; it drifts and joins the others.
- **Collective windchime** — tune one note; the world plays what everyone chose together.
- **Season vote** — the world renders the majority's chosen weather.

**Score plus name (uses the §7 substrate):**

- Additional track and field events (long jump, javelin).

**Free-form (highest risk, deferred):**

- **Message stones** — carve a short line onto a stone that appears in the world.
- **Pixel mural wall** — r/place-style, small grid and limited palette.
