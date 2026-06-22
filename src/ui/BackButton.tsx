'use client';
import { useExperience } from '@/state/experienceStore';

export function BackButton() {
  const phase = useExperience((s) => s.phase);
  const back = useExperience((s) => s.back);
  const show = phase === 'PROJECT_FOCUS' || phase === 'CHESS_FOCUS' || phase === 'CHESS_ARCHIVE';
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
