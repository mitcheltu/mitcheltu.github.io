import { create } from 'zustand';

export type Phase =
  | 'INTRO' | 'IDLE' | 'OPENING_SELECTED' | 'PLAYING_OPENING'
  | 'PROJECT_REVEALED' | 'COMMUNITY_GAME' | 'ARCHIVE';

interface ExperienceState {
  phase: Phase;
  selectedOpeningId: string | null;
  /** INTRO establishing shot → settle to White's-side view + show selector. */
  enter: () => void;
  /** Pick an opening and begin its camera cinematic. */
  selectOpening: (id: string) => void;
  startCinematic: () => void;
  /** Cinematic camera tween settled → reveal the project panel. */
  finishCinematic: () => void;
  enterCommunity: () => void;
  enterArchive: () => void;
  /** Deselect: back to the opening selector (IDLE). */
  back: () => void;
  /** Full restart: back to the INTRO establishing shot. */
  reset: () => void;
}

export const useExperience = create<ExperienceState>((set) => ({
  phase: 'INTRO',
  selectedOpeningId: null,
  enter: () => set({ phase: 'IDLE' }),
  selectOpening: (id) => set({ phase: 'PLAYING_OPENING', selectedOpeningId: id }),
  startCinematic: () => set({ phase: 'PLAYING_OPENING' }),
  finishCinematic: () => set({ phase: 'PROJECT_REVEALED' }),
  enterCommunity: () => set({ phase: 'COMMUNITY_GAME' }),
  enterArchive: () => set({ phase: 'ARCHIVE' }),
  back: () => set({ phase: 'IDLE', selectedOpeningId: null }),
  reset: () => set({ phase: 'INTRO', selectedOpeningId: null }),
}));
