> **SUPERSEDED (2026-08-19)** by `2026-08-19-riso-landing-and-first-person-world-design.md`.
> Kept for history only.

# Garden Dressing (Plan C) — Design

**Date:** 2026-06-22
**Status:** Design / research (pre-plan). Builds on `2026-06-22-garden-portfolio-design.md`.
**Depends on:** user-supplied models (brush, rocks, animals, table, chess set). Until they arrive, every element ships as a primitive stand-in.

The goal: turn the flat OVERVIEW into a living miniature — a **creek with a mini waterfall feeding a pond**, **project tables (+ the chess table) ringed around it**, scattered **brush**, and ambient **bugs, mice, and fish**. Everything stays cheap (instanced, gated by GPU tier) and reads through the tilt-shift lens.

---

## 1. 2D layout (top-down)

World axes: **+x → right, +z → "north"/away, origin at garden centre**. ~16×16 unit play area. The OVERVIEW camera looks down the −z→+z axis from above.

```
            (north / +z, creek source)
   -8        -4         0         +4        +8   x→
 +7  ┌───────────────────────────────────────────┐
     │  ~~creek source~~                          │
 +5  │     ~~~~╲           [trees/brush cluster]  │
     │         ~~~~╲  (waterfall ledge, Δy≈0.6)   │
 +3  │   [P5 table]   ╲~~▼                [Chess  │
     │                 ╱██████╲           table]  │
 +1  │   [brush]     ██  POND  ██      [P4 table] │
  0  │              ██  (ellipse ██                │  ← pond centre ~(0,0.5), r≈3×2.4
     │               ╲██████████╱                 │
 -1  │   [P1 table]      ~~~~ (pond outflow→edge) │
     │                                  [brush]   │
 -3  │       [P2 table]          [P3 table]       │
     │   [rocks]        (mown grass clearing)     │
 -5  └───────────────────────────────────────────┘
            (south / −z, camera side)
```

**Placements (world x,z; y from terrain):**

| Element | Position (x, z) | Notes |
|---|---|---|
| Pond centre | (0, 0.5) | ellipse rx≈3, rz≈2.4, surface y≈ −0.15 (sunk) |
| Creek source | (−6, 7) | enters from back-left, winds toward the ledge |
| Waterfall ledge | (−1.5, 3.2) | ~0.6 unit drop into the pond's north edge |
| Pond outflow | (2.5, −1.5) | trickles off-frame (purely visual) |
| Project table P1 | (−6, −1) | ring around the pond, tops face inward |
| Project table P2 | (−3.5, −3.2) | |
| Project table P3 | (1.5, −3.2) | |
| Project table P4 | (6, 1) | |
| Project table P5 | (−6, 3.5) | |
| Chess table | (6, 3.5) | featured east spot, slightly larger plinth |
| Brush/rock clusters | pond rim, creek banks, between tables | scattered (see §2) |

This replaces the current straight row of tables; positions live in data (`gardenLayout.ts` + `projects.ts` `table.position`) so they stay editable.

---

## 2. Brush — how it's generated

**Recommendation: user-supplied models, scattered via GPU instancing — not a paid plugin.**

- **Source:** a handful of low-poly GLBs (2–3 grass tufts, 2–3 bushes/ferns, 2–3 rocks, maybe a tree). You provide these.
- **Scatter:** distribute many instances with **`THREE.InstancedMesh`** (one draw call per brush type for hundreds of instances). For *placement*, use drei's **`<Sampler>`** (wraps `MeshSurfaceSampler`) to sample random points on the ground/terrain mesh — optionally weighted by a density texture so brush avoids the pond, creek, paths, and table footprints. Each instance gets randomized yaw + scale (seeded RNG, so it's stable between reloads).
- **Ground grass (optional, later):** for a denser lawn, an **instanced grass-blade shader** (thousands of camera-facing blades with a wind vertex shader) reads beautifully in the miniature style. Heavier — add after the model-instanced pass, gated by GPU tier.
- **Why not a plugin:** procedural-foliage plugins are overkill here and fight the "you supply the models" constraint. Instancing + `<Sampler>` gives the density cheaply with your art.

Components: `Brush.tsx` (instanced clusters), exclusion zones from `gardenLayout`.

---

## 3. Water — how it's animated

Three distinct water bodies, each a different cheap technique:

