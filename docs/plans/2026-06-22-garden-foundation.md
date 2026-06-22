# Garden Foundation (Plan A) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the existing R3F scene into a tilt-shift miniature **garden**: projects sit on clickable tables (title + placeholder image), navigation is click-to-focus hotspots driven by a reworked state machine, a project panel reveals on focus, and the existing chess set becomes a single click-to-focus station (no game logic yet — that's Plan B).

**Architecture:** A persistent `<Canvas>` renders `Scenery` + `Tables` (one per project) + a `ChessStation` (reusing `Board`/`Pieces`) + a director-controlled `CinematicCamera` + a `PostFX` tilt-shift pass. A Zustand store holds the experience phase (`INTRO → OVERVIEW → PROJECT_FOCUS / CHESS_FOCUS / CHESS_ARCHIVE`). Pure camera-pose math and the projects data model are TDD-tested with Vitest; R3F components get render smoke tests mocking `useGLTF`/`drei`.

**Tech Stack:** Next.js + TS, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing` (new), `camera-controls`, Zustand, Zod, Tailwind, Vitest + `@react-three/test-renderer`.

> **Spec:** `docs/specs/2026-06-22-garden-portfolio-design.md`. **Env:** Windows + PowerShell; npm. Network npm needs `NODE_EXTRA_CA_CERTS="C:/Users/mitch/Personal Website/.tmp-cacerts.pem"` (handoff gotcha #1). `npm test`/`tsc`/`eslint` are local.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/state/experienceStore.ts` (+test) | Reworked garden phase machine + `selectedProjectId` |
| `src/data/projects.ts` (+test) | `Project` type, Zod schema, 5 placeholder projects, `getProject` (replaces `openings.ts`) |
| `src/scene/cameraPoses.ts` (+test) | Pure overview/focus camera-pose math |
| `src/scene/Tables.tsx` (+test) | One clickable table hotspot per project (primitive + title/image) |
| `src/scene/ChessStation.tsx` | The chess set on a table; click-to-focus hotspot (reuses `Board`/`Pieces`) |
| `src/scene/PostFX.tsx` | Tilt-shift depth-of-field + saturation |
| `src/scene/CinematicCamera.tsx` | Director camera: overview + hotspot focus tweens (no roll) |
| `src/scene/Scene.tsx` (+test) | Assemble scenery, tables, chess station, camera, postfx, lights |
| `src/ui/ProjectNav.tsx` (+test) | DOM project list shown in OVERVIEW (also a11y fallback nav) |
| `src/ui/ProjectPanel.tsx` (+test) | DOM project detail panel shown in PROJECT_FOCUS |
| `src/app/page.tsx` | Wire Stage + overlays |
| **Delete** `src/data/openings.ts`, `src/data/openings.test.ts`, `src/ui/OpeningSelector.tsx`, `src/ui/OpeningSelector.test.tsx` | Replaced by projects/ProjectNav |

Reused unchanged: `lib/coords`, `lib/startPosition`, `scene/modelNormalize`, `lib/loaders`, `scene/Board`, `scene/Pieces`, `scene/Scenery`, `scene/Stage`, `ui/IntroGate`, `ui/BackButton`.

---

### Task 1: Add the post-processing dependency

**Files:** Modify `package.json`

- [ ] **Step 1: Install**

Run:
```bash
export NODE_EXTRA_CA_CERTS="C:/Users/mitch/Personal Website/.tmp-cacerts.pem"
npm install @react-three/postprocessing postprocessing
```
Expected: installs cleanly (no `UNABLE_TO_VERIFY_LEAF_SIGNATURE`).

