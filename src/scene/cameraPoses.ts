export type Pose = [number, number, number, number, number, number];

// Tabletop height we frame project tables around.
const TABLE_TOP_Y = 0.6;
// Camera offset from a focused table (in front +Z and above), pre-rotation.
const FOCUS_OFFSET = { x: 0, y: 1.1, z: 2.0 };

export const INTRO_POSE: Pose = [11, 7, 13, 0, 0.5, 0];
export const OVERVIEW_POSE: Pose = [0, 9, 8.5, 0, 0.3, 0];
export const CHESS_POSE: Pose = [0, 3.2, 5.2, 0, 0.4, 3]; // chess station sits at z=+3

export function focusPoseForTable(
  position: [number, number, number],
  rotationY = 0,
): Pose {
  const [tx, , tz] = position;
  const cos = Math.cos(rotationY);
  const sin = Math.sin(rotationY);
  // Rotate the (x,z) offset around Y so the camera frames the table's facing.
  const ox = FOCUS_OFFSET.x * cos + FOCUS_OFFSET.z * sin;
  const oz = -FOCUS_OFFSET.x * sin + FOCUS_OFFSET.z * cos;
  return [tx + ox, TABLE_TOP_Y + FOCUS_OFFSET.y, tz + oz, tx, TABLE_TOP_Y, tz];
}
