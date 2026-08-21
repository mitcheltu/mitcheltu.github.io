// PUCT Monte Carlo tree search, as in AlphaZero.
//
// Pure with respect to everything expensive: it takes a `NetFn` and the chess
// rules, and touches nothing else. That is what makes it testable — see
// mcts.test.ts, which drives the whole search with stub nets and no model file.
//
// Search is sequential: one leaf evaluated at a time. The browser gives no
// batching worth the complexity, so expect a few hundred evaluations per second
// under WASM SIMD rather than the thousands a GPU would manage.
//
// See docs/specs/2026-08-20-chess-policy-value-engine-design.md §6.

import {
  legalMoves,
  applyMoveUci,
  sideToMove,
  statusOf,
  type LegalMove,
} from '@/lib/chessGame';
import { encodeFen } from './encode';
import { maskPolicy } from './policy';
import type { NetFn } from './types';
import type { Side } from './encode';

/** Exploration constant. Higher trusts the policy prior for longer. */
export const DEFAULT_C_PUCT = 1.5;

/** Simulations between yields to the event loop, so the tab stays responsive. */
const YIELD_EVERY = 16;

export interface SearchOptions {
  sims: number;
  cPuct?: number;
  signal?: AbortSignal;
}

export interface SearchResult {
  /** Most-visited move, or '' in a terminal position. */
  uci: string;
  /** The legal moves considered, in a stable order. */
  moves: LegalMove[];
  /** Visit count per entry of `moves`. */
  visits: number[];
  /** Root evaluation, from the perspective of the side to move. */
  value: number;
  /** Simulations actually run — lower than `sims` if aborted. */
  sims: number;
}

interface Node {
  fen: string;
  mover: Side;
  moves: LegalMove[];
  /** Prior probability per move. Empty until expanded. */
  priors: number[];
  visits: Int32Array;
  /** Summed value per move, from *this* node's mover's perspective. */
  totals: Float64Array;
  children: (Node | null)[];
  /** Fixed value if the game has already ended here, else null. */
  terminal: number | null;
  expanded: boolean;
}

function makeNode(fen: string): Node {
  const moves = legalMoves(fen);
  // A position with no legal moves is over. Distinguishing checkmate from
  // stalemate needs the rules, but the *value* is all the search wants: being
  // mated is the worst outcome, a stalemate is a draw.
  let terminal: number | null = null;
  if (moves.length === 0) terminal = statusOf(fen) === 'checkmate' ? -1 : 0;

  return {
    fen,
    mover: sideToMove(fen),
    moves,
    priors: [],
    visits: new Int32Array(moves.length),
    totals: new Float64Array(moves.length),
    children: new Array(moves.length).fill(null),
    terminal,
    expanded: false,
  };
}

export async function search(
  fen: string,
  net: NetFn,
  opts: SearchOptions,
): Promise<SearchResult> {
  const cPuct = opts.cPuct ?? DEFAULT_C_PUCT;
  const root = makeNode(fen);

  if (root.moves.length === 0) {
    return { uci: '', moves: [], visits: [], value: root.terminal ?? 0, sims: 0 };
  }

  // Expanding the root up front means even an aborted search has priors to
  // fall back on, so it can always name a move.
  const rootValue = await expand(root, net);

  let ran = 0;
  for (let i = 0; i < opts.sims; i++) {
    if (opts.signal?.aborted) break;
    await simulate(root, net, cPuct);
    ran++;
    if (i % YIELD_EVERY === YIELD_EVERY - 1) await yieldToEventLoop();
  }

  const visits = Array.from(root.visits);
  // With zero completed simulations the priors are the only signal available.
  const scores = ran > 0 ? visits : root.priors;
  let best = 0;
  for (let i = 1; i < scores.length; i++) if (scores[i] > scores[best]) best = i;

  return {
    uci: root.moves[best].uci,
    moves: root.moves,
    visits,
    value: rootValue,
    sims: ran,
  };
}

/** One selection → expansion → backup pass. */
async function simulate(root: Node, net: NetFn, cPuct: number): Promise<void> {
  const path: { node: Node; action: number }[] = [];
  let node = root;
  let value: number;

  for (;;) {
    if (node.terminal !== null) {
      value = node.terminal;
      break;
    }
    if (!node.expanded) {
      value = await expand(node, net);
      break;
    }

    const action = selectAction(node, cPuct);
    path.push({ node, action });

    let child = node.children[action];
    if (!child) {
      const applied = applyMoveUci(node.fen, node.moves[action].uci);
      // applyMoveUci only fails on an illegal move, and these came from
      // legalMoves — but a null would corrupt the tree, so treat it as a draw
      // rather than crashing the engine mid-game.
      if (!applied) {
        value = 0;
        break;
      }
      child = makeNode(applied.fen);
      node.children[action] = child;
    }
    node = child;
  }

  backup(path, value);
}

/**
 * Propagate a leaf evaluation up the path it came from.
 *
 * The value arrives from the leaf mover's perspective, and the mover alternates
 * every ply, so it is negated once per level. Getting this backwards produces an
 * engine that walks into mate — hence the dedicated tests.
 */
function backup(path: { node: Node; action: number }[], value: number): void {
  let v = value;
  for (let i = path.length - 1; i >= 0; i--) {
    v = -v;
    const { node, action } = path[i];
    node.visits[action] += 1;
    node.totals[action] += v;
  }
}

function selectAction(node: Node, cPuct: number): number {
  let total = 0;
  for (let i = 0; i < node.visits.length; i++) total += node.visits[i];
  const sqrtTotal = Math.sqrt(Math.max(1, total));

  let best = 0;
  let bestScore = -Infinity;
  for (let i = 0; i < node.moves.length; i++) {
    const n = node.visits[i];
    // Unvisited edges score Q = 0, which sits between winning and losing and
    // lets the prior decide. First-play-urgency refinements are a tuning knob
    // this engine does not need at these simulation counts.
    const q = n > 0 ? node.totals[i] / n : 0;
    const u = cPuct * node.priors[i] * (sqrtTotal / (1 + n));
    const score = q + u;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

/** Evaluate a node with the net and install its priors. */
async function expand(node: Node, net: NetFn): Promise<number> {
  const { policy, value } = await net(encodeFen(node.fen));
  node.priors = maskPolicy(policy, node.moves, node.mover);
  node.expanded = true;
  // Clamp: a broken net returning NaN or ±5 would otherwise propagate through
  // every backup on the path.
  return Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
}

/** A macrotask, so the browser can paint between batches of simulations. */
function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