- [ ] **Step 2: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add @react-three/postprocessing for tilt-shift"
```

---

### Task 2: Rework the experience store (TDD)

**Files:** Modify `src/state/experienceStore.ts`; Test `src/state/experienceStore.test.ts`

- [ ] **Step 1: Replace the test file**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useExperience } from './experienceStore';

const s = () => useExperience.getState();

describe('experienceStore', () => {
  beforeEach(() => s().reset());

  it('starts at INTRO with no project selected', () => {
    expect(s().phase).toBe('INTRO');
    expect(s().selectedProjectId).toBeNull();
  });
  it('enter() advances INTRO -> OVERVIEW', () => {
    s().enter();
    expect(s().phase).toBe('OVERVIEW');
  });
  it('focusProject moves to PROJECT_FOCUS and records id', () => {
    s().enter();
    s().focusProject('p1');
    expect(s().phase).toBe('PROJECT_FOCUS');
    expect(s().selectedProjectId).toBe('p1');
  });
  it('focusChess moves to CHESS_FOCUS and clears project', () => {
    s().enter();
    s().focusProject('p1');
    s().focusChess();
    expect(s().phase).toBe('CHESS_FOCUS');
    expect(s().selectedProjectId).toBeNull();
  });
  it('viewArchive then back returns to CHESS_FOCUS', () => {
    s().enter();
    s().focusChess();
    s().viewArchive();
    expect(s().phase).toBe('CHESS_ARCHIVE');
    s().back();
    expect(s().phase).toBe('CHESS_FOCUS');
  });
  it('back from PROJECT_FOCUS returns to OVERVIEW and clears selection', () => {
    s().enter();
    s().focusProject('p1');
    s().back();
    expect(s().phase).toBe('OVERVIEW');
    expect(s().selectedProjectId).toBeNull();
  });
  it('reset returns to INTRO', () => {
    s().enter();
    s().focusProject('p1');
    s().reset();
    expect(s().phase).toBe('INTRO');
    expect(s().selectedProjectId).toBeNull();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/state/experienceStore.test.ts`
Expected: FAIL (actions/phases not defined).

- [ ] **Step 3: Replace `src/state/experienceStore.ts`**

```ts
import { create } from 'zustand';

export type Phase = 'INTRO' | 'OVERVIEW' | 'PROJECT_FOCUS' | 'CHESS_FOCUS' | 'CHESS_ARCHIVE';

interface ExperienceState {
  phase: Phase;
  selectedProjectId: string | null;
  enter: () => void;
  focusProject: (id: string) => void;
  focusChess: () => void;
  viewArchive: () => void;
  back: () => void;
  reset: () => void;
}

export const useExperience = create<ExperienceState>((set, get) => ({
  phase: 'INTRO',
  selectedProjectId: null,
  enter: () => set({ phase: 'OVERVIEW' }),
  focusProject: (id) => set({ phase: 'PROJECT_FOCUS', selectedProjectId: id }),
  focusChess: () => set({ phase: 'CHESS_FOCUS', selectedProjectId: null }),
  viewArchive: () => set({ phase: 'CHESS_ARCHIVE' }),
  back: () =>
    set(get().phase === 'CHESS_ARCHIVE'
      ? { phase: 'CHESS_FOCUS' }
      : { phase: 'OVERVIEW', selectedProjectId: null }),
  reset: () => set({ phase: 'INTRO', selectedProjectId: null }),
}));
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/state/experienceStore.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/state/experienceStore.ts src/state/experienceStore.test.ts
git commit -m "feat: rework experience store for garden phases"
```

---

### Task 3: Projects data model (TDD)

**Files:** Create `src/data/projects.ts`, `src/data/projects.test.ts`; Delete `src/data/openings.ts`, `src/data/openings.test.ts`

- [ ] **Step 1: Write the test `src/data/projects.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { projects, getProject, ProjectSchema } from './projects';

describe('projects', () => {
  it('ships exactly 5 placeholder projects', () => {
    expect(projects).toHaveLength(5);
  });
  it('every project passes the schema', () => {
    for (const p of projects) expect(() => ProjectSchema.parse(p)).not.toThrow();
  });
  it('has unique ids', () => {
    expect(new Set(projects.map((p) => p.id)).size).toBe(5);
  });
  it('getProject returns by id and throws on unknown', () => {
    expect(getProject(projects[0].id).id).toBe(projects[0].id);
    expect(() => getProject('nope')).toThrow();
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/data/projects.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/data/projects.ts`**

