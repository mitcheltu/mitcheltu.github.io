import { useGLTF } from '@react-three/drei';
import { asset } from '@/lib/asset';

// Registers Draco + KTX2 decoders once for all useGLTF calls.
useGLTF.setDecoderPath?.('https://www.gstatic.com/draco/v1/decoders/');

export const MODEL = {
  table: asset('/models/stylized_low-poly_wood_table.glb'),
  board: asset('/models/board.glb'),
  pawn: asset('/models/pawn.glb'),
  knight: asset('/models/knight.glb'),
  bishop: asset('/models/bishop.glb'),
  rook: asset('/models/rook.glb'),
  queen: asset('/models/queen.glb'),
  king: asset('/models/king.glb'),
} as const;