- **Pond (still-ish):** a flat ellipse mesh with drei's **`<MeshReflectorMaterial>`** (blurred reflection + subtle normal-map distortion) for a glassy pond, or three's `Water` (jsm) for stronger ripples. Animate by scrolling a normal map over time in `useFrame`. Add a soft foam ring at the shoreline (alpha texture).
- **Creek (flowing):** a **ribbon mesh** built along the creek spline (a `CatmullRomCurve3`), with a shader/material that **scrolls a normal+foam map along the ribbon's length** (flow direction = the curve tangent). This sells directional flow without simulation. A simple custom `ShaderMaterial` (or `MeshStandardMaterial` + animated `normalMap.offset`) does it.
- **Waterfall:** a short vertical/curved sheet mesh at the ledge with a **downward-scrolling foam texture** (UV.y offset in `useFrame`) and alpha for translucency; plus a small **GPU particle spray** (instanced points) at the base for mist. The ~0.6 unit elevation drop between creek and pond gives it somewhere to fall.

Component: `Water.tsx` (pond + creek + waterfall sub-meshes), all driven by a shared clock in `useFrame`. Tilt-shift DOF blurs distant water, so fidelity can stay modest. Gate reflections/particles off on low GPU tiers.

---

## 4. Animals — bugs, mice, fish

All ambient, non-interactive, instanced where possible, frozen under `prefers-reduced-motion`.

- **Bugs (ground):** instanced tiny meshes doing a **random-walk / wander steering** on the ground plane in `useFrame` (turn slightly each frame, clamp to the garden, avoid pond). Dozens via one `InstancedMesh`.
- **Mice (ground):** a few GLBs that **scurry along looping spline paths** (`CatmullRomCurve3`), advancing a clock; pause-and-dart timing for character. If the model has a baked run animation, play it via drei **`useAnimations`**; otherwise a small vertical bob + scale-squash fakes scurrying.
- **Fish (pond):** GLBs following **looping curves just under the pond surface**, with a gentle sine yaw (tail-swish) and slight depth bob. Clip/fade them at the shoreline so they stay in the water.

Component: `Critters.tsx` (Bugs instanced + Mice + Fish path-followers). Counts/paths come from `gardenLayout`.

---

## 5. Integration

**New/changed files (Plan C, when built):**
- `src/scene/gardenLayout.ts` — single source of positions: pond ellipse, creek spline points, waterfall transform, table/chess anchors, brush exclusion zones, critter paths/counts.
- `src/scene/Terrain.tsx` — the ground: a sculpted plane (pond depression + creek channel) replacing the current big grass sphere; receives shadows; is the `<Sampler>` surface for brush.
- `src/scene/Water.tsx` — pond + creek + waterfall (§3).
- `src/scene/Brush.tsx` — instanced foliage/rocks via `<Sampler>` (§2).
- `src/scene/Critters.tsx` — bugs/mice/fish (§4).
- `src/scene/Scenery.tsx` — recomposed to mount Terrain + Water + Brush + Critters (keeps `<Sky>`).
- `src/data/projects.ts` — table positions updated to the ring layout (§1).
- `src/scene/cameraPoses.ts` — OVERVIEW reframed for the pond-centred garden; table focus poses already derive from positions.

**Cross-cutting:**
- **Performance:** instancing everywhere; `frameloop="demand"` won't work once water/critters animate continuously, so keep `frameloop="always"` but cap `dpr` and gate heavy bits (reflections, grass shader, particle spray) behind **GPU tier** (`detect-gpu`) and **reduced-motion**.
- **Models-first:** every component renders a primitive stand-in (boxes/cones/spheres, scrolling-UV planes for water) until your GLBs land, then swaps to `useGLTF` + `modelNormalize` with no structural change.
- **Order of work (suggested Plan C tasks):** (1) `gardenLayout` + Terrain with pond/creek depressions, (2) re-place tables/chess to the ring, (3) Water (pond → creek → waterfall), (4) Brush scatter, (5) Critters, (6) perf gating.

This stays a *design* until you provide models; then it becomes an executable Plan C via the writing-plans flow.

---

## 6. Portfolio navigation (built now, separate from the garden)

A persistent **top navigation bar** with dropdowns, independent of the 3D phase so it's reachable anywhere:
- **Projects ▾** — lists the projects; selecting one focuses its table (`focusProject`).
- **About** — opens an About-me modal (bio + photo placeholder).
- **Play Chess** — focuses the community chess station (`focusChess`).
- **Contact ▾** — email + GitHub/LinkedIn (and résumé) links.

Content (bio, links) is data-driven in `src/data/site.ts`. Implemented as accessible DOM overlays (`TopNav`, `AboutModal`); see the commit accompanying this doc.
