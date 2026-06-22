'use client';
import { useExperience } from '@/state/experienceStore';

// Returns from a selected opening back to the White's-side selector view.
export function BackButton() {
  const phase = useExperience((s) => s.phase);
  const back = useExperience((s) => s.back);
  const show =
    phase === 'OPENING_SELECTED' || phase === 'PLAYING_OPENING' || phase === 'PROJECT_REVEALED';
  if (!show) return null;
  return (
    <button
      onClick={back}
      className="fixed left-6 top-6 z-20 rounded-lg bg-black/50 px-4 py-2 text-white backdrop-blur hover:bg-black/70"
    >
      ← Back
    </button>
  );
}
