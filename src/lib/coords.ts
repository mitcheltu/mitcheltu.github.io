export type Square = string; // 'a1'..'h8'
export interface Vec3 { x: number; y: number; z: number; }

const FILES = 'abcdefgh';
const HALF = 3.5;

export function isSquare(s: string): s is Square {
  return s.length === 2 && FILES.includes(s[0]) && s[1] >= '1' && s[1] <= '8';
}

export function fileOf(sq: Square): number { return FILES.indexOf(sq[0]); }
export function rankOf(sq: Square): number { return Number(sq[1]) - 1; }

export function squareToWorld(sq: Square): Vec3 {
  if (!isSquare(sq)) throw new Error(`invalid square: ${sq}`);
  // File axis is mirrored (a-file at +x) so the board reads correctly from the
  // player's camera, which looks toward +z (where world +x is screen-left).
  return { x: HALF - fileOf(sq), y: 0, z: rankOf(sq) - HALF };
}

export function worldToSquare(x: number, z: number): Square {
  const f = Math.round(HALF - x);
  const r = Math.round(z + HALF);
  const sq = `${FILES[f]}${r + 1}`;
  if (!isSquare(sq)) throw new Error(`world out of board: ${x},${z}`);
  return sq;
}
