'use client';
import { useSyncExternalStore } from 'react';
import { useExperience } from '@/state/experienceStore';
import { MouseIcon, PlayIcon } from './icons';

const subscribe = () => () => {};
const portalEntry = () => new URLSearchParams(window.location.search).get('entry') === 'portal';

/**
 * The way in when you arrive by link rather than through the portal. The mouse
 * can only be taken on a click, so one is needed anyway: one big play button,
 * and the keys drawn rather than explained.
 */
export function WorldGate() {
  const phase = useExperience((s) => s.phase);
  const enter = useExperience((s) => s.enter);
  const skipGate = useSyncExternalStore(subscribe, portalEntry, () => true);
  if (phase !== 'GATE' || skipGate) return null;

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-[#0a0a0a]/70 backdrop-blur-sm">
      <div className="w-stack items-center">
        <button type="button" onClick={enter} className="w-hexbtn" data-size="big" aria-label="Enter the world">
          <PlayIcon size={34} />
        </button>
        <div className="w-row mt-4 text-[10px] text-[#cfcfcf]" aria-hidden="true">
          <span className="w-row gap-1"><span className="w-key">W</span><span className="w-key">A</span><span className="w-key">S</span><span className="w-key">D</span></span>
          <MouseIcon size={22} />
          <span className="w-key">⇧</span>
          <span className="w-key">E</span>
        </div>
      </div>
    </div>
  );
}
