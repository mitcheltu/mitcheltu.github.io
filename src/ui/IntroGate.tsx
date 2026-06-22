'use client';
import { useExperience } from '@/state/experienceStore';

// Full-screen click target shown only on the INTRO establishing shot; a click
// anywhere advances to the White's-side view and reveals the opening selector.
export function IntroGate() {
  const phase = useExperience((s) => s.phase);
  const enter = useExperience((s) => s.enter);
  if (phase !== 'INTRO') return null;
  return (
    <button
      onClick={enter}
      aria-label="Enter the board"
      className="fixed inset-0 z-10 flex items-end justify-center pb-20 text-white/80"
    >
      <span className="animate-pulse rounded-full bg-black/40 px-5 py-2 text-sm tracking-wide backdrop-blur">
        Click to enter
      </span>
    </button>
  );
}
