import { create } from 'zustand';
import {
  BITE_WINDOW,
  castPower,
  MIN_CAST,
  pickSpecies,
  planBite,
  rollFish,
  startFight,
  stepFight,
  strike,
  type BitePlan,
  type Fight,
  type Fish,
  type Species,
} from '@/scene/fishing';

// The fishing game's state, shared by the pond (rod, line, bobber, fish) and
// the HUD. The rules are in scene/fishing.ts; this only sequences them. The
// pond's frame loop calls tick() while you are at the pond.
//
//   ready   — rod in hand, nothing out
//   winding — holding the button, power swinging
//   flying  — the bobber is in the air
//   waiting — the bobber is on the water; watch it
//   hooked  — fighting a fish: hold to reel
//   caught  — landed, hanging off the line, shown in a popup until you put it
//             away (not for the first CATCH_GUARD seconds, so the press that
//             reeled it in can't dismiss it by accident)
//   lost    — a short beat for what went wrong, then back to ready

export type FishingStatus = 'idle' | 'ready' | 'winding' | 'flying' | 'waiting' | 'hooked' | 'caught' | 'lost';
export type LostReason = 'snapped' | 'escaped' | 'spooked' | 'stolen' | 'flop';

const FLIGHT = 0.7;
const LOST_BEAT = 1.4;
/** Seconds a fresh catch stays up before a press can put it away. */
export const CATCH_GUARD = 1.2;
const JOURNAL_KEY = 'fishing-journal';

interface FishingState {
  status: FishingStatus;
  /** Seconds of game time, advanced by tick. */
  clock: number;
  /** When the button went down (winding) or the bobber landed (waiting). */
  since: number;
  /** 0..1, how far out the cast went. */
  distance: number;
  species: Species | null;
  plan: BitePlan | null;
  fight: Fight | null;
  reeling: boolean;
  fish: Fish | null;
  /** The fish just landed is a kind never caught here before. */
  fresh: boolean;
  lost: LostReason | null;
  /** Species ids ever caught here, kept in this browser. */
  journal: string[];
  /** Counts strikes that came to nothing, so the bobber can twitch for each. */
  tugs: number;
  begin: () => void;
  exit: () => void;
  press: () => void;
  /** Put the catch away and pick the rod back up (once the guard has passed). */
  dismiss: () => void;
  release: () => void;
  tick: (dt: number) => void;
}

function readJournal(): string[] {
  try { return JSON.parse(window.localStorage.getItem(JOURNAL_KEY) ?? '[]') as string[]; } catch { return []; }
}

export const useFishing = create<FishingState>((set, get) => ({
  status: 'idle',
  clock: 0,
  since: 0,
  distance: 0,
  species: null,
  plan: null,
  fight: null,
  reeling: false,
  fish: null,
  fresh: false,
  lost: null,
  journal: [],
  tugs: 0,

  begin: () => set({ status: 'ready', fish: null, fight: null, plan: null, lost: null, reeling: false, journal: typeof window === 'undefined' ? [] : readJournal() }),
  exit: () => set({ status: 'idle', fish: null, fight: null, plan: null, lost: null, reeling: false }),

  press: () => {
    const s = get();
    if (s.status === 'caught') {
      // The first press only puts the catch away; the next one casts.
      get().dismiss();
    } else if (s.status === 'ready') {
      set({ status: 'winding', since: s.clock, fish: null });
    } else if (s.status === 'waiting' && s.plan) {
      const result = strike(s.plan, s.clock - s.since);
      if (result === 'hooked') set({ status: 'hooked', fight: startFight(), reeling: true });
      else if (result === 'spooked') set({ status: 'lost', lost: 'spooked', since: s.clock });
      else set({ tugs: s.tugs + 1 });
    } else if (s.status === 'hooked') {
      set({ reeling: true });
    }
  },

  dismiss: () => {
    const s = get();
    if (s.status !== 'caught' || s.clock - s.since < CATCH_GUARD) return;
    set({ status: 'ready', fish: null, fight: null });
  },

  release: () => {
    const s = get();
    if (s.status === 'winding') {
      const power = castPower(s.clock - s.since);
      if (power < MIN_CAST) { set({ status: 'lost', lost: 'flop', since: s.clock }); return; }
      set({ status: 'flying', since: s.clock, distance: power, species: pickSpecies(power), plan: planBite() });
    } else if (s.status === 'hooked') {
      set({ reeling: false });
    }
  },

  tick: (dt) => {
    const s = get();
    const clock = s.clock + dt;
    if (s.status === 'flying' && clock - s.since >= FLIGHT) {
      set({ clock, status: 'waiting', since: clock });
    } else if (s.status === 'waiting' && s.plan && clock - s.since > s.plan.bite + BITE_WINDOW) {
      set({ clock, status: 'lost', lost: 'stolen', since: clock });
    } else if (s.status === 'hooked' && s.fight && s.species) {
      const fight = stepFight(s.fight, s.species, s.reeling, dt);
      if (fight.outcome === 'landed') {
        const fish = rollFish(s.species);
        const journal = s.journal.includes(fish.species.id) ? s.journal : [...s.journal, fish.species.id];
        try { window.localStorage.setItem(JOURNAL_KEY, JSON.stringify(journal)); } catch { /* private mode */ }
        set({ clock, status: 'caught', since: clock, fish, fresh: !s.journal.includes(fish.species.id), fight, reeling: false, journal });
      } else if (fight.outcome) {
        set({ clock, status: 'lost', lost: fight.outcome, fight, since: clock, reeling: false });
      } else set({ clock, fight });
    } else if (s.status === 'lost' && clock - s.since >= LOST_BEAT) {
      // A spooked fish swims off, but the bobber is still out: another will come.
      if (s.lost === 'spooked') set({ clock, status: 'waiting', since: clock, plan: planBite(), lost: null });
      else set({ clock, status: 'ready', lost: null, fight: null });
    } else set({ clock });
  },
}));

/** Seconds since the bobber landed, while waiting. */
export function waitTime(s: Pick<FishingState, 'status' | 'clock' | 'since'>): number {
  return s.status === 'waiting' ? s.clock - s.since : 0;
}

export const FLIGHT_SECONDS = FLIGHT;

// Development only: a handle for scripts that check the pond's views.
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
  (window as unknown as { __fishing?: typeof useFishing }).__fishing = useFishing;
}
