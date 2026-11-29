'use client';
import { WorldActivity } from '@/scene/WorldActivity';
import { useEffect } from 'react';
import { Stage } from '@/scene/Stage';
import { WorldGate } from '@/ui/WorldGate';
import { Controls, Reticle } from '@/ui/Reticle';
import { MailHUD } from '@/ui/MailHUD';
import { monoFont, pixelFont, sansFont } from '@/ui/hero/fonts';
import { useDoor } from '@/state/doorStore';
import { FishingHUD } from '@/ui/FishingHUD';
import { DashHUD } from '@/ui/DashHUD';
import { WindOverlay } from '@/ui/WindOverlay';
import { ChessDarkness } from '@/ui/chess/ChessDarkness';
import { ChessIntro } from '@/ui/chess/ChessIntro';
import { ChessMatch } from '@/ui/chess/ChessMatch';
import { BackButton } from '@/ui/BackButton';
import { VineReveal } from '@/portal/VineReveal';
import { WorldNav } from '@/ui/WorldNav';
import { startPathReporting } from '@/state/wornPathsClient';
import { useExperience } from '@/state/experienceStore';

/** Shared scene, lazily mounted inside the desktop or on the standalone route. */
export default function WorldExperience({ embedded = false, active = true }: { embedded?: boolean; active?: boolean }) {
  const reset = useExperience((s) => s.reset);

  useEffect(() => {
    // The world is a fixed full-bleed canvas; the landing page scrolls. The
    // attribute lets globals.css tell them apart without a second stylesheet.
    if (embedded) return;
    document.body.dataset.route = 'world';
    return () => {
      delete document.body.dataset.route;
    };
  }, [embedded]);

  // Send accumulated footsteps periodically and on the way out.
  useEffect(() => startPathReporting(), []);

  // Always arrive at the gate, even on a client-side navigation back here.
  useEffect(() => {
    reset();
    useDoor.getState().close();
    if (embedded || new URLSearchParams(window.location.search).get('entry') === 'portal') useExperience.getState().enter();
  }, [reset, embedded]);

  return (
    <WorldActivity.Provider value={{ active, embedded }}>
      <div className={`w-ui ${pixelFont.variable} ${monoFont.variable} ${sansFont.variable}`}>
      <Stage embedded={embedded} active={active} />
      {!embedded && <WorldGate />}
      <Reticle />
      <Controls />
      {!embedded && <WorldNav />}
      <FishingHUD />
      <WindOverlay />
      <DashHUD />
      <ChessDarkness />
      <ChessIntro />
      <ChessMatch />
      <MailHUD />
      <BackButton />
      {!embedded && <VineReveal />}
      </div>
    </WorldActivity.Provider>
  );
}
