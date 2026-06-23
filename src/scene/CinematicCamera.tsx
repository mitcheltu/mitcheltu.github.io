'use client';
import { useEffect, useRef } from 'react';
import { CameraControls } from '@react-three/drei';
import CameraControlsImpl from 'camera-controls';
import { useExperience } from '@/state/experienceStore';
import { useChessStore } from '@/state/chessStore';
import { getProject } from '@/data/projects';
import { sideToMove, START_FEN } from '@/lib/chessGame';
import { INTRO_POSE, OVERVIEW_POSE, chessPose, focusPoseForTable } from './cameraPoses';

export function CinematicCamera() {
  const controls = useRef<CameraControls>(null);
  const phase = useExperience((s) => s.phase);
  const selectedProjectId = useExperience((s) => s.selectedProjectId);
  const chessFen = useChessStore((s) => s.game?.fen ?? START_FEN);
  const didIntro = useRef(false);

  // Lock out all user camera input — director-controlled only.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const NONE = CameraControlsImpl.ACTION.NONE;
    c.mouseButtons.left = NONE;
    c.mouseButtons.middle = NONE;
    c.mouseButtons.right = NONE;
    c.mouseButtons.wheel = NONE;
    c.touches.one = NONE;
    c.touches.two = NONE;
    c.touches.three = NONE;
    c.smoothTime = 0.6;
  }, []);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    if (phase === 'INTRO') {
      c.setLookAt(...INTRO_POSE, didIntro.current);
      didIntro.current = true;
    } else if (phase === 'PROJECT_FOCUS' && selectedProjectId) {
      const { table } = getProject(selectedProjectId);
      c.setLookAt(...focusPoseForTable(table.position, table.rotationY ?? 0), true);
    } else if (phase === 'CHESS_FOCUS' || phase === 'CHESS_ARCHIVE') {
      c.setLookAt(...chessPose(sideToMove(chessFen)), true);
    } else {
      c.setLookAt(...OVERVIEW_POSE, true); // OVERVIEW
    }
  }, [phase, selectedProjectId, chessFen]);

  return <CameraControls ref={controls} makeDefault />;
}
