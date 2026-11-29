# Portal transition: break the name, gas leaks out, vines (draft v2)

Status: built. The site version is `src/portal/` (`portal.ts` on the home page, `VineReveal.tsx`
on the world page), laid over the hero as a 2D canvas rather than inside the hex shader. It adds
sparks: each break flashes white and throws a spray of white-hot streaks that cool to orange and
bounce off the bottom of the screen, and the broken edges crackle again now and then. The
standalone prototype is `prototypes/portal/index.html`, with key frames in
`prototypes/portal/frames/`.

v2 replaces the v1 "stomp opens a neat vortex anywhere" with a wall you break piece by piece.

## The idea

- **Your name is the wall.** Only its hexagons and a border about one cell wide can come
  loose; the background cloud never breaks.
- **Each click breaks a few tiles.** It knocks out 4–7 tiles within ~40 px of the cursor. They
  pop out toward the viewer like shards of a broken screen, growing and tumbling as they fall.
  The tiles around the hole crack and rattle.
- **The portal is behind the wall.** It shows only through the holes: a glowing green depth
  churning with gas, leaves and loose hexagons. It is never a tidy circle; it is whatever
  shape you broke.
- **Gas leaks out of the holes like a gas leak.** It hisses constantly, sputters when the
  pressure spikes, and every 0.5–2 s a **whoosh** jets from one random hole in a random
  direction. The gas then swirls on a drifting curl-noise wind and a few wandering eddies that
  flip direction, so no two leaks look alike. More holes means more gas.
- **Going through.** Once about 22 tiles are out, clicking a hole shatters the rest of the
  name outward from the click with one big whoosh. Vines pour out of the opening, leaves carpet
  the screen, and it all ungrows from the centre to reveal the new world (see
  `2026-11-27-soft-poly-world-design.md`).

## Beats

| # | Beat | Trigger | Feel |
|---|------|---------|------|
| 0 | Idle | — | Home as today; the cursor becomes a pointer over the name only. |
| 1 | Break | Click on the name | Small shake (7 px, decays in ~0.3 s); 4–7 tiles pop out and tumble toward you; 2–3 short cracks run from the hole into the neighbours, which darken and rattle. |
| 2 | Leak | While any hole is open | Hiss and sputter; random whooshes; gas curls across the field and the cursor can stir it. |
| 3 | Clicks elsewhere | Click off the name | A small thud, nothing breaks (the hint says "only the name breaks"). |
| 4 | Through | Click a hole once ≥ 22 tiles are out | The rest of the name shatters outward from the click (staggered by distance), a big whoosh, then vines (~1.7 s). |
| 5 | Swap and ungrow | Screen covered | The world mounts under the cover, then the vines ungrow from the opening (~1.5 s). |
| — | Mend | Esc before going through | The wall heals (in the site: tiles fade back in, as the name already does when stirred). |

## Building it into the site

- **Breakable set:** the name mask dilated by about one cell, computed once next to the
  existing ink texture.
- **Broken and cracked tiles:** a small per-cell state texture (broken time, cracked time)
  read by the hex shader. Broken cells become transparent and cracked cells darken and jitter.
- **Behind the wall:** a second render target drawn only inside the broken cells' bounding
  box, masked by the state texture. Its gas is a few dozen soft sprites on curl noise; the
  site's fluid solver could drive it instead.
- **Leaking gas:** dye injected into the existing fluid solver at the holes, with random
  impulses for the whooshes. That makes the cursor stir the leaked gas for free. Thin streak
  sprites on top sell the speed of a whoosh.
- **Shards:** at most a few hundred textured quads at a time, drawn in the same canvas after
  the field.
- **Vines:** a 2D canvas overlay above everything, as in v1. Grown pieces are painted once into
  a cached layer, and the ungrow clips that layer back from the opening.

## Edge cases

- **Reduced motion:** clicks break tiles without the flight, there is no gas motion, and going
  through cross-fades.
- **Phones:** a tap breaks tiles; the threshold drops to ~14 tiles because the name is smaller.
- **Keyboard and screen readers:** a visible "Enter the forest" control does the same thing.
- **Coming back from the world:** the name is whole again.

## Performance

The prototype is plain Canvas 2D.
- **Field:** drawn as two tiny brightness images under a pre-cut hexagon mask, three blits a
  frame.
- **Gas:** capped at 900 sprites.
- **Vines:** finished growth is cached, so each frame only redraws what is still moving.

The real version would put the field, holes and leak in the existing WebGL shader.

## Open questions

1. Is ~22 tiles (about four or five clicks) the right effort before the hole opens?
2. Optional sound (a crack per click, a hiss while leaking, a whoosh), off by default?
