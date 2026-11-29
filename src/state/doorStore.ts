import { create } from 'zustand';

/** Whether the island's door stands open. Its twin in the stadium follows it. */
interface DoorState {
  open: boolean;
  toggle: () => void;
  close: () => void;
}

export const useDoor = create<DoorState>((set) => ({
  open: false,
  toggle: () => set((s) => ({ open: !s.open })),
  close: () => set({ open: false }),
}));
