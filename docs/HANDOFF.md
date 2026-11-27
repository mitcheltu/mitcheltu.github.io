# Project Handoff — Portfolio + Contributed World

**Last updated:** 2026-08-19 (rev 2)
**Branch:** `master`
**Status:** Portfolio has left 3D entirely. Landing page is nature-themed with scroll-driven growth animations; the world is first-person and pixelated.

Authoritative spec: **`docs/specs/2026-08-19-riso-landing-and-first-person-world-design.md`**
(Note: the spec still describes the *risograph* landing theme and the *blotch* filter from rev 1. Both were replaced in rev 2 — this handoff is the current truth on those two points. Everything else in the spec still holds.)

---

## 1. What this project is

Two routes, doing two different jobs:

| Route | What it is |
|---|---|
| **`/`** | The portfolio. A nature-themed page that germinates as you scroll: projects, experience, contact. No three.js is imported here at all. |
| **`/world`** | A first-person 3D garden. Contains **no project content**. It exists so that **visitors contribute to it**, and everyone who comes later sees the accumulation. |

An **Explore** link is the seam between them.

### Why the split

The 3D scene had been a *menu* — tables and a physics book you clicked to read project copy. That made it bad at presenting work and bad at being a place. Splitting the two let each be good at one thing. `/world` is a separate route (not a phase) so the three.js bundle never loads for someone who only reads the portfolio.

---

## 2. Current state — all built, all green

**246 tests pass · `tsc` clean · `eslint .` clean · `next build` green · APIs smoke-tested live.**

### Landing page (`/`) — nature theme, growth animations

Parchment ground, deep-forest ink, moss/fern/sage greens, bark, and a single warm `bloom` accent used sparingly. The same greens drive the 3D world's trees, so the flat page and the walkable garden are the same forest.

**Everything arrives by growing rather than fading.** That is the theme: a portfolio that germinates as you scroll it.

- `src/ui/landing/` — `PaperDefs`, `Canopy`, `VineRail`, `Grain`, `GrowthFallback`, `Hero`, `ProjectCard`, `ProjectGrid`, `ExperienceList`, `SectionHeading`, `ExploreLink`, `Contact`.
- **`VineRail`** draws a vine down the left margin using `stroke-dashoffset` on a `scroll(root block)` timeline, sprouting leaves at staggered ranges. The path carries `pathLength="1"`, which normalises its real length to 1 unit — that trick is why this needs no JS measuring pass and no GSAP DrawSVG (which is a paid Club plugin).
- Growth utilities live in `globals.css`: `.grow` (a shoot pushing up), `.unfurl` (a leaf opening), `.stem` (a stem extending), `.sway` (idle), `.vine-path`.
- Project images are masked into leaf shapes and duotoned green, so imagery belongs to the same plant life rather than sitting in rectangles on top of it.
- All motion is **native CSS scroll-driven animation**, which runs off the main thread and so cannot jank the way a scroll listener does. Support is ~84% (Chrome/Edge 115+, Firefox 132+, Safari 18+); `GrowthFallback` feature-detects and *only then* attaches an IntersectionObserver adding `.in-view`, which the `@supports not (...)` block turns into plain transitions. Nothing runs at all on supporting browsers.
- `prefers-reduced-motion` stills every one of them.
- Content is still placeholder (`data/projects.ts`, `data/site.ts`).

### First person (`/world`)

- Pure, unit-tested: `scene/player/playerPhysics.ts`, `headBob.ts`, `terrain.ts`, `orientation.ts`.
- Velocity uses a **frame-rate independent** exponential approach, not the per-frame lerp most tutorials use.
- Head bob is driven by **distance travelled, not time**, so it freezes mid-stride when you stop.
- Ground is the cap of a 3000-unit sphere; `groundHeight` is analytic, so no raycasts.
- Mouse look is **`usePointerLook.ts`, not drei `PointerLockControls`** — see §3, this was a real bug.
- **`scene/Trees.tsx`** — ~260 instanced trees from the seeded, deterministic `scene/treeLayout.ts`. Instanced because one mesh per tree would be 520 draw calls; as InstancedMeshes it is six. Trunks are colliders. Placement is fixed by seed on purpose: a forest that reshuffles on reload is not a *place*.
- Interaction is proximity + `E` (`ui/Reticle`). `ui/WorldGate` is the click that grants pointer lock.

### The pixelation filter

`scene/PixelateEffect.ts` — the third filter this project has had (tilt-shift DoF → colour blotches → this). Three steps, all needed:

1. UVs snapped to a block grid, **sampling each block's centre** — corner sampling shifts the image half a block and makes the grid drift against the screen edges.
2. Per-channel posterisation. Snapping alone just looks like a low-resolution render; the palette reduction is what makes it read as pixel art.
3. A 4×4 Bayer ordered dither keyed to the **block**, not the screen pixel, so the pattern moves with the blocks instead of crawling under them as the camera turns.

