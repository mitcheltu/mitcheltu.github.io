import { create } from 'zustand';
import {
  rollFishSize,
  sectorSizeForHit,
  randomSectorStart,
  isWithinSector,
  HITS_REQUIRED,
  type Fish,
} from '@/scene/fishing';

// Fishing minigame state, shared between the 3D pond (rod + caught fish) and the
// DOM HUD (interact prompt, timing ring, size gauge).
//
//   idle    — not at the pond
//   ready   — camera focused on the pond, "E to interact" showing
//   reeling — rod is out, the timing ring is spinning; lock green 3× to land one
//   caught  — a fish was rolled and is on the line; gauge showing
//
// The spinning hand's angle lives in the HUD (animated per-frame); the store only
// learns it at the moment of a lock attempt via `lockAt(angle)`.

export type FishingStatus = 'idle' | 'ready' | 'reeling' | 'caught';

interface FishingState {
  status: FishingStatus;
  hits: number;
  /** Start angle (deg) of the green sector for the current lock. */
  sectorStart: number;
  fish: Fish | null;
  /** Enter the pond: show the interact prompt. */
  begin: () => void;
  /** E at the prompt: bring the rod out and start the first lock. */
  takeRod: () => void;
  /** Attempt a lock with the hand at `angle` (deg). Advances or resets. */
  lockAt: (angle: number) => void;
  /** After a catch: drop the line again for another fish. */
  recast: () => void;
  /** Leave the pond entirely. */
  exit: () => void;
}

export const useFishing = create<FishingState>((set, get) => ({
  status: 'idle',
  hits: 0,
  sectorStart: 0,
  fish: null,
  begin: () => set({ status: 'ready', hits: 0, fish: null }),
  takeRod: () =>
    set({ status: 'reeling', hits: 0, fish: null, sectorStart: randomSectorStart() }),
  lockAt: (angle) => {
    const { status, hits, sectorStart } = get();
    if (status !== 'reeling') return;
    const hit = isWithinSector(angle, sectorStart, sectorSizeForHit(hits));
    if (!hit) {
      // Missed the green — back to zero.
      set({ hits: 0, sectorStart: randomSectorStart() });
      return;
    }
    const next = hits + 1;
    if (next >= HITS_REQUIRED) {
      set({ status: 'caught', hits: HITS_REQUIRED, fish: rollFishSize() });
    } else {
      set({ hits: next, sectorStart: randomSectorStart() });
    }
  },
  recast: () => set({ status: 'reeling', hits: 0, fish: null, sectorStart: randomSectorStart() }),
  exit: () => set({ status: 'idle', hits: 0, fish: null }),
}));
