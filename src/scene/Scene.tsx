'use client';
import { Mountains } from './Mountains';
import { RenderBudget } from './RenderBudget';
import { NightAtmosphere } from './NightAtmosphere';
import { LanternPaths } from './LanternPaths';
import { Html } from '@react-three/drei';
import { Scenery } from './Scenery';
import { Pond } from './Pond';
import { Trees } from './Trees';
import { ChessStation } from './ChessStation';
import { Track } from './Track';
import { Player } from './player/Player';
import { SeatedCamera } from './SeatedCamera';
import { ForestFloor } from './ForestFloor';

export function Scene() {
  return (
    <>
      <Scenery />
      <Html fullscreen style={{ pointerEvents: 'none' }}><div className="world-arrival" /></Html>
      <ambientLight intensity={0.12} />
      <directionalLight
        position={[-25, 65, 15]}
        color="#9cbbef"
        intensity={0.65}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-normalBias={0.04}
        shadow-bias={-0.0001}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-camera-near={0.5}
        shadow-camera-far={300}
      />

      <Mountains />
      <Trees />
      <ForestFloor />
      <ChessStation />
      <Pond />
      <Track />
      <LanternPaths />
      <NightAtmosphere />
      <RenderBudget />

      {/* Player drives the camera while walking; SeatedCamera takes it over
          while the player is sat at something. Exactly one is active at a time,
          keyed off the phase. */}
      <Player />
      <SeatedCamera />


    </>
  );
}
