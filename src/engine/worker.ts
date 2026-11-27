/// <reference lib="webworker" />
//
// The engine, off the main thread.
//
// The *whole search* runs here, not just the network. Keeping MCTS on the main
// thread and messaging the worker per evaluation would mean hundreds of
// round-trips per move; keeping MCTS on the main thread without a worker would
// freeze the scene while the engine thinks. So the worker takes a position and
// a difficulty and hands back a move.
//
// There is deliberately almost no logic in this file. Everything it does that
// could be wrong lives in the pure modules next door, which are unit-tested;
// this is the adapter that gives them an ONNX session and a message port.

import * as ort from 'onnxruntime-web';
import { search } from './mcts';
import { LEVELS, pickMove, isLevelId, type LevelId } from './levels';
import { heuristicNet } from './heuristicNet';
import { PLANES } from './encode';
import { POLICY_SIZE } from './policy';
import type { Evaluation, NetFn, NetKind } from './types';
import { asset } from '@/lib/asset';

const MODEL_URL = asset('/models/chess-policy-value.onnx');

// Served from our own origin by scripts/copy-ort-wasm.mjs.
ort.env.wasm.wasmPaths = asset('/ort/');
// Multi-threading needs cross-origin isolation (COOP/COEP headers), which this
// site does not set — asking for threads without it makes ORT fail to start
// rather than fall back. One thread it is.
ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';

export interface MoveRequest {
  id: number;
  type: 'move';
  fen: string;
  level: LevelId;
}
export interface CancelRequest {
  id: number;
  type: 'cancel';
}
export type EngineRequest = MoveRequest | CancelRequest;

export interface MoveResponse {
  id: number;
  type: 'move';
  uci: string;
  /** Which brain answered, so a missing model is visible rather than silent. */
  kind: NetKind;
  /** Simulations actually run. */
  sims: number;
  /** Root evaluation from the mover's perspective. */
  value: number;
}
export interface ErrorResponse {
  id: number;
  type: 'error';
  message: string;
}
export type EngineResponse = MoveResponse | ErrorResponse;

// --- the net ---------------------------------------------------------------

let netPromise: Promise<{ net: NetFn; kind: NetKind }> | null = null;

function loadNet(): Promise<{ net: NetFn; kind: NetKind }> {
  netPromise ??= createSession()
    .then((net) => ({ net, kind: 'neural' as const }))
    .catch((err) => {
      // Absent model, 404, unsupported WASM, corrupt file — all the same to the
      // player, who should get a game rather than an error. The heuristic net
      // satisfies the identical NetFn contract, so the search is unchanged.
      console.warn('[engine] falling back to the heuristic net:', err);
      return { net: heuristicNet, kind: 'heuristic' as const };
    });
  return netPromise;
}

async function createSession(): Promise<NetFn> {
  // Fetch first: InferenceSession.create on a missing URL reports an opaque
  // WASM error, while a 404 here is obvious and fast.
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`${MODEL_URL} → HTTP ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());

  const session = await ort.InferenceSession.create(bytes, {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all',
  });

  const inputName = session.inputNames[0];
  const policyName = pickOutput(session.outputNames, 'policy', 0);
  const valueName = pickOutput(session.outputNames, 'value', 1);

  return async (planes: Float32Array): Promise<Evaluation> => {
    const tensor = new ort.Tensor('float32', planes, [1, PLANES, 8, 8]);
    const out = await session.run({ [inputName]: tensor });

    const policyData = out[policyName].data as Float32Array;
    const valueData = out[valueName].data as Float32Array;

    // Guard the contract rather than trusting the file: a model exported with
    // the wrong head sizes would otherwise produce silent nonsense.
    if (policyData.length !== POLICY_SIZE) {
      throw new Error(
        `policy head is ${policyData.length}, expected ${POLICY_SIZE}`,
      );
    }
    return { policy: policyData, value: valueData[0] };
  };
}

/** Find an output by name, falling back to position for a differently-named export. */
function pickOutput(names: readonly string[], want: string, index: number): string {
  return names.find((n) => n.toLowerCase().includes(want)) ?? names[index];
}

// --- message loop ----------------------------------------------------------

let current: AbortController | null = null;

self.onmessage = async (e: MessageEvent<EngineRequest>) => {
  const msg = e.data;

  if (msg.type === 'cancel') {
    current?.abort();
    return;
  }
  if (msg.type !== 'move') return;

  // One search at a time: a new request supersedes whatever is running, which
  // is what happens when the player abandons a match mid-think.
  current?.abort();
  const ctrl = new AbortController();
  current = ctrl;

  try {
    if (!isLevelId(msg.level)) throw new Error(`unknown level: ${msg.level}`);
    const level = LEVELS[msg.level];
    const { net, kind } = await loadNet();

    const result = await search(msg.fen, net, {
      sims: level.sims,
      signal: ctrl.signal,
    });

    const uci = pickMove(
      result.moves.map((m) => m.uci),
      result.visits,
      level.temperature,
    );

    respond({
      id: msg.id,
      type: 'move',
      uci,
      kind,
      sims: result.sims,
      value: result.value,
    });
  } catch (err) {
    respond({
      id: msg.id,
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    });
  } finally {
    if (current === ctrl) current = null;
  }
};

function respond(msg: EngineResponse) {
  (self as unknown as Worker).postMessage(msg);
}
