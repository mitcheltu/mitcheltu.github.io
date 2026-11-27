import { create } from 'zustand';

// Transient HUD state that the 3D scene writes and the DOM overlay reads.
// Kept separate from experienceStore so a per-frame prompt update cannot
// invalidate anything subscribed to the phase machine.

interface WorldHudState {
  /** Label of the interactable in reach, or null. */
  prompt: string | null;
  setPrompt: (prompt: string | null) => void;
}

export const useWorldHud = create<WorldHudState>((set, get) => ({
  prompt: null,
  setPrompt: (prompt) => {
    // Called every frame — bail before touching the store if nothing changed,
    // otherwise every frame re-renders every HUD subscriber.
    if (get().prompt === prompt) return;
    set({ prompt });
  },
}));
