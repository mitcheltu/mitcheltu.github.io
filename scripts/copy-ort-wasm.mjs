// Copy onnxruntime-web's WASM binaries into public/ort/.
//
// ORT fetches these at runtime. Left to itself it resolves them relative to the
// bundle, which breaks under Next's hashed chunk paths, and the documented
// escape hatch is a CDN — an external dependency for something that has to work
// offline and must not be a third party's uptime problem.
//
// So they are served from our own origin, and `env.wasm.wasmPaths` in
// src/engine/worker.ts points here. Run by `prebuild` and `predev`.

import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
// Resolve through the package's own entry rather than assuming node_modules
// sits at the repo root — it may be hoisted. The package's `exports` map
// blocks deep subpath resolution, so go via the main entry, which already lives
// in dist/.
const distDir = path.dirname(require.resolve('onnxruntime-web'));
const outDir = path.join(process.cwd(), 'public', 'ort');

// The threaded SIMD build plus its loader. The jsep/jspi/asyncify variants are
// for WebGPU and stack-switching, neither of which this engine uses.
const WANTED = /^ort-wasm-simd-threaded\.(wasm|mjs)$/;

await mkdir(outDir, { recursive: true });

const files = (await readdir(distDir)).filter((f) => WANTED.test(f));
if (files.length === 0) {
  console.error(`[ort] no runtime files matched in ${distDir}`);
  process.exit(1);
}

for (const file of files) {
  await copyFile(path.join(distDir, file), path.join(outDir, file));
}

console.log(`[ort] copied ${files.length} runtime file(s) to public/ort/`);
