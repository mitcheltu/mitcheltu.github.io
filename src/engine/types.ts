// The seam between the search and whatever is doing the evaluating.
//
// `mcts.ts` depends on this file and on the chess rules — never on
// onnxruntime, a worker, or the DOM. Everything expensive and asynchronous
// hides behind `NetFn`, which is what lets the entire search be tested against
// a stub in Vitest: deterministic, no model file, no WASM.
//
// The ONNX session and the heuristic fallback are two implementations of this
// one type.

import type { POLICY_SIZE } from './policy';

export interface Evaluation {
  /** Raw, unnormalised logits, length {@link POLICY_SIZE}. */
  policy: Float32Array;
  /** Expected result in [-1, 1], from the perspective of the side to move. */
  value: number;
}

export type NetFn = (planes: Float32Array) => Promise<Evaluation>;

/** Which brain is answering, for display. A missing model must be visible. */
export type NetKind = 'neural' | 'heuristic';
