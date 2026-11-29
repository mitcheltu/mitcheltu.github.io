'use client';
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { HomeIcon } from './icons';

const subscribe = (fn: () => void) => {
  document.addEventListener('pointerlockchange', fn);
  return () => document.removeEventListener('pointerlockchange', fn);
};
const locked = () => Boolean(document.pointerLockElement);

/** True while the world has the mouse. */
export function usePointerLocked() {
  return useSyncExternalStore(subscribe, locked, () => false);
}

/**
 * The way back to the site, always in the corner. While the world has the
 * mouse it dims and shows Esc, which is how you get the mouse back to click it.
 */
export function WorldNav() {
  const isLocked = usePointerLocked();
  return (
    <div className="w-corner w-corner-left w-home" data-locked={isLocked}>
      <Link href="/" className="w-hexbtn" aria-label="Back to the site" title="Back to the site">
        <HomeIcon size={22} />
      </Link>
      {isLocked && <span className="w-key" data-tone="dark">Esc</span>}
    </div>
  );
}
