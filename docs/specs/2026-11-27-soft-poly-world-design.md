# The world, redone as a soft low-poly island (draft)

Status: built in `src/scene` (shared shapes in `lowPoly.ts`), daytime only, with the island
framing. The forest models and textures are gone; the world downloads as code. The concept
scene is still in `prototypes/world/index.html`, with renders in `prototypes/world/concepts/`.

## Direction

The current forest is dark and photographic (PBR textures, night, lantern glow). The new world
is a bright, soft, flat-shaded diorama, like the reference island:

- **Solid colours, flat shading, no textures.** Each object reads as a few clean facets, and
  the palette is soft greens, sand, wood brown and stone grey.
- **The island:**
  - A thick disc with a ragged edge, grass on top and an earth band down the side.
  - Pale shallows and boulders round the shore, calm cyan water.
  - Small far-off islands with snow-capped peaks, and puffy faceted clouds.
- **Fluffy grass everywhere:** ~30k tufts, each seven short wide blades fanning out, darker at
  the base, in five tones. They thin out on the path and in the clearing.
- **Trees:**
  - Pines are three stacked cones; round trees are two or three faceted blobs on a short
  trunk.
  - They grow in groves rather than an even scatter, with a few loners near the clearing.
- **Places, kept from today's world:**
  - The chess table in a clearing at the centre: an octagonal wooden table with a cream and
    sage board, chunky low-poly pieces and two stump seats.
  - The lantern path of hexagon stepping stones from the shore to the clearing.
  - The pond with rocks round it and a wooden dock (for fishing).
- **Light:**
  - Daytime by default: sky gradient, hemisphere light and a warm sun with soft shadows,
    plus a little fog for depth.
  - A dusk variant is in the concepts: a purple-pink sky with the lanterns lit.

## Concept views

1. **island:** the whole island from above at an angle, like the reference image.
2. **path:** first person on the lantern path, looking toward the clearing. This is where the
   portal transition lands.
3. **chess:** the chess table close up.
4. **pond:** the pond and dock.
5. **dusk:** the path at sunset with lanterns.

## Moving it into the site

- **Swap the assets.** Replace the textured forest GLBs, ground textures and night
  atmosphere with procedural low-poly geometry like the prototype's.
  - Trees, grass and rocks are instanced, the same pattern `ForestInstances` already uses.
  - This also drops roughly 25 MB of forest models and textures from the download.
- **Keep the rest.** Gameplay (walking, fishing, the dash track, chess) and world layout
  stay. Spawn on the path facing the clearing, so the chess table is the first thing you
  walk to.
- **Change the shading.** Use flat-shaded standard materials with soft PCF shadows and ACES
  tone mapping. The pixelate post-effect would likely go: the soft look relies on smooth
  edges.
- **Grass on phones:** cut to about 8k tufts, with no shadows on grass.

## Open questions

1. Daytime only, or a day/dusk cycle?
2. Keep the island framing (water all round), or a forest that fades into fog at the edges?
