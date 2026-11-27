import { CHESS, POND, TRACK_START, TRACK_LENGTH } from './worldLayout';
import { groundHeight, EYE_HEIGHT } from './player/terrain';

// Fixed camera poses for the moments the player sits down at something.
//
// This file used to hold the whole navigation system — flight paths between
// project tables, an overview shot, an intro establishing shot. First person
// replaced all of that: while walking, the camera *is* the player. Only the
// seated framings survive.

/** [camX, camY, camZ, targetX, targetY, targetZ] */
export type Pose = [number, number, number, number, number, number];

/** Height of a tabletop above its patch of ground. Matches Table.tsx. */
const TABLE_TOP = 1.0;

/** How far back and up a seated camera sits from what it is looking at. */
const SEAT_BACK = 1.6;
const SEAT_UP = 1.45;

const chessTargetY = groundHeight(CHESS.x, CHESS.z) + TABLE_TOP + 0.05;

/**
 * Framed from the player's own side of the board.
 *
 * This used to follow the side *on move*, back when the board was a shared
 * community game with no seat of your own. In a match against the engine you
 * have a colour, and the camera swinging to the far side every time the engine
 * thought would be seasickness rather than framing.
 */
export function chessPose(playerColor: 'w' | 'b'): Pose {
  // White's pieces face -Z, so White sits on the +Z side of the board.
  const dir = playerColor === 'w' ? 1 : -1;
  return [
    CHESS.x,
    chessTargetY + SEAT_UP,
    CHESS.z + SEAT_BACK * dir,
    CHESS.x,
    chessTargetY,
    CHESS.z,
  ];
}

export const POND_POSE: Pose = (() => {
  const y = groundHeight(POND.x, POND.z);
  return [POND.x, y + 2.5, POND.z + 4.2, POND.x, y - 0.2, POND.z];
})();

/** Yaw that faces straight down the track (+X).
 *
 *  three.js forward is (-sin yaw, 0, -cos yaw), so +X needs yaw = -PI/2. */
export const TRACK_YAW = -Math.PI / 2;

/** Where the runner's eyes are at `progress` (0…1) along the course.
 *
 *  The sprint is run in first person: you feel speed from inside your own head,
 *  not from a camera watching you, and the wind and bob only read as effort if
 *  they are happening to *you*. */
export function trackEye(progress: number): { x: number; y: number; z: number } {
  const t = Math.min(1, Math.max(0, progress));
  const x = TRACK_START.x + TRACK_LENGTH * t;
  return {
    x,
    y: groundHeight(x, TRACK_START.z) + EYE_HEIGHT,
    z: TRACK_START.z,
  };
}
