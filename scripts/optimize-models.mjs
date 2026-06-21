// Optimizes every public/models/*.src.glb into a sibling .glb (Draco geometry + KTX2 textures).
import { execSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const dir = path.resolve('public/models');
const sources = readdirSync(dir).filter(f => f.endsWith('.src.glb'));
if (sources.length === 0) { console.log('No *.src.glb found — skipping.'); process.exit(0); }
for (const src of sources) {
  const out = src.replace('.src.glb', '.glb');
  const cmd = `npx gltf-transform optimize "${path.join(dir, src)}" "${path.join(dir, out)}" --compress draco --texture-compress ktx2`;
  console.log(cmd);
  execSync(cmd, { stdio: 'inherit' });
}
