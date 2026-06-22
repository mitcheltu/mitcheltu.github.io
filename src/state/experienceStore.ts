import { create } from 'zustand';

export type Phase = 'INTRO' | 'OVERVIEW' | 'PROJECT_FOCUS' | 'CHESS_FOCUS' | 'CHESS_ARCHIVE';

interface ExperienceState {
  phase: Phase;
  selectedProjectId: string | null;
  /** INTRO establishing shot → settle to the garden overview. */
  enter: () => void;
  /** Focus a project's table and reveal its panel. */
  focusProject: (id: string) => void;
  /** Focus the community chess station. */
  focusChess: () => void;
  /** Open the chess game archive. */
  viewArchive: () => void;
  /** Back out: archive → chess focus; any focus → overview. */
  back: () => void;
  /** Full restart: back to the INTRO establishing shot. */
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
