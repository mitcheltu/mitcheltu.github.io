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
import { postScore } from '@/lib/scores';

// Thin store around the pure dash model. All the mechanics live in lib/dash;
// this holds the current run, the starter's calls, and the submission.
//
// A run begins like a real one: "On your marks", "Get set", then the gun after
// a pause you cannot predict. The clock starts on the gun. Go early and it is a
// false start: the starter calls you back and begins again.

/** What the starter has just called. */
export type StarterCall = 'marks' | 'set' | 'go' | 'false' | null;

export const MARKS_MS = 1300;
export const SET_MIN_MS = 1100;
export const SET_MAX_MS = 2600;
const FALSE_START_MS = 1400;

interface DashStore {
  run: DashState;
  call: StarterCall;
  /** Counts gun shots, so the HUD can play the bang once per shot. */
  shots: number;
  submitting: boolean;
  submitted: boolean;
  /** Why the last post failed: a name the filter refused, an impossible score, or no connection. */
  error: 'name' | 'score' | 'network' | null;
  /** Ask the starter to begin: marks, set, then the gun. */
  start: () => void;
  press: (side: Side) => void;
  tick: (now?: number) => void;
  reset: () => void;
  submit: (name: string) => Promise<void>;
  progress: () => number;
}

/** The random pause between "set" and the gun. */
export function setPause(random = Math.random()): number {
  return SET_MIN_MS + random * (SET_MAX_MS - SET_MIN_MS);
}

let timers: number[] = [];
const clearTimers = () => { timers.forEach((t) => window.clearTimeout(t)); timers = []; };
const later = (ms: number, fn: () => void) => { timers.push(window.setTimeout(fn, ms)); };

export const useDash = create<DashStore>((set, get) => ({
  run: idleDash(),
  call: null,
  shots: 0,
  submitting: false,
  submitted: false,
  error: null,

  start: () => {
    clearTimers();
    set({ run: idleDash(), call: 'marks', submitted: false, error: null });
    later(MARKS_MS, () => {
      set({ call: 'set' });
      later(setPause(), () => set({ call: 'go', shots: get().shots + 1, run: startDash(performance.now()) }));
    });
  },

  press: (side) => {
    const { call, run } = get();
    // Moving on "set" is a false start: back to your marks.
    if (call === 'set') {
      clearTimers();
      set({ call: 'false' });
      later(FALSE_START_MS, () => get().start());
      return;
    }
    if (run.status === 'running') set({ run: pressDash(run, side, performance.now()) });
  },

  tick: (now = performance.now()) => {
    const next = tickDash(get().run, now);
    if (next !== get().run) set({ run: next, ...(next.status === 'finished' ? { call: null } : {}) });
  },

  reset: () => {
    clearTimers();
    set({ run: idleDash(), call: null, submitting: false, submitted: false, error: null });
  },

  progress: () => dashProgress(get().run),

  submit: async (name) => {
    const { run } = get();
    if (run.status !== 'finished' || get().submitting) return;

    set({ submitting: true, error: null });
    // Stride count is the evidence the time is checked against.
    const result = await postScore('dash-100m', name, run.elapsed, { strides: run.strides });
    set({ submitting: false, ...(result.ok ? { submitted: true } : { error: result.reason }) });
  },
}));