Tuning lives in `scene/pixelParams.ts`. The trees use `flatShading` on purpose: smooth spheres fight pixelation, whereas flat facets give it large areas of flat colour to quantise.

**Clarity.** The filter is atmosphere, and atmosphere must not fight legibility — chess pieces at 5px blocks are genuinely unreadable, and reading the board is the entire reason to walk over to it. So `CLARITY_BY_PHASE` in `pixelParams.ts` dials the effect back per phase: fully clear at the board and the archive, partially at the pond, untouched while walking or sprinting (the track is about motion, not detail).

One `uClarity` uniform dissolves all three shader stages together — at clarity 1 the block falls to a single pixel and posterise/dither/edge all go to zero, which is arithmetically identical to no filter at all, so a focused board is genuinely clean rather than merely less chunky. The effect eases its own clarity inside `update()` from a getter passed at construction; driving it from a React `useFrame` would mean mutating a memoised value every frame, which the React Compiler rules reject.

### Contributions

| Mechanic | Files | Moderation surface |
|---|---|---|
| **Worn paths** | `lib/wornPaths.ts`, `server/worldGridRepo.ts`, `api/paths`, `scene/useWornPaths.ts`, `state/wornPathsClient.ts` | **None** — no text input at all |
| **100m dash** | `lib/dash.ts`, `scene/Track.tsx`, `ui/DashHUD.tsx`, `ui/WindOverlay.tsx`, `state/dashStore.ts` | Name only |
| **Biggest catch** | `scene/fishing.ts` + `ui/FishingHUD.tsx`, wired to the board | Name only |
| **Community chess** | unchanged from Plan B | Name only |

Leaderboards share one substrate: `lib/leaderboard.ts` (pure) + `server/leaderboardRepo.ts` + `api/leaderboard/[board]`. Adding an event means adding one entry to `BOARDS`.

---

## 3. Two bugs worth not reintroducing

### Turning around flipped the view upside down

drei's `PointerLockControls` keeps no rotation state. Each mouse move it reads `camera.quaternion` back, decomposes it to a YXZ euler, adds the delta, and recomposes. That round-trip is lossless **only while roll is zero**. Head bob writes a roll into `rotation.z`, and past certain yaw angles the decomposition resolves to a flipped pitch.

Measured against the old approach: **210 of 400 simulated frames inverted, worst up-vector dot −1.0** (fully upside down).

The fix is `usePointerLook`, which owns yaw and pitch so nothing is ever read back off the camera, plus `orientation.ts` composing yaw → pitch → roll in YXZ order fresh every frame. `orientation.test.ts` sweeps every heading × pitch × bob phase asserting `up · worldUp > 0`; that test fails against the old approach.

> **Do not write to `camera.rotation.z` while any controls read the camera back.**

### The track looked bent

The lane was built from short horizontal planes, each dropped to the ground height at its own centre. Because the ground curves, every plane sat level while its neighbours sat lower — a sawtooth that read as the lane bending away.

`Track.tsx` now builds **one ribbon `BufferGeometry`** whose vertices sample `groundHeight` directly: straight in X and Z by construction, continuous in Y. Lane-edge lines and 10m markers were added because nothing reads "straight" like a pair of parallel lines running to a vanishing point.

---

## 4. The sprint

Run in **first person**, not the side-on tracking shot it started as — speed only feels like speed from inside your own head, and the wind only reads as effort if it is happening to *you*.

`SeatedCamera` rides the runner with distance-phased head bob and a 16° FOV kick. `ui/WindOverlay.tsx` layers streaks and a vignette whose intensity tracks speed; streak animation duration shortens as you accelerate. Speed is quantised to 0.5 m/s in the store selector so the overlay re-renders a handful of times per run rather than sixty times a second.

The mechanic itself (`lib/dash.ts`) is arcade track-and-field: alternate left/right in rhythm. Speed comes from cadence **consistency**, not raw press count — a wrong key stumbles you, and a ragged cadence converts to less speed than an even one at the same average rate.

---

## 5. Moderation posture

Every write path is server-authoritative. In order of how much each actually protects:

1. **Prefer mechanics with no text.** Worn paths accept nothing but a cell index.
2. **`lib/nameFilter`** on every name — normalization, leetspeak folding, banned list, 24-char cap.
3. **Value plausibility** server-side: dash time floor, catch size bounds, and `validateMeta` checking a run's stride count against the distance it claims.
4. **Per-IP rate limiting** (`server/rateLimit.ts`).
5. **Owner purge** — see the SQL at the bottom of `supabase/schema.sql`.

