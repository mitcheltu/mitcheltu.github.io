'use client';
import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Mountains } from './Mountains';
import { RenderBudget } from './RenderBudget';
import { LanternPaths } from './LanternPaths';
import { Scenery } from './Scenery';
import { Pond } from './Pond';
import { Trees } from './Trees';
import { ChessStation } from './ChessStation';
import { Stadium } from './Stadium';
import { Door } from './Door';
import { Mailbox } from './Mailbox';
import { StartLine } from './StartLine';
import { Beacons } from './Beacons';
import { Player } from './player/Player';
import { SeatedCamera } from './SeatedCamera';
import { ForestFloor } from './ForestFloor';

declare global {
  interface Window { __worldReady?: boolean }
}

/** Tells the page the world has drawn a few frames, so a cover (the portal's vines) can lift. */
function WorldReady() {
  const frames = useRef(0);
  useFrame(() => {
    if (++frames.current !== 4) return;
    window.__worldReady = true;
    window.dispatchEvent(new Event('world:ready'));
  });
  useEffect(() => () => { window.__worldReady = false; }, []);
  return null;
}

export function Scene() {
  return (
    <>
      {/* Sky, light, the island and the water. */}
      <Scenery />
      <Html fullscreen style={{ pointerEvents: 'none' }}><div className="world-arrival" /></Html>

      <Mountains />
      <Trees />
      <ForestFloor />
      <ChessStation />
      <Pond />
      <Stadium />
      <Mailbox />
      <StartLine />
      <Beacons />
      <LanternPaths />
      <RenderBudget />
      <WorldReady />

      {/* Player drives the camera while walking; SeatedCamera takes it over
          while the player is sat at something. Exactly one is active at a time,
          keyed off the phase. */}
      <Player />
      <SeatedCamera />
      {/* After the cameras: the doorway's view is drawn from where they have just put the eye. */}
      <Door />
    </>
  );
}
