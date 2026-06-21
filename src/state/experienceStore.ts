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
