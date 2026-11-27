import { useGLTF } from '@react-three/drei';

// Registers Draco + KTX2 decoders once for all useGLTF calls.
useGLTF.setDecoderPath?.('https://www.gstatic.com/draco/v1/decoders/');

export const MODEL = {
  table: '/models/stylized_low-poly_wood_table.glb',
  board: '/models/board.glb',
  pawn: '/models/pawn.glb',
  knight: '/models/knight.glb',
  bishop: '/models/bishop.glb',
  rook: '/models/rook.glb',
  queen: '/models/queen.glb',
  king: '/models/king.glb',
} as const;
