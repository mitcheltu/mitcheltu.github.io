# Forest assets

The forest uses locally hosted Poly Haven assets (CC0). No asset requests are made to Poly Haven by visitors.

- Tree Small 02: https://polyhaven.com/a/tree_small_02
- Fern 02: https://polyhaven.com/a/fern_02
- Shrub 01: https://polyhaven.com/a/shrub_01
- Leaves Forest Ground: https://polyhaven.com/a/leaves_forest_ground
- Brown Mud 02: https://polyhaven.com/a/brown_mud_02
- License: https://polyhaven.com/license

Tree geometry was reduced to 24,687 triangles nearby and 5,050 at distance. Shrub geometry was reduced to 4,541 triangles. Materials retain local base color, normal, and roughness maps. The fern source includes four variations.

`node scripts/optimize-forest.mjs` rebuilds the runtime GLBs from the compact intermediate glTF files. These intermediates, including their buffers and texture folders, are retained for reproducibility. The original high-resolution tree geometry is not shipped.

Runtime vegetation is instanced in 16-metre cells, frustum culled, and distance culled. Near/far trees use matching cell boundaries. Dense low vegetation is excluded from the chess glade, pond, spawn, and sprint lane. The soil clearing blends into the leaf floor between roughly 7 and 10 metres from the chess table; tree trunks stay at least 16 metres from its centre.
