import { create } from 'zustand';
import type { ActiveGame } from '@/server/gameTransition';

export interface PendingMove { from: string; to: string; uci: string }

interface ChessState {
  game: ActiveGame | null;
  error: string | null;
  movedThisLoad: boolean;
  /** A move dropped on a legal square, awaiting name + confirmation. */
  pending: PendingMove | null;
  fetchState: () => Promise<void>;
  setPending: (m: PendingMove | null) => void;
  submit: (name: string) => Promise<void>;
}

export const useChessStore = create<ChessState>((set, get) => ({
  game: null,
  error: null,
  movedThisLoad: false,
  pending: null,

  fetchState: async () => {
    try {
      const res = await fetch('/api/chess/state', { cache: 'no-store' });
      const data = await res.json();
      if (data.game) set({ game: data.game });
    } catch {
      /* keep last state */
    }
  },

  setPending: (m) => set({ pending: m, error: null }),

  submit: async (name) => {
    const { game, pending } = get();
    if (!game || !pending) return;
    try {
      const res = await fetch('/api/chess/move', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ply: game.ply, uci: pending.uci, name }),
      });
      const data = await res.json();
      if (data.game) set({ game: data.game });
      if (data.ok) set({ movedThisLoad: true, pending: null });
      else set({ error: data.reason ?? 'Move rejected.' });
    } catch {
      set({ error: 'Network error — try again.' });
    }
  },
}));
