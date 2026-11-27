import { create } from 'zustand';
import {
  idleDash,
  startDash,
  press as pressDash,
  tick as tickDash,
  progress as dashProgress,
  type DashState,
  type Side,
} from '@/lib/dash';

// Thin store around the pure dash model. All the mechanics live in lib/dash;
// this only holds the current run and the submission round-trip.

interface DashStore {
  run: DashState;
  submitting: boolean;
  submitted: boolean;
  error: string | null;
  start: () => void;
  press: (side: Side) => void;
  tick: (now?: number) => void;
  reset: () => void;
  submit: (name: string) => Promise<void>;
  progress: () => number;
}

export const useDash = create<DashStore>((set, get) => ({
  run: idleDash(),
  submitting: false,
  submitted: false,
  error: null,

  start: () =>
    set({
      run: startDash(performance.now()),
      submitted: false,
      error: null,
    }),

  press: (side) => set({ run: pressDash(get().run, side, performance.now()) }),

  tick: (now = performance.now()) => {
    const next = tickDash(get().run, now);
    if (next !== get().run) set({ run: next });
  },

  reset: () => set({ run: idleDash(), submitting: false, submitted: false, error: null }),

  progress: () => dashProgress(get().run),

  submit: async (name) => {
    const { run } = get();
    if (run.status !== 'finished' || get().submitting) return;

    set({ submitting: true, error: null });
    try {
      const res = await fetch('/api/leaderboard/dash-100m', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          score: run.elapsed,
          // Stride count is the evidence the server checks the time against.
          meta: { strides: run.strides },
        }),
      });
      const body = await res.json();
      if (!res.ok || !body.ok) {
        set({ error: body.reason ?? 'Could not submit that time.' });
        return;
      }
      set({ submitted: true });
    } catch {
      set({ error: 'Could not reach the leaderboard.' });
    } finally {
      set({ submitting: false });
    }
  },
}));