**Be honest about (3) and (4):** they are deterrence, not security. Someone can forge a plausible POST. For a portfolio site the real backstop is that everything is purgeable.

Free-form **message stones** were designed and deliberately **deferred** — strongest idea, highest abuse risk. See §11 of the spec for the full ranked idea list (plant a seed, lantern release, collective windchime, season vote, pixel mural).

---

## 6. Resilience — read this before debugging a 500

`server/withFallback.ts` wraps **all three** repositories (chess, leaderboards, worn paths). If Supabase is unreachable — DNS failure, an outage, antivirus intercepting TLS — reads and writes silently degrade to an in-memory repo and the world keeps working. It warns **once** per process, not per request.

This was added because the Supabase host in `.env.local` no longer resolves (`ENOTFOUND esvsegssutetqpaialtp.supabase.co`), which was 500ing `/api/paths`, `/api/leaderboard/*` **and** `/api/chess/state`. That last one is the same 500 seen back in June.

> **Trade-off, stated plainly:** while the remote is down, contributions land in memory and are lost on restart. For footprints and scores that is clearly better than refusing to render. It would not be acceptable for anything a visitor believes they have permanently saved.

**To restore real persistence:** create a Supabase project, run `supabase/schema.sql` (it now also creates `world_grids` and `scores`), and set `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`.

---

## 7. Deleted

**Rev 1** removed the book and the click-to-focus navigation: `ProjectBook`, `CurlPage`, `CoverBoard`, `usePageTurn`, `pageCurl`, `pageTexture`, `bookStore`, `BookControls`, `Tables`, `ProjectNav`, `ProjectPanel`, `CinematicCamera`, `IntroGate`, `AboutModal`, `TopNav`, and the flight-path half of `cameraPoses`.

The 3D page-turn physics built in June is gone. It worked; it just had no job once projects left the world.

**Rev 2** removed the risograph layer: `BlotchEffect`, `blotchParams`, `BlotchField`, `RisoDefs` (now `PaperDefs`), and the whole riso palette.

---

## 8. Environment gotchas

1. **Corporate TLS proxy.** Plain `npm install` fails with `UNABLE_TO_VERIFY_LEAF_SIGNATURE`. A CA bundle is at `.tmp-cacerts.pem` (gitignored, **never commit**):
   ```bash
   export NODE_EXTRA_CA_CERTS="C:/Users/mitch/Personal Website/.tmp-cacerts.pem"
   ```
   `npm test`, `tsc` and `eslint` are local and do not need it.
2. **React Compiler lint rules are on.** `react-hooks/immutability` and `react-hooks/purity` reject the ordinary R3F habit of mutating a `useThree()` camera. Take the camera from the **frame state** instead (`useFrame((state) => state.camera)`), which is what `Player` and `SeatedCamera` do. Likewise: no `setState` directly in an effect body (see `Stage.tsx` using `useSyncExternalStore`), and no impure calls such as `performance.now()` during render.
3. **Next 16 / Tailwind v4 / Zod 4.** `next lint` is gone (use `eslint .`). Use `z.url()`, not `z.string().url()`.
4. **Test renderer.** Mock `./player/Player`, `./SeatedCamera`, `./Scenery` and `./PostFX` in R3F component tests — no canvas, no pointer-lock target, no shader compiler.
5. **Scroll-driven CSS needs a real browser.** jsdom does not implement `animation-timeline`, so the growth animations can only be judged by eye. That the classes are applied *is* asserted in the landing tests.
6. **Bash heredocs in this environment mangle backticks.** Use the Write tool for files containing them.
7. Stray `C:\Users\mitch\package-lock.json` causes a harmless "multiple lockfiles" build warning.
8. **Disk was ~100% full in June.** Flag if commits or builds start failing with "No space left on device".

---

## 9. What still needs a human

Nothing here is a correctness question — all of it is taste, and none of it can be checked headlessly:

- **The filter's look.** Open `/world` and adjust `scene/pixelParams.ts` — `pixelSize` (block size), `colorLevels` + `posterize` (palette reduction), `dither`, `edge`.
- **The walking feel.** `DEFAULT_PHYSICS` in `playerPhysics.ts` (`walkSpeed`, `accel`, `decel`) and `DEFAULT_BOB` in `headBob.ts` (`strideLength`, `amplitudeY`, `amplitudeRoll`).
- **Mouse sensitivity.** `SENSITIVITY` in `usePointerLook.ts`.
- **Forest density.** `TREE_COUNT` and the clearance radii in `scene/treeLayout.ts`.
- **The growth animations.** Timing lives in the `animation-range` values in `globals.css`.

Also outstanding: **real portfolio content**. Everything in `data/projects.ts` and `data/site.ts` is still `Project One` / `Your Name`.
