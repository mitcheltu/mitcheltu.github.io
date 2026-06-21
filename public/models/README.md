# Source 3D models

Drop the raw chess set GLBs here as `*.src.glb`:
- `board.src.glb`
- `pawn.src.glb`, `knight.src.glb`, `bishop.src.glb`, `rook.src.glb`, `queen.src.glb`, `king.src.glb`

Then run `npm run models` to emit optimized `*.glb` (Draco + KTX2) alongside them.
Source set: a CC-BY / CC0 chess set (e.g. from Sketchfab/Quaternius). Confirm license before committing assets.
Until real models exist, `Pieces.tsx` falls back to primitive geometry (see that file).
