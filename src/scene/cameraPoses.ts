import { CHESS, MAILBOX, POND, TRACK_START, TRACK_LENGTH } from './worldLayout';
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

/**
 * How far back and up a seated camera sits from the middle of the board: close
 * enough that the board, your own pieces included, fills about four fifths of
 * the screen's height (seen from about a metre at 52° down, 72° field of view).
 */
const SEAT_BACK = 0.56;
const SEAT_UP = 0.72;
const SEAT_ASIDE = 0.2;

const chessTargetY = groundHeight(CHESS.x, CHESS.z) + TABLE_TOP + 0.05;

/**
 * Framed from the player's own side of the board.
 *
 * This used to follow the side *on move*, back when the board was a shared
 * community game with no seat of your own. In a match against the engine you
 * have a colour, and the camera swinging to the far side every time the engine
 * thought would be seasickness rather than framing.
 */
export function chessPose(playerColor: 'w' | 'b', centred = false): Pose {
  // Rank 1 is at -Z (see lib/coords.ts), so White sits on the -Z side, looking
  // +Z with the a-file on the left; Black sits opposite.
  const dir = playerColor === 'w' ? -1 : 1;
  // While choosing, aim a little to the right so the board sits clear of the
  // chooser; once the game is on, the board is dead centre.
  const aside = centred ? 0 : dir * SEAT_ASIDE;
  return [
    CHESS.x + aside,
    chessTargetY + SEAT_UP,
    CHESS.z + SEAT_BACK * dir,
    CHESS.x + aside,
    chessTargetY,
    CHESS.z,
  ];
}

export const POND_POSE: Pose = (() => {
  const y = groundHeight(POND.x, POND.z);
  return [POND.x, y + 2.8, POND.z + 5, POND.x, y - 0.2, POND.z];
})();

/** Stood at the mailbox, looking down at the slot. */
export const MAIL_POSE: Pose = (() => {
  const y = groundHeight(MAILBOX.x, MAILBOX.z);
  // The box is turned half a radian; stand in front of its slot.
  return [MAILBOX.x + Math.sin(0.5) * 1.5, y + 1.75, MAILBOX.z + Math.cos(0.5) * 1.5, MAILBOX.x, y + 1.15, MAILBOX.z];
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
