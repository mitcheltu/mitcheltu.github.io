import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
for (const [name, ratio, error, suffix] of [['tree_small_02', 1, .02, 'near'], ['tree_small_02', .2, .15, 'far'], ['shrub_01', .25, .1, 'detail']]) {
  const base = `public/models/forest/${name}/`;
  const doc = await io.read(`${base}${name}-optimized.gltf`);
  await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error }), dedup(), prune());
  await io.write(`${base}${name}-${suffix}.glb`, doc);
  console.log(name, suffix, doc.getRoot().listMeshes().reduce((total, mesh) => total + mesh.listPrimitives().reduce((n,p) => n + p.getIndices().getCount()/3,0),0), 'triangles');
}