```ts
import { z } from 'zod';

export const ProjectSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  image: z.string(), // path under /public; placeholder for now
  description: z.string(),
  tags: z.array(z.string()),
  links: z.array(z.object({ label: z.string(), url: z.url() })),
  table: z.object({
    position: z.tuple([z.number(), z.number(), z.number()]),
    rotationY: z.number().optional(),
  }),
});

export type Project = z.infer<typeof ProjectSchema>;

// Placeholder content — replace title/image/description/links later.
// Tables are laid out in a row along the river (z = 0), spaced 2.4 units.
export const projects: Project[] = [
  { id: 'project-1', title: 'Project One', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [-4.8, 0, 0] } },
  { id: 'project-2', title: 'Project Two', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [-2.4, 0, 0] } },
  { id: 'project-3', title: 'Project Three', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [0, 0, 0] } },
  { id: 'project-4', title: 'Project Four', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [2.4, 0, 0] } },
  { id: 'project-5', title: 'Project Five', image: '/projects/placeholder.svg',
    description: 'TODO: describe this project.', tags: ['placeholder'],
    links: [{ label: 'Repo', url: 'https://example.com' }],
    table: { position: [4.8, 0, 0] } },
];

export function getProject(id: string): Project {
  const p = projects.find((p) => p.id === id);
  if (!p) throw new Error(`unknown project: ${id}`);
  return p;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/data/projects.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Delete the old openings module**

```bash
git rm src/data/openings.ts src/data/openings.test.ts
```

- [ ] **Step 6: Commit**

```bash
git add src/data/projects.ts src/data/projects.test.ts
git commit -m "feat: add projects data model; remove openings"
```

---

### Task 4: Pure camera-pose math (TDD)

**Files:** Create `src/scene/cameraPoses.ts`, `src/scene/cameraPoses.test.ts`

Convention: a `Pose` is `[posX, posY, posZ, targetX, targetY, targetZ]`.

- [ ] **Step 1: Write the test `src/scene/cameraPoses.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { OVERVIEW_POSE, INTRO_POSE, CHESS_POSE, focusPoseForTable } from './cameraPoses';

