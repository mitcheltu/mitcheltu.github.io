# Vibrant Nature Redesign — Plan (draft for critique)

**Date:** 2026-11-25
**Status:** Planning. Four visual concepts are drafted on the design canvas; one gets picked (or merged) before any code changes.

## Goal

Replace the current dark, muted landing page (`/`) with a **vibrant, modern, nature-filled** portfolio whose
first screen impresses on sight through **natural animation**, and whose motion stays clean and professional:
nothing jittery, nothing that gets in the way of reading.

## What gets scrapped

| Thing | Why |
|---|---|
| `src/ui/landing/*` (keycap grid, `ScrollReveal`, `Hero`, `ExperienceList`, `Contact`, `ProjectMap`, `keycapDepth`) | Rebuilt from scratch around the chosen concept |
| Dead components: `VineRail`, `Canopy`, `Grain`, `GrowthFallback`, `PaperDefs`, `LeafPortal`, `ComputerDesk`, `ExploreLink` (or reused) | Unused today |
| The three stacked `.portfolio` theme blocks in `globals.css` (lines ~275, ~356, ~456) and every Segoe/Comic Sans font stack | Leftover layers fighting each other; Windows-only fonts |
| `src/ui/landing/landing.test.tsx` assertions tied to the old markup | Rewritten with the new components |

## What stays

- Content data: `src/data/site.ts`, `src/data/projects.ts`, `public/resume.pdf`.
- API routes (`/api/thoughts`, leaderboards, paths) and the `/world` route — untouched by this work.
- Test/lint/type tooling.

## Fixes folded in from the audit

1. **Curate projects by hand.** Use the `featured` flag and an explicit order instead of "six most recently updated repos". Featured: LiDAR RC Car, NIMBUS, Mathnasium Extension, AeroRL 3D, DepthPredict, House Advantage.
2. **Render what's already written:** experience `detail`, `about.bio`, `about.tagline`, `skills`.
3. **Real web fonts** through `next/font/google`, so Mac/iOS see the same type as Windows.
4. **Open Graph / Twitter tags** plus a share image rendered from the new hero.
5. **Thoughts board:** keep it only if restyled to the new theme *and* run through `nameFilter`-style message filtering; otherwise drop it from `/`.
6. **`/world` link:** decide whether the new landing links to it (a small "Walk the forest →" link fits any of the concepts).

## Page structure (all concepts)

1. **Nav**: name mark, Work · About · Résumé · Contact.
2. **Hero**: the signature animated scene, name, one-line statement, two CTAs (See work / Résumé).
3. **Selected work**: 4–6 curated projects with tags and links; one project can be expanded in place.
4. **About + experience**: bio, education card, the three roles *with* their detail text.
5. **Skills**: compact grouped chips.
6. **Contact**: email CTA plus GitHub, LinkedIn and résumé links.

## Motion system

**Principles**
- **One signature entrance**, finished within ~2.5 s: the scene *grows* in (stems draw, leaves unfurl, ridges rise).
  Then it settles into **slow idle ambience** (6–14 s loops, ≤4° sway, ≤12 px drift). Motion is loud once, then quiet.
- **Grow, don't fade.** Scroll reveals use transform from a natural origin (stem base, ground line), not generic fade-ups.
- **Natural easing**: `cubic-bezier(.2,.8,.2,1)` for entrances; sine-like `ease-in-out` for idle loops. Durations are offset
  (prime-ish values) so loops never visibly sync up.
- **Only `transform` and `opacity` animate** (plus SVG `stroke-dashoffset`), so everything stays on the compositor at 60 fps.
- **Respect the reader**: `prefers-reduced-motion` gives a still, fully composed scene; ambient loops pause when the hero is off screen.

**Tech**
- Inline SVG illustration (layered, so each layer animates independently) + CSS keyframes.
- CSS scroll-driven animations (`animation-timeline: view()`) for section reveals, with the existing
  IntersectionObserver fallback pattern for older browsers.
- A small `<canvas>` (or CSS-only) particle layer for pollen, fireflies or plankton: ≤60 particles, paused off screen.
- Pointer parallax on the hero layers (a few px) — optional, desktop only.
- No new heavy libraries; three.js stays off `/`.

**Budgets**: LCP < 2.0 s on mid-range mobile, hero JS < 30 KB gzipped, no layout shift from the entrance animation.

## Verifying the animations

After building, check the hero in the browser pane at several timestamps (0 s, 0.5 s, 1.2 s, 2.5 s, 8 s) on desktop and
phone widths, with reduced motion on, and in a performance trace for dropped frames.
The bar: it reads as polished and calm, with no popping, pop-in seams or synchronised wobbling.

## Concepts on the canvas

| | Concept | Palette | Signature motion |
|---|---|---|---|
| A | **Canopy**: rainforest light | Deep jungle green, emerald, lime, sun yellow | Leaf clusters grow in from the corners and sway; light shafts breathe; fireflies drift |
| B | **Meadow**: bright and airy | Sky blue, poppy orange, cornflower, grass green | Stems draw up, flowers bloom open, grass waves, pollen floats |
| C | **Tide**: bioluminescent coast | Night ocean, glow cyan, coral, kelp | Wave layers roll at different speeds, kelp sways, plankton twinkles |
| D | **Golden Ridge**: sunrise mountains | Deep violet, magenta, tangerine, gold | The sun rises, ridges lift in parallax, birds cross the sky |

## Next steps

1. You critique the concepts → pick one or merge the parts you like.
2. Turn this plan into a full spec for the chosen direction, then an implementation plan.
3. Build, then verify the motion as described above.
