# Models

`chess-policy-value.onnx` is the chess engine's network (see `src/engine/worker.ts`).

The world itself has no model files: trees, grass, rocks, the table, the board and the
pieces are built from low-poly primitives in `src/scene/lowPoly.ts` and friends.