describe('cameraPoses', () => {
  it('exposes 6-number intro/overview/chess poses', () => {
    for (const p of [INTRO_POSE, OVERVIEW_POSE, CHESS_POSE]) expect(p).toHaveLength(6);
  });
  it('focusPoseForTable looks at the table top and sits in front of+above it', () => {
    const p = focusPoseForTable([2, 0, 1]);
    // target is the table position lifted to the tabletop
    expect(p.slice(3)).toEqual([2, 0.6, 1]);
    // camera is offset +Z and up from the target
    expect(p[0]).toBeCloseTo(2, 5);     // same X (no rotation)
    expect(p[1]).toBeGreaterThan(0.6);  // above
    expect(p[2]).toBeGreaterThan(1);    // in front (+Z)
  });
  it('rotationY swings the camera offset around the table', () => {
    const front = focusPoseForTable([0, 0, 0]);
    const side = focusPoseForTable([0, 0, 0], Math.PI / 2);
    expect(side[0]).toBeCloseTo(front[2] - 0, 1); // X now carries the +Z offset
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/scene/cameraPoses.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/scene/cameraPoses.ts`**

```ts
export type Pose = [number, number, number, number, number, number];

// Tabletop height we frame project tables around.
const TABLE_TOP_Y = 0.6;
// Camera offset from a focused table (in front +Z and above), pre-rotation.
const FOCUS_OFFSET = { x: 0, y: 1.1, z: 2.0 };

export const INTRO_POSE: Pose = [11, 7, 13, 0, 0.5, 0];
export const OVERVIEW_POSE: Pose = [0, 9, 8.5, 0, 0.3, 0];
export const CHESS_POSE: Pose = [0, 3.2, 5.2, 0, 0.4, 3]; // chess station sits at z=+3

export function focusPoseForTable(
  position: [number, number, number],
  rotationY = 0,
): Pose {
  const [tx, , tz] = position;
  const cos = Math.cos(rotationY);
  const sin = Math.sin(rotationY);
  // Rotate the (x,z) offset around Y so the camera frames the table's facing.
  const ox = FOCUS_OFFSET.x * cos + FOCUS_OFFSET.z * sin;
  const oz = -FOCUS_OFFSET.x * sin + FOCUS_OFFSET.z * cos;
  return [tx + ox, TABLE_TOP_Y + FOCUS_OFFSET.y, tz + oz, tx, TABLE_TOP_Y, tz];
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/scene/cameraPoses.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/scene/cameraPoses.ts src/scene/cameraPoses.test.ts
git commit -m "feat: add pure camera-pose helpers for garden hotspots"
```

---

### Task 5: Tables component (TDD)

**Files:** Create `src/scene/Tables.tsx`, `src/scene/Tables.test.tsx`

Each project renders as a `<group data-table={id}>` containing a primitive table (box), a placeholder "image" plane, and a drei `<Html>` title billboard. Clicking the group focuses that project.

- [ ] **Step 1: Write the test `src/scene/Tables.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';

// drei <Html> needs a real DOM/renderer; stub it for the headless test.
vi.mock('@react-three/drei', () => ({ Html: () => null }));

import { Tables } from './Tables';
import { projects } from '@/data/projects';

describe('Tables', () => {
  it('renders one hotspot group per project', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Tables />);
    const groups = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as Record<string, unknown>)['data-table'] !== undefined,
    );
    expect(groups).toHaveLength(projects.length);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/scene/Tables.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/scene/Tables.tsx`**

```tsx
'use client';
import { Html } from '@react-three/drei';
import { projects, type Project } from '@/data/projects';
import { useExperience } from '@/state/experienceStore';

function Table({ project }: { project: Project }) {
  const focusProject = useExperience((s) => s.focusProject);
  const [x, y, z] = project.table.position;
  return (
    <group
      position={[x, y, z]}
      rotation={[0, project.table.rotationY ?? 0, 0]}
      data-table={project.id}
      onClick={(e) => { e.stopPropagation(); focusProject(project.id); }}
    >
      {/* table top */}
      <mesh position={[0, 0.55, 0]} receiveShadow castShadow>
        <boxGeometry args={[1.4, 0.1, 1]} />
        <meshStandardMaterial color="#8a5a2b" />
      </mesh>
      {/* legs */}
      <mesh position={[0, 0.275, 0]}>
        <boxGeometry args={[0.15, 0.55, 0.15]} />
        <meshStandardMaterial color="#6b441f" />
      </mesh>
      {/* placeholder "image" standing on the table */}
      <mesh position={[0, 1.0, 0]} castShadow>
        <planeGeometry args={[0.9, 0.6]} />
        <meshStandardMaterial color="#dcd2c0" />
      </mesh>
      <Html position={[0, 1.45, 0]} center distanceFactor={8}>
        <div style={{ color: 'white', fontSize: 12, whiteSpace: 'nowrap', textShadow: '0 1px 2px #000' }}>
          {project.title}
        </div>
      </Html>
    </group>
  );
}

export function Tables() {
  return <group>{projects.map((p) => <Table key={p.id} project={p} />)}</group>;
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/scene/Tables.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/scene/Tables.tsx src/scene/Tables.test.tsx
git commit -m "feat: render project tables as click-to-focus hotspots"
```

---

### Task 6: Chess station component

**Files:** Create `src/scene/ChessStation.tsx`

No unit test (it composes `Board`/`Pieces`, already smoke-tested; covered by Scene smoke test). Sits at z = +3, on a plinth, clickable to focus.

- [ ] **Step 1: Implement `src/scene/ChessStation.tsx`**

```tsx
'use client';
import { Board } from './Board';
import { Pieces } from './Pieces';
import { startPosition } from '@/lib/startPosition';
import { useExperience } from '@/state/experienceStore';

const STATION_POS: [number, number, number] = [0, 0, 3];
const SCALE = 0.45; // shrink the full board to sit as one garden feature

export function ChessStation() {
  const focusChess = useExperience((s) => s.focusChess);
  return (
    <group
      position={STATION_POS}
      data-chess-station
      onClick={(e) => { e.stopPropagation(); focusChess(); }}
    >
      {/* plinth */}
      <mesh position={[0, -0.15, 0]} receiveShadow>
        <boxGeometry args={[8.4 * SCALE, 0.3, 8.4 * SCALE]} />
        <meshStandardMaterial color="#6b441f" />
      </mesh>
      <group scale={SCALE}>
        <Board />
        <Pieces pieces={startPosition} />
      </group>
    </group>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/scene/ChessStation.tsx
git commit -m "feat: add chess station hotspot reusing board and pieces"
```

---

### Task 7: Tilt-shift post-processing

**Files:** Create `src/scene/PostFX.tsx`

No unit test (post-processing needs WebGL; covered by build + manual). The narrow DoF focus band gives the miniature look.

- [ ] **Step 1: Implement `src/scene/PostFX.tsx`**

```tsx
'use client';
import { EffectComposer, DepthOfField, HueSaturation } from '@react-three/postprocessing';

// Tilt-shift miniature look: a shallow in-focus band + slight saturation pop.
export function PostFX() {
  return (
    <EffectComposer>
      <DepthOfField focusDistance={0.02} focalLength={0.05} bokehScale={6} height={480} />
      <HueSaturation saturation={0.15} />
    </EffectComposer>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/scene/PostFX.tsx
git commit -m "feat: add tilt-shift post-processing pass"
```

---

### Task 8: Camera rework (director hotspots)

**Files:** Modify `src/scene/CinematicCamera.tsx`

Replace the per-opening spherical/roll logic with overview + hotspot focus tweens. No roll. Input stays locked.

- [ ] **Step 1: Replace `src/scene/CinematicCamera.tsx`**

```tsx
'use client';
import { useEffect, useRef } from 'react';
import { CameraControls } from '@react-three/drei';
import CameraControlsImpl from 'camera-controls';
import { useExperience } from '@/state/experienceStore';
import { getProject } from '@/data/projects';
import { INTRO_POSE, OVERVIEW_POSE, CHESS_POSE, focusPoseForTable } from './cameraPoses';

export function CinematicCamera() {
  const controls = useRef<CameraControls>(null);
  const phase = useExperience((s) => s.phase);
  const selectedProjectId = useExperience((s) => s.selectedProjectId);
  const didIntro = useRef(false);

  // Lock out all user camera input — director-controlled only.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const NONE = CameraControlsImpl.ACTION.NONE;
    c.mouseButtons.left = NONE;
    c.mouseButtons.middle = NONE;
    c.mouseButtons.right = NONE;
    c.mouseButtons.wheel = NONE;
    c.touches.one = NONE;
    c.touches.two = NONE;
    c.touches.three = NONE;
    c.smoothTime = 0.6;
  }, []);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    if (phase === 'INTRO') {
      c.setLookAt(...INTRO_POSE, didIntro.current);
      didIntro.current = true;
    } else if (phase === 'PROJECT_FOCUS' && selectedProjectId) {
      const { table } = getProject(selectedProjectId);
      c.setLookAt(...focusPoseForTable(table.position, table.rotationY ?? 0), true);
    } else if (phase === 'CHESS_FOCUS' || phase === 'CHESS_ARCHIVE') {
      c.setLookAt(...CHESS_POSE, true);
    } else {
      c.setLookAt(...OVERVIEW_POSE, true); // OVERVIEW
    }
  }, [phase, selectedProjectId]);

  return <CameraControls ref={controls} makeDefault />;
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/scene/CinematicCamera.tsx
git commit -m "feat: drive camera by garden hotspots (overview + focus)"
```

---

### Task 9: Scene assembly (smoke test)

**Files:** Modify `src/scene/Scene.tsx`, `src/scene/Scene.test.tsx`

- [ ] **Step 1: Replace `src/scene/Scene.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import ReactThreeTestRenderer from '@react-three/test-renderer';
import type * as THREE from 'three';

vi.mock('./CinematicCamera', () => ({ CinematicCamera: () => null }));
vi.mock('./Scenery', () => ({ Scenery: () => null }));
vi.mock('./PostFX', () => ({ PostFX: () => null }));

vi.mock('@react-three/drei', async () => {
  const THREE = await import('three');
  const make = () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial()));
    return g;
  };
  const useGLTF = (() => ({ scene: make() })) as unknown as {
    (): { scene: THREE.Group };
    preload: () => void;
    setDecoderPath: () => void;
  };
  useGLTF.preload = () => {};
  useGLTF.setDecoderPath = () => {};
  return { useGLTF, Html: () => null };
});

import { Scene } from './Scene';

describe('Scene', () => {
  it('mounts with one hotspot group per project plus the chess station', async () => {
    const renderer = await ReactThreeTestRenderer.create(<Scene />);
    const tables = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as Record<string, unknown>)['data-table'] !== undefined,
    );
    const station = renderer.scene.findAll(
      (n) => n.type === 'Group' && (n.props as Record<string, unknown>)['data-chess-station'] !== undefined,
    );
    expect(tables.length).toBeGreaterThanOrEqual(5);
    expect(station).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/scene/Scene.test.tsx`
Expected: FAIL (Scene still has old content / imports).

- [ ] **Step 3: Replace `src/scene/Scene.tsx`**

```tsx
'use client';
import { Scenery } from './Scenery';
import { Tables } from './Tables';
import { ChessStation } from './ChessStation';
import { CinematicCamera } from './CinematicCamera';
import { PostFX } from './PostFX';

export function Scene() {
  return (
    <>
      <Scenery />
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[50, 80, 50]}
        intensity={1.3}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={0.5}
        shadow-camera-far={200}
      />
      <Tables />
      <ChessStation />
      <CinematicCamera />
      <PostFX />
    </>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/scene/Scene.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/scene/Scene.tsx src/scene/Scene.test.tsx
git commit -m "feat: assemble garden scene (tables + chess station + postfx)"
```

---

### Task 10: Project navigation + panel overlays (TDD)

**Files:** Create `src/ui/ProjectNav.tsx`, `src/ui/ProjectNav.test.tsx`, `src/ui/ProjectPanel.tsx`, `src/ui/ProjectPanel.test.tsx`; Delete `src/ui/OpeningSelector.tsx`, `src/ui/OpeningSelector.test.tsx`

- [ ] **Step 1: Write `src/ui/ProjectNav.test.tsx`**

```tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ProjectNav } from './ProjectNav';
import { useExperience } from '@/state/experienceStore';
import { projects } from '@/data/projects';

describe('ProjectNav', () => {
  beforeEach(() => { useExperience.getState().reset(); useExperience.getState().enter(); });

  it('lists all projects in OVERVIEW', () => {
    render(<ProjectNav />);
    for (const p of projects) expect(screen.getByText(p.title)).toBeInTheDocument();
  });
  it('clicking a project focuses it', () => {
    render(<ProjectNav />);
    fireEvent.click(screen.getByText(projects[0].title));
    expect(useExperience.getState().phase).toBe('PROJECT_FOCUS');
    expect(useExperience.getState().selectedProjectId).toBe(projects[0].id);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm test -- src/ui/ProjectNav.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `src/ui/ProjectNav.tsx`**

```tsx
'use client';
import { projects } from '@/data/projects';
import { useExperience } from '@/state/experienceStore';

export function ProjectNav() {
  const phase = useExperience((s) => s.phase);
  const focusProject = useExperience((s) => s.focusProject);
  const focusChess = useExperience((s) => s.focusChess);
  if (phase !== 'OVERVIEW') return null;
  return (
    <nav className="fixed left-6 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2">
      {projects.map((p) => (
        <button
          key={p.id}
          onClick={() => focusProject(p.id)}
          className="rounded-lg bg-black/50 px-4 py-2 text-left text-white backdrop-blur hover:bg-black/70"
        >
          {p.title}
        </button>
      ))}
      <button
        onClick={focusChess}
        className="mt-2 rounded-lg bg-emerald-900/60 px-4 py-2 text-left text-white backdrop-blur hover:bg-emerald-900/80"
      >
        Community Chess
      </button>
    </nav>
  );
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm test -- src/ui/ProjectNav.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Write `src/ui/ProjectPanel.test.tsx`**

```tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProjectPanel } from './ProjectPanel';
import { useExperience } from '@/state/experienceStore';
import { projects } from '@/data/projects';

describe('ProjectPanel', () => {
  beforeEach(() => useExperience.getState().reset());

  it('renders nothing when not focused on a project', () => {
    const { container } = render(<ProjectPanel />);
    expect(container).toBeEmptyDOMElement();
  });
  it('shows the focused project details', () => {
    useExperience.getState().enter();
    useExperience.getState().focusProject(projects[0].id);
    render(<ProjectPanel />);
    expect(screen.getByText(projects[0].title)).toBeInTheDocument();
    expect(screen.getByText(projects[0].description)).toBeInTheDocument();
  });
});
```

- [ ] **Step 6: Run to verify it fails**

Run: `npm test -- src/ui/ProjectPanel.test.tsx`
Expected: FAIL — module not found.

- [ ] **Step 7: Implement `src/ui/ProjectPanel.tsx`**

```tsx
'use client';
import { getProject } from '@/data/projects';
import { useExperience } from '@/state/experienceStore';

export function ProjectPanel() {
  const phase = useExperience((s) => s.phase);
  const selectedProjectId = useExperience((s) => s.selectedProjectId);
  if (phase !== 'PROJECT_FOCUS' || !selectedProjectId) return null;
  const project = getProject(selectedProjectId);
  return (
    <aside className="fixed right-6 top-1/2 z-10 w-80 -translate-y-1/2 rounded-2xl bg-black/60 p-6 text-white backdrop-blur">
      <h2 className="text-xl font-semibold">{project.title}</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={project.image} alt="" className="my-3 w-full rounded-lg bg-white/10" />
      <p className="text-sm text-white/80">{project.description}</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {project.tags.map((t) => (
          <li key={t} className="rounded-full bg-white/10 px-2 py-0.5 text-xs">{t}</li>
        ))}
      </ul>
      <div className="mt-4 flex flex-col gap-1">
        {project.links.map((l) => (
          <a key={l.url} href={l.url} className="text-sm text-emerald-300 hover:underline">{l.label}</a>
        ))}
      </div>
    </aside>
  );
}
```

- [ ] **Step 8: Run to verify it passes**

Run: `npm test -- src/ui/ProjectPanel.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 9: Delete the old selector**

```bash
git rm src/ui/OpeningSelector.tsx src/ui/OpeningSelector.test.tsx
```

- [ ] **Step 10: Commit**

```bash
git add src/ui/ProjectNav.tsx src/ui/ProjectNav.test.tsx src/ui/ProjectPanel.tsx src/ui/ProjectPanel.test.tsx
git commit -m "feat: add project nav + panel overlays; remove opening selector"
```

---

### Task 11: Wire the page + placeholder image + verification

**Files:** Modify `src/app/page.tsx`; Create `public/projects/placeholder.svg`

- [ ] **Step 1: Create `public/projects/placeholder.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
  <rect width="320" height="200" fill="#cdbfa6"/>
  <text x="160" y="105" font-family="sans-serif" font-size="18" fill="#5a4a32" text-anchor="middle">project image</text>
</svg>
```

- [ ] **Step 2: Replace `src/app/page.tsx`**

```tsx
import { Stage } from '@/scene/Stage';
import { IntroGate } from '@/ui/IntroGate';
import { ProjectNav } from '@/ui/ProjectNav';
import { ProjectPanel } from '@/ui/ProjectPanel';
import { BackButton } from '@/ui/BackButton';

export default function Home() {
  return (
    <main>
      <Stage />
      <IntroGate />
      <ProjectNav />
      <ProjectPanel />
      <BackButton />
    </main>
  );
}
```

- [ ] **Step 3: Update `src/ui/BackButton.tsx` for the new phases**

Replace its `show` logic so it appears whenever we're focused on something:
```tsx
'use client';
import { useExperience } from '@/state/experienceStore';

export function BackButton() {
  const phase = useExperience((s) => s.phase);
  const back = useExperience((s) => s.back);
  const show = phase === 'PROJECT_FOCUS' || phase === 'CHESS_FOCUS' || phase === 'CHESS_ARCHIVE';
  if (!show) return null;
  return (
    <button
      onClick={back}
      className="fixed left-6 top-6 z-20 rounded-lg bg-black/50 px-4 py-2 text-white backdrop-blur hover:bg-black/70"
    >
      ← Back
    </button>
  );
}
```

- [ ] **Step 4: Full verification**

Run: `npm run lint && npx tsc --noEmit && npm test`
Expected: lint clean, no type errors, all tests pass.

- [ ] **Step 5: Build**

Run:
```bash
export NODE_EXTRA_CA_CERTS="C:/Users/mitch/Personal Website/.tmp-cacerts.pem"
npm run build
```
Expected: build succeeds.

- [ ] **Step 6: Manual smoke (human/visual)**

Run `npm run dev`, open http://localhost:3000. Expected: a tilt-shift miniature garden; "click to enter" → overview; project tables + a chess station visible; clicking a table (or a nav button) focuses it and shows the project panel; "Community Chess" / the chess station focuses the set; Back returns to overview. Camera is not user-controllable.

- [ ] **Step 7: Commit**

```bash
git add src/app/page.tsx src/ui/BackButton.tsx public/projects/placeholder.svg
git commit -m "feat: wire garden page with project nav, panel, and chess station"
```

---

## Self-Review

**Spec coverage (garden spec §1–§13):** tilt-shift look §2/§9 (Task 7); scene model §4 (Tasks 5,6,9); state machine §5 (Task 2); projects data §6 (Task 3); camera director/hotspots §8 (Tasks 4,8); primitives-until-models §11 (all scene tasks use primitives); migration §12 (Tasks 3,9,10 delete openings/selector, reuse Board/Pieces/Scenery). **Out of scope (Plan B):** community game backend/UI §7; (Plan C) garden dressing/critters; (Plan D) vs-bot/engine. Intentional.

**Placeholder scan:** project copy intentionally contains `TODO:` (data the user fills later, per spec §6) — not a plan gap. No coded steps left as TBD.

**Type consistency:** `Phase`/`selectedProjectId`/actions (Task 2) consumed in Tasks 5,8,10,11; `Project`/`getProject`/`projects` (Task 3) consumed in Tasks 5,8,10; `Pose`/`focusPoseForTable`/`*_POSE` (Task 4) consumed in Task 8; `data-table` set in Task 5 asserted in Tasks 5,9; `data-chess-station` set in Task 6 asserted in Task 9.

**Scope:** self-contained, front-end only; produces a runnable tilt-shift garden with project hotspots. Backend deferred to Plan B.
