# Foundation & 3D Scene — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the Next.js + React Three Fiber project and render an interactive, slowly-orbiting high-resolution 3D chessboard at the starting position, driven by a typed experience-state store and a pure square↔world coordinate model.

**Architecture:** A single persistent R3F `<Canvas>` renders a `Board` plus `Pieces` positioned from a board-state model via a pure coordinate helper. A Zustand store holds the experience state machine (`IDLE → … → ARCHIVE`); for this plan only `IDLE` + opening selection are wired. Pure logic (coords, store, openings data) is TDD-tested with Vitest; R3F components get render smoke tests with `@react-three/test-renderer`.

**Tech Stack:** Next.js (App Router) + TypeScript, `@react-three/fiber`, `@react-three/drei`, `camera-controls`, Zustand, Zod, Tailwind CSS, Vitest + `@react-three/test-renderer` + Testing Library, `@gltf-transform/cli` for the offline asset pipeline.

> **Path note:** plans/specs live under `docs/plans` and `docs/specs` (this project's convention), not the skill default `docs/superpowers/`.

> **Environment note:** Windows + PowerShell. Commands below use npm. Run them from the repo root `C:\Users\mitch\Personal Website`.

---

## File Structure

| File | Responsibility |
|---|---|
| `package.json`, `next.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `vitest.setup.ts` | Project + test config |
| `tailwind.config.ts`, `postcss.config.mjs`, `src/app/globals.css` | Styling |
| `src/lib/coords.ts` (+ `.test.ts`) | Pure square↔world mapping. No React/three imports. |
| `src/lib/startPosition.ts` (+ `.test.ts`) | Standard starting board state as `PieceState[]` |
| `src/data/openings.ts` (+ `.test.ts`) | `Opening` type, Zod schema, 5 placeholder entries, `getOpening` |
| `src/state/experienceStore.ts` (+ `.test.ts`) | Zustand experience state machine |
| `src/scene/Board.tsx` | Static board mesh + square grid |
| `src/scene/Pieces.tsx` | Renders `PieceState[]` (instanced pawns) from models |
| `src/scene/CinematicCamera.tsx` | `camera-controls` rig; idle auto-orbit |
| `src/scene/Scene.tsx` | Assembles Canvas children + lighting + env |
| `src/scene/Stage.tsx` | Client `<Canvas>` wrapper with Suspense + loaders |
| `src/lib/loaders.ts` | Registers Draco + KTX2 loaders for `useGLTF` |
| `src/ui/OpeningSelector.tsx` | DOM overlay list bound to the store |
| `src/app/layout.tsx`, `src/app/page.tsx` | Route shell mounting Stage + overlay |
| `scripts/optimize-models.mjs` | gltf-transform pipeline (Draco + KTX2) |
| `public/models/README.md` | Where to drop source GLBs |

Boundaries: `lib/coords` and `data/openings` are pure and framework-free; `scene/*` consumes them + the store; `ui/*` consumes only the store. Each is independently testable.

---

### Task 1: Scaffold Next.js + TypeScript project

**Files:**
- Create: `package.json`, `next.config.mjs`, `tsconfig.json`, `.gitignore`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`

- [ ] **Step 1: Create the app non-interactively**

Run:
```bash
npx create-next-app@latest . --ts --app --tailwind --eslint --src-dir --import-alias "@/*" --no-turbopack --use-npm --yes
```
Expected: project files generated in the current directory (the existing `docs/` folder is preserved). If it refuses due to a non-empty dir, scaffold in a temp dir and copy files in, keeping `docs/`.

- [ ] **Step 2: Verify it builds and lints**

Run: `npm run build`
Expected: build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js + TS + Tailwind app"
```

---

### Task 2: Add 3D + state + test dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install runtime deps**

Run:
```bash
npm install three @react-three/fiber @react-three/drei camera-controls zustand zod chess.js
```

- [ ] **Step 2: Install dev/test deps**

Run:
```bash
npm install -D @types/three vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/jest-dom @react-three/test-renderer @gltf-transform/cli
```

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add r3f, state, and test dependencies"
```

---

### Task 3: Configure Vitest

**Files:**
- Create: `vitest.config.ts`, `vitest.setup.ts`
- Modify: `package.json` (scripts)

- [ ] **Step 1: Write `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
  },
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
});
```

- [ ] **Step 2: Install the React plugin used above**

Run: `npm install -D @vitejs/plugin-react`

- [ ] **Step 3: Write `vitest.setup.ts`**

```ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 4: Add scripts to `package.json`**

```json
"scripts": {
  "dev": "next dev",
  "build": "next build",
  "start": "next start",
  "lint": "next lint",
  "test": "vitest run",
  "test:watch": "vitest"
}
```

- [ ] **Step 5: Add a trivial passing test to prove the runner works**

Create `src/lib/smoke.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
describe('vitest', () => {
  it('runs', () => { expect(1 + 1).toBe(2); });
});
```

- [ ] **Step 6: Run it**

Run: `npm test`
Expected: 1 passing test.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "test: configure vitest with jsdom and react plugin"
```

---

### Task 4: Pure coordinate helper (TDD)

**Files:**
- Create: `src/lib/coords.ts`
- Test: `src/lib/coords.test.ts`

Convention: square size = 1 world unit. File `a`→`h` maps to x; rank `1`→`8` maps to z. Board centered at origin, so x,z ∈ [-3.5, +3.5]. White's first rank (rank 1) is at the negative-z edge.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { squareToWorld, worldToSquare, fileOf, rankOf, isSquare } from './coords';

describe('coords', () => {
  it('maps corners symmetrically about origin', () => {
    expect(squareToWorld('a1')).toEqual({ x: -3.5, y: 0, z: -3.5 });
    expect(squareToWorld('h8')).toEqual({ x: 3.5, y: 0, z: 3.5 });
  });
  it('round-trips square -> world -> square', () => {
    for (const sq of ['a1', 'd4', 'e2', 'h8', 'c7']) {
      const w = squareToWorld(sq as any);
      expect(worldToSquare(w.x, w.z)).toBe(sq);
    }
  });
  it('parses file and rank', () => {
    expect(fileOf('c5')).toBe(2);
    expect(rankOf('c5')).toBe(4);
  });
  it('validates square strings', () => {
    expect(isSquare('a1')).toBe(true);
    expect(isSquare('i9')).toBe(false);
    expect(isSquare('a')).toBe(false);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/lib/coords.test.ts`
Expected: FAIL — module `./coords` not found.

- [ ] **Step 3: Implement `src/lib/coords.ts`**

```ts
export type Square = string; // 'a1'..'h8'
export interface Vec3 { x: number; y: number; z: number; }

const FILES = 'abcdefgh';
const HALF = 3.5;

export function isSquare(s: string): s is Square {
  return s.length === 2 && FILES.includes(s[0]) && s[1] >= '1' && s[1] <= '8';
}

export function fileOf(sq: Square): number { return FILES.indexOf(sq[0]); }
export function rankOf(sq: Square): number { return Number(sq[1]) - 1; }

export function squareToWorld(sq: Square): Vec3 {
  if (!isSquare(sq)) throw new Error(`invalid square: ${sq}`);
  return { x: fileOf(sq) - HALF, y: 0, z: rankOf(sq) - HALF };
}

export function worldToSquare(x: number, z: number): Square {
  const f = Math.round(x + HALF);
  const r = Math.round(z + HALF);
  const sq = `${FILES[f]}${r + 1}`;
  if (!isSquare(sq)) throw new Error(`world out of board: ${x},${z}`);
  return sq;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/lib/coords.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/coords.ts src/lib/coords.test.ts
git commit -m "feat: add pure square<->world coordinate helper"
```

---

### Task 5: Starting position model (TDD)

**Files:**
- Create: `src/lib/startPosition.ts`
- Test: `src/lib/startPosition.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { startPosition } from './startPosition';

describe('startPosition', () => {
  it('has 32 pieces with unique ids', () => {
    expect(startPosition).toHaveLength(32);
    const ids = new Set(startPosition.map(p => p.id));
    expect(ids.size).toBe(32);
  });
  it('has 8 white pawns on rank 2', () => {
    const wp = startPosition.filter(p => p.type === 'pawn' && p.color === 'white');
    expect(wp).toHaveLength(8);
    expect(wp.every(p => p.square[1] === '2')).toBe(true);
  });
  it('places the white king on e1', () => {
    const k = startPosition.find(p => p.type === 'king' && p.color === 'white');
    expect(k?.square).toBe('e1');
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/lib/startPosition.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/lib/startPosition.ts`**

```ts
import type { Square } from './coords';

export type PieceType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';
export type PieceColor = 'white' | 'black';
export interface PieceState { id: string; type: PieceType; color: PieceColor; square: Square; }

const BACK_RANK: PieceType[] =
  ['rook','knight','bishop','queen','king','bishop','knight','rook'];
const FILES = 'abcdefgh';

function buildSide(color: PieceColor, backRank: string, pawnRank: string): PieceState[] {
  const pieces: PieceState[] = [];
  for (let f = 0; f < 8; f++) {
    pieces.push({ id: `${color}-${BACK_RANK[f]}-${f}`, type: BACK_RANK[f], color, square: `${FILES[f]}${backRank}` });
    pieces.push({ id: `${color}-pawn-${f}`, type: 'pawn', color, square: `${FILES[f]}${pawnRank}` });
  }
  return pieces;
}

export const startPosition: PieceState[] = [
  ...buildSide('white', '1', '2'),
  ...buildSide('black', '8', '7'),
];
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/lib/startPosition.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/startPosition.ts src/lib/startPosition.test.ts
git commit -m "feat: add standard starting position model"
```

---

### Task 6: Openings data + schema (TDD)

**Files:**
- Create: `src/data/openings.ts`
- Test: `src/data/openings.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from 'vitest';
import { openings, getOpening, OpeningSchema } from './openings';

describe('openings', () => {
  it('ships exactly 5 placeholder openings', () => {
    expect(openings).toHaveLength(5);
  });
  it('every opening passes the schema', () => {
    for (const o of openings) expect(() => OpeningSchema.parse(o)).not.toThrow();
  });
  it('has unique ids', () => {
    expect(new Set(openings.map(o => o.id)).size).toBe(5);
  });
  it('getOpening returns by id and throws on unknown', () => {
    expect(getOpening(openings[0].id).id).toBe(openings[0].id);
    expect(() => getOpening('nope')).toThrow();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/data/openings.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/data/openings.ts`**

```ts
import { z } from 'zod';

export const CameraKeyframeSchema = z.object({
  targetSquare: z.string(),
  azimuthDeg: z.number(),
  polarDeg: z.number(),
  distance: z.number().positive(),
  roll: z.number().optional(),
});

export const ProjectSchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional(),
  description: z.string(),
  tags: z.array(z.string()),
  links: z.array(z.object({ label: z.string(), url: z.string().url() })),
  media: z.array(z.object({ type: z.enum(['image', 'video']), src: z.string() })).optional(),
});

export const OpeningSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  eco: z.string().optional(),
  sanMoves: z.array(z.string()).min(1),
  heroPieceId: z.string().min(1),
  camera: CameraKeyframeSchema,
  project: ProjectSchema,
});

export type Opening = z.infer<typeof OpeningSchema>;

// Placeholder entries — replace name/moves/heroPieceId/project with real content later.
export const openings: Opening[] = [
  {
    id: 'opening-1', name: 'Opening One', eco: 'C60',
    sanMoves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    heroPieceId: 'white-bishop-5',
    camera: { targetSquare: 'b5', azimuthDeg: 40, polarDeg: 65, distance: 4 },
    project: { title: 'Project One', description: 'TODO: describe project one.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'opening-2', name: 'Opening Two', eco: 'C50',
    sanMoves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    heroPieceId: 'white-bishop-5',
    camera: { targetSquare: 'c4', azimuthDeg: -35, polarDeg: 60, distance: 4 },
    project: { title: 'Project Two', description: 'TODO: describe project two.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'opening-3', name: 'Opening Three', eco: 'D06',
    sanMoves: ['d4', 'd5', 'c4'],
    heroPieceId: 'white-pawn-2',
    camera: { targetSquare: 'c4', azimuthDeg: 25, polarDeg: 70, distance: 4 },
    project: { title: 'Project Three', description: 'TODO: describe project three.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'opening-4', name: 'Opening Four', eco: 'A15',
    sanMoves: ['c4', 'Nf6'],
    heroPieceId: 'white-pawn-2',
    camera: { targetSquare: 'c4', azimuthDeg: 50, polarDeg: 62, distance: 4.2 },
    project: { title: 'Project Four', description: 'TODO: describe project four.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
  {
    id: 'opening-5', name: 'Opening Five', eco: 'D02',
    sanMoves: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
    heroPieceId: 'white-bishop-2',
    camera: { targetSquare: 'f4', azimuthDeg: -45, polarDeg: 58, distance: 4.2 },
    project: { title: 'Project Five', description: 'TODO: describe project five.', tags: ['placeholder'], links: [{ label: 'Repo', url: 'https://example.com' }] },
  },
];

export function getOpening(id: string): Opening {
  const o = openings.find(o => o.id === id);
  if (!o) throw new Error(`unknown opening: ${id}`);
  return o;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/data/openings.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/data/openings.ts src/data/openings.test.ts
git commit -m "feat: add openings data model with zod schema and 5 placeholders"
```

---

### Task 7: Experience state store (TDD)

**Files:**
- Create: `src/state/experienceStore.ts`
- Test: `src/state/experienceStore.test.ts`

State machine (this plan exercises IDLE↔selection; later plans use the rest):
`IDLE → OPENING_SELECTED → PLAYING_OPENING → PROJECT_REVEALED → COMMUNITY_GAME → ARCHIVE`, with `back()`/`reset()`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useExperience } from './experienceStore';

const s = () => useExperience.getState();

describe('experienceStore', () => {
  beforeEach(() => s().reset());

  it('starts IDLE with no selection', () => {
    expect(s().phase).toBe('IDLE');
    expect(s().selectedOpeningId).toBeNull();
  });
  it('selectOpening moves to OPENING_SELECTED and records id', () => {
    s().selectOpening('opening-1');
    expect(s().phase).toBe('OPENING_SELECTED');
    expect(s().selectedOpeningId).toBe('opening-1');
  });
  it('startCinematic then finishCinematic reaches PROJECT_REVEALED', () => {
    s().selectOpening('opening-1');
    s().startCinematic();
    expect(s().phase).toBe('PLAYING_OPENING');
    s().finishCinematic();
    expect(s().phase).toBe('PROJECT_REVEALED');
  });
  it('back from PROJECT_REVEALED returns to IDLE and clears selection', () => {
    s().selectOpening('opening-1'); s().startCinematic(); s().finishCinematic();
    s().back();
    expect(s().phase).toBe('IDLE');
    expect(s().selectedOpeningId).toBeNull();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/state/experienceStore.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/state/experienceStore.ts`**

```ts
import { create } from 'zustand';

export type Phase =
  | 'IDLE' | 'OPENING_SELECTED' | 'PLAYING_OPENING'
  | 'PROJECT_REVEALED' | 'COMMUNITY_GAME' | 'ARCHIVE';

interface ExperienceState {
  phase: Phase;
  selectedOpeningId: string | null;
  selectOpening: (id: string) => void;
  startCinematic: () => void;
  finishCinematic: () => void;
  enterCommunity: () => void;
  enterArchive: () => void;
  back: () => void;
  reset: () => void;
}

export const useExperience = create<ExperienceState>((set) => ({
  phase: 'IDLE',
  selectedOpeningId: null,
  selectOpening: (id) => set({ phase: 'OPENING_SELECTED', selectedOpeningId: id }),
  startCinematic: () => set({ phase: 'PLAYING_OPENING' }),
  finishCinematic: () => set({ phase: 'PROJECT_REVEALED' }),
  enterCommunity: () => set({ phase: 'COMMUNITY_GAME' }),
  enterArchive: () => set({ phase: 'ARCHIVE' }),
  back: () => set({ phase: 'IDLE', selectedOpeningId: null }),
  reset: () => set({ phase: 'IDLE', selectedOpeningId: null }),
}));
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/state/experienceStore.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/state/experienceStore.ts src/state/experienceStore.test.ts
git commit -m "feat: add experience state machine store"
```

---

### Task 8: Asset pipeline script + model placeholders

**Files:**
- Create: `scripts/optimize-models.mjs`, `public/models/README.md`
- Modify: `package.json` (script)

- [ ] **Step 1: Write `public/models/README.md`**

```md
# Source 3D models

Drop the raw chess set GLBs here as `*.src.glb`:
- `board.src.glb`
- `pawn.src.glb`, `knight.src.glb`, `bishop.src.glb`, `rook.src.glb`, `queen.src.glb`, `king.src.glb`

Then run `npm run models` to emit optimized `*.glb` (Draco + KTX2) alongside them.
Source set: a CC-BY / CC0 chess set (e.g. from Sketchfab/Quaternius). Confirm license before committing assets.
Until real models exist, `Pieces.tsx` falls back to primitive geometry (see that file).
```

- [ ] **Step 2: Write `scripts/optimize-models.mjs`**

```js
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
```

- [ ] **Step 3: Add the script to `package.json`**

```json
"models": "node scripts/optimize-models.mjs"
```

- [ ] **Step 4: Verify it no-ops cleanly with no sources**

Run: `npm run models`
Expected: prints "No *.src.glb found — skipping." and exits 0.

- [ ] **Step 5: Commit**

```bash
git add scripts/optimize-models.mjs public/models/README.md package.json
git commit -m "build: add gltf-transform model optimization pipeline"
```

---

### Task 9: Loaders helper + Board component

**Files:**
- Create: `src/lib/loaders.ts`, `src/scene/Board.tsx`
- Test: `src/scene/Board.test.tsx`

- [ ] **Step 1: Write `src/lib/loaders.ts`**

```ts
import { useGLTF } from '@react-three/drei';

// Registers Draco + KTX2 decoders once for all useGLTF calls.
useGLTF.setDecoderPath?.('https://www.gstatic.com/draco/v1/decoders/');

export const MODEL = {
  board: '/models/board.glb',
  pawn: '/models/pawn.glb',
  knight: '/models/knight.glb',
  bishop: '/models/bishop.glb',
  rook: '/models/rook.glb',
  queen: '/models/queen.glb',
  king: '/models/king.glb',
} as const;
```

- [ ] **Step 2: Write the failing render test**

```tsx
import { describe, it, expect } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { Board } from './Board';

describe('Board', () => {
  it('renders 64 square tiles', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Board />);
    const meshes = renderer.scene.findAllByType('Mesh');
    // 64 tiles (board frame mesh is added in a later visual pass)
    expect(meshes.length).toBeGreaterThanOrEqual(64);
  });
});
```

- [ ] **Step 3: Run to verify it fails**

Run: `npm test -- src/scene/Board.test.tsx`
Expected: FAIL — `./Board` not found.

- [ ] **Step 4: Implement `src/scene/Board.tsx`**

```tsx
'use client';
import { squareToWorld } from '@/lib/coords';

const FILES = 'abcdefgh';

export function Board() {
  const tiles = [];
  for (let f = 0; f < 8; f++) {
    for (let r = 0; r < 8; r++) {
      const sq = `${FILES[f]}${r + 1}`;
      const { x, z } = squareToWorld(sq);
      const dark = (f + r) % 2 === 0;
      tiles.push(
        <mesh key={sq} position={[x, -0.05, z]} receiveShadow>
          <boxGeometry args={[1, 0.1, 1]} />
          <meshStandardMaterial color={dark ? '#5b4636' : '#d9c3a3'} />
        </mesh>,
      );
    }
  }
  return <group>{tiles}</group>;
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `npm test -- src/scene/Board.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/loaders.ts src/scene/Board.tsx src/scene/Board.test.tsx
git commit -m "feat: render 8x8 board tiles from coordinate helper"
```

---

### Task 10: Pieces component with primitive fallback (TDD)

**Files:**
- Create: `src/scene/Pieces.tsx`
- Test: `src/scene/Pieces.test.tsx`

For this plan pieces render as colored primitives keyed by type (real GLB swap is a later visual task once assets exist). This keeps the foundation runnable with zero art.

- [ ] **Step 1: Write the failing render test**

```tsx
import { describe, it, expect } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { Pieces } from './Pieces';
import { startPosition } from '@/lib/startPosition';

describe('Pieces', () => {
  it('renders one group per piece in the start position', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Pieces pieces={startPosition} />);
    const groups = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as any)['data-piece'] !== undefined,
    );
    expect(groups).toHaveLength(32);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/scene/Pieces.test.tsx`
Expected: FAIL — `./Pieces` not found.

- [ ] **Step 3: Implement `src/scene/Pieces.tsx`**

```tsx
'use client';
import { squareToWorld } from '@/lib/coords';
import type { PieceState, PieceType } from '@/lib/startPosition';

const HEIGHT: Record<PieceType, number> = {
  pawn: 0.5, knight: 0.7, bishop: 0.8, rook: 0.65, queen: 1.0, king: 1.1,
};

function PieceMesh({ piece }: { piece: PieceState }) {
  const { x, z } = squareToWorld(piece.square);
  const h = HEIGHT[piece.type];
  const color = piece.color === 'white' ? '#efe6d4' : '#2b2b2b';
  return (
    <group position={[x, 0, z]} data-piece={piece.id}>
      <mesh position={[0, h / 2, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.34, h, 24]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.05} />
      </mesh>
    </group>
  );
}

export function Pieces({ pieces }: { pieces: PieceState[] }) {
  return <group>{pieces.map((p) => <PieceMesh key={p.id} piece={p} />)}</group>;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/scene/Pieces.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/scene/Pieces.tsx src/scene/Pieces.test.tsx
git commit -m "feat: render pieces from board state (primitive fallback)"
```

---

### Task 11: Cinematic camera (idle auto-orbit)

**Files:**
- Create: `src/scene/CinematicCamera.tsx`

No unit test (it's an imperative `useFrame` rig); covered by the Scene smoke test in Task 12.

- [ ] **Step 1: Implement `src/scene/CinematicCamera.tsx`**

```tsx
'use client';
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CameraControls } from '@react-three/drei';
import { useExperience } from '@/state/experienceStore';

export function CinematicCamera() {
  const controls = useRef<CameraControls>(null);
  const phase = useExperience((s) => s.phase);
  const { invalidate } = useThree();

  useFrame((_, dt) => {
    if (phase === 'IDLE' && controls.current) {
      controls.current.rotate(0.15 * dt, 0, false); // slow azimuth orbit
      invalidate();
    }
  });

  return (
    <CameraControls
      ref={controls}
      makeDefault
      minPolarAngle={0.3}
      maxPolarAngle={Math.PI / 2.2}
      minDistance={4}
      maxDistance={14}
    />
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/scene/CinematicCamera.tsx
git commit -m "feat: add camera-controls rig with idle auto-orbit"
```

---

### Task 12: Scene + Stage assembly (smoke test)

**Files:**
- Create: `src/scene/Scene.tsx`, `src/scene/Stage.tsx`
- Test: `src/scene/Scene.test.tsx`

- [ ] **Step 1: Write the failing smoke test**

```tsx
import { describe, it, expect } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import { Scene } from './Scene';

describe('Scene', () => {
  it('mounts with board tiles and 32 pieces', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Scene />);
    const pieceGroups = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as any)['data-piece'] !== undefined,
    );
    expect(pieceGroups).toHaveLength(32);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/scene/Scene.test.tsx`
Expected: FAIL — `./Scene` not found.

- [ ] **Step 3: Implement `src/scene/Scene.tsx`**

```tsx
'use client';
import { Board } from './Board';
import { Pieces } from './Pieces';
import { CinematicCamera } from './CinematicCamera';
import { startPosition } from '@/lib/startPosition';

export function Scene() {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 5]} intensity={1.1} castShadow />
      <Board />
      <Pieces pieces={startPosition} />
      <CinematicCamera />
    </>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/scene/Scene.test.tsx`
Expected: PASS.

- [ ] **Step 5: Implement `src/scene/Stage.tsx`** (the DOM-side Canvas wrapper; not unit-tested because it needs WebGL)

```tsx
'use client';
import { Canvas } from '@react-three/fiber';
import { Suspense } from 'react';
import { Scene } from './Scene';

export function Stage() {
  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [0, 7, 9], fov: 45 }}
      style={{ position: 'fixed', inset: 0 }}
    >
      <Suspense fallback={null}>
        <Scene />
      </Suspense>
    </Canvas>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add src/scene/Scene.tsx src/scene/Stage.tsx src/scene/Scene.test.tsx
git commit -m "feat: assemble scene and canvas stage"
```

---

### Task 13: Opening selector overlay (TDD)

**Files:**
- Create: `src/ui/OpeningSelector.tsx`
- Test: `src/ui/OpeningSelector.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { OpeningSelector } from './OpeningSelector';
import { useExperience } from '@/state/experienceStore';
import { openings } from '@/data/openings';

describe('OpeningSelector', () => {
  beforeEach(() => useExperience.getState().reset());

  it('lists all openings in IDLE', () => {
    render(<OpeningSelector />);
    for (const o of openings) expect(screen.getByText(o.name)).toBeInTheDocument();
  });
  it('selecting an opening updates the store', () => {
    render(<OpeningSelector />);
    fireEvent.click(screen.getByText(openings[0].name));
    expect(useExperience.getState().selectedOpeningId).toBe(openings[0].id);
    expect(useExperience.getState().phase).toBe('OPENING_SELECTED');
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/ui/OpeningSelector.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/ui/OpeningSelector.tsx`**

```tsx
'use client';
import { openings } from '@/data/openings';
import { useExperience } from '@/state/experienceStore';

export function OpeningSelector() {
  const phase = useExperience((s) => s.phase);
  const selectOpening = useExperience((s) => s.selectOpening);
  if (phase !== 'IDLE') return null;
  return (
    <nav className="fixed left-6 top-1/2 z-10 -translate-y-1/2 flex flex-col gap-2">
      {openings.map((o) => (
        <button
          key={o.id}
          onClick={() => selectOpening(o.id)}
          className="rounded-lg bg-black/50 px-4 py-2 text-left text-white backdrop-blur hover:bg-black/70"
        >
          {o.name}
        </button>
      ))}
    </nav>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/ui/OpeningSelector.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add src/ui/OpeningSelector.tsx src/ui/OpeningSelector.test.tsx
git commit -m "feat: add opening selector overlay bound to store"
```

---

### Task 14: Wire the page + manual verification

**Files:**
- Modify: `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`

- [ ] **Step 1: Replace `src/app/page.tsx`**

```tsx
import { Stage } from '@/scene/Stage';
import { OpeningSelector } from '@/ui/OpeningSelector';

export default function Home() {
  return (
    <main>
      <Stage />
      <OpeningSelector />
    </main>
  );
}
```

- [ ] **Step 2: Ensure full-bleed canvas in `globals.css`**

Append:
```css
html, body { height: 100%; margin: 0; background: #11100e; overflow: hidden; }
```

- [ ] **Step 3: Set page metadata in `src/app/layout.tsx`**

Set `export const metadata = { title: 'Chess Portfolio', description: 'Projects as chess openings.' };` (keep the generated `<html><body>` shell and Tailwind import).

- [ ] **Step 4: Typecheck, lint, and full test run**

Run: `npm run lint && npx tsc --noEmit && npm test`
Expected: lint clean, no type errors, all tests pass.

- [ ] **Step 5: Manual smoke (human/visual)**

Run: `npm run dev`, open http://localhost:3000
Expected: a brown/cream chessboard with 32 primitive pieces slowly orbiting; the 5 opening buttons appear on the left; clicking one hides the selector (phase leaves IDLE). This is the visual acceptance gate for the foundation.

- [ ] **Step 6: Commit**

```bash
git add src/app/page.tsx src/app/layout.tsx src/app/globals.css
git commit -m "feat: wire foundation page with 3D stage and opening selector"
```

---

## Self-Review

**Spec coverage (website spec §1–§9):** tech stack (Tasks 1–3) ✓; asset pipeline §3 (Task 8) ✓; persistent scene model §4 (Tasks 9–12) ✓; coordinate model §4 (Task 4) ✓; state machine §5 — store with all phases defined (Task 7), IDLE + selection wired (Tasks 11, 13) ✓ (cinematic transitions consumed in Plan 2); openings schema §6.1 (Task 6) ✓. Out of scope here (later plans): cinematic timeline §6.2–6.3 (Plan 2); community game/backend §7 + data model §7.7 (Plan 3); engine §engine-spec (Plans 4–5); real GLB swap + post-processing + reduced-motion/GPU-tier §8 (Plan 2 visual pass). These are intentional gaps, tracked by the plan table at the top of this session's handoff.

**Placeholder scan:** opening data intentionally contains `TODO:` project copy (the user fills real content later, per spec §6.1) — this is data, not a plan gap. No plan steps contain TBD/"handle edge cases"/uncoded test references.

**Type consistency:** `Square`, `PieceState`, `PieceType`, `PieceColor` defined in Tasks 4–5 and consumed unchanged in Tasks 9–12; `Opening`/`getOpening`/`OpeningSchema` defined in Task 6 used in Task 13; `useExperience` shape from Task 7 used in Tasks 11/13/14. `data-piece` marker is set in Task 10 and asserted in Tasks 10 + 12 identically.

**Scope:** self-contained — produces a runnable orbiting board, the foundation every later plan builds on.
