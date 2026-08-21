// Main-thread handle on the engine worker.
//
// A thin promise wrapper over postMessage. The worker is created lazily on the
// first request — a visitor who never sits down at the board never downloads
// onnxruntime or the model.

import type { LevelId } from './levels';
import type { EngineResponse, MoveResponse } from './worker';
import type { NetKind } from './types';

export interface EngineMove {
  uci: string;
  kind: NetKind;
  sims: number;
  value: number;
}

type Pending = {
  resolve: (m: EngineMove) => void;
  reject: (e: Error) => void;
};

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, Pending>();

function ensureWorker(): Worker {
  if (worker) return worker;
  // `new URL(..., import.meta.url)` is the form Next's bundler recognises, so
  // the worker is compiled and hashed like any other chunk.
  worker = new Worker(new URL('./worker.ts', import.meta.url), {
    type: 'module',
  });

  worker.onmessage = (e: MessageEvent<EngineResponse>) => {
    const msg = e.data;
    const entry = pending.get(msg.id);
    if (!entry) return;
    pending.delete(msg.id);
    if (msg.type === 'error') entry.reject(new Error(msg.message));
    else entry.resolve(toMove(msg));
  };

  worker.onerror = (e) => {
    // The worker itself failed to start or threw fatally. Every in-flight
    // request must be settled, or the UI waits forever.
    const err = new Error(e.message || 'The engine failed to start.');
    for (const [, entry] of pending) entry.reject(err);
    pending.clear();
    worker?.terminate();
    worker = null;
  };

  return worker;
}

function toMove(msg: MoveResponse): EngineMove {
  return { uci: msg.uci, kind: msg.kind, sims: msg.sims, value: msg.value };
}

/** Ask the engine for its move in `fen`. */
export function requestMove(fen: string, level: LevelId): Promise<EngineMove> {
  const w = ensureWorker();
  const id = nextId++;
  return new Promise<EngineMove>((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ id, type: 'move', fen, level });
  });
}

/** Abandon the current search. Any in-flight promise is rejected. */
export function cancelMove(): void {
  if (!worker) return;
  worker.postMessage({ id: 0, type: 'cancel' });
  for (const [, entry] of pending) entry.reject(new Error('cancelled'));
  pending.clear();
}

/** Tear the worker down — leaving the world frees the model from memory. */
export function disposeEngine(): void {
  cancelMove();
  worker?.terminate();
  worker = null;
}
