'use client';
import { useEffect } from 'react';
import { useExperience, isFocused } from '@/state/experienceStore';
import { CloseIcon } from './icons';

/**
 * Stand up from whatever you are at. Escape does the same: the browser already
 * uses it to release the mouse, so it is the key people reach for anyway.
 */
export function BackButton() {
  const phase = useExperience((s) => s.phase);
  const back = useExperience((s) => s.back);
  const show = isFocused(phase);

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, back]);

  if (!show) return null;

  return (
    <div className="w-corner w-corner-right">
      <span className="w-key" data-tone="dark">Esc</span>
      <button type="button" onClick={back} className="w-hexbtn" data-tone="dark" aria-label="Leave" title="Leave">
        <CloseIcon size={20} />
      </button>
    </div>
  );
}
