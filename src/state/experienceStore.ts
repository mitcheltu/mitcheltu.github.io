import { create } from 'zustand';
import type { InteractionTarget } from '@/scene/worldLayout';

// Phases of the 3D world.
//
// This used to be a navigation state machine — the camera flew between project
// tables and the store recorded which project you had "selected". Projects live
// on the landing page now, so the store only tracks whether the player is
// walking around or has sat down at something.
//
//   GATE      — waiting for the click that grants pointer lock
//   EXPLORING — first person, walking
//   FOCUS_*   — sat down at an interactable; pointer lock released

export type Phase =
  | 'GATE'
  | 'EXPLORING'
  | 'FOCUS_CHESS'
  | 'FOCUS_POND'
  | 'FOCUS_TRACK'
  | 'FOCUS_MAIL';

/** Things you sit down at. The door and the sign are not: E opens the door, or the video. */
export type FocusTarget = Exclude<InteractionTarget, 'door' | 'video'>;

const FOCUS_PHASE: Record<FocusTarget, Phase> = {
  chess: 'FOCUS_CHESS',
  pond: 'FOCUS_POND',
  track: 'FOCUS_TRACK',
  mail: 'FOCUS_MAIL',
};

/** True while the player is sat at something rather than walking. */
export function isFocused(phase: Phase): boolean {
  return phase !== 'GATE' && phase !== 'EXPLORING';
}

interface ExperienceState {
  phase: Phase;
  /** Which interactable the player is at, or null while walking. */
  focused: FocusTarget | null;
  /** Leave the entry gate and start walking. */
  enter: () => void;
  /** Sit down at an interactable. */
  focus: (target: FocusTarget) => void;
  /** Stand up and go back to walking. */
  back: () => void;
  /** Full restart, back to the entry gate. */
  reset: () => void;
}

export const useExperience = create<ExperienceState>((set) => ({
  phase: 'GATE',
  focused: null,
  enter: () => set({ phase: 'EXPLORING', focused: null }),
  focus: (target) => set({ phase: FOCUS_PHASE[target], focused: target }),
  back: () => set({ phase: 'EXPLORING', focused: null }),
  reset: () => set({ phase: 'GATE', focused: null }),
}));
