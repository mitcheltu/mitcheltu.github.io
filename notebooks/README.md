# Notebooks

## `train-chess-policy-value.ipynb`

Trains the policy-value network the chess board in the garden world plays with, and exports it
for `onnxruntime-web`. Implements §11 of
[`docs/specs/2026-08-20-chess-policy-value-engine-design.md`](../docs/specs/2026-08-20-chess-policy-value-engine-design.md).

**Where it runs:** Kaggle, with a GPU accelerator and the
[`arevel/chess-games`](https://www.kaggle.com/datasets/arevel/chess-games) dataset added as an
input. It reads from `/kaggle/input` and writes to `/kaggle/working`, and is restartable —
every expensive stage is skipped if its output already exists, and training checkpoints every
500 steps, so a session killed by the 12-hour cap resumes on the next run.

Expect ~15 minutes to parse and pack the games and ~1 hour to train, producing a **~10.5 MB**
fp32 model (or ~3 MB if int8 clears the agreement check).

**What it produces:**

| Output | Destination |
|---|---|
| `chess-policy-value.onnx` | `public/models/` — `worker.ts` fetches it from `/models/` |
| `chess-fixtures.json` | `src/engine/` — asserted by `fixtures.test.ts` |
| `chess-policy-value-fp32.onnx` | keep as a fallback artifact if int8 plays worse |

Nothing in the site needs to change when the model lands: `engineClient` falls back to
`heuristicNet` when the `.onnx` is missing, so dropping the file into `public/models/` is the
whole deployment.

### The encoding contract

Section 4 of the notebook is the Python half of a contract whose other half is
`src/engine/encode.ts` and `src/engine/policy.ts`. If they disagree, the engine loads
happily and plays legal but senseless moves — nothing throws. Section 11 emits
`chess-fixtures.json` from the same functions that build every training label, and
`src/engine/fixtures.test.ts` asserts the TypeScript side reproduces it exactly.

**If you change the encoding on either side, change it on both, re-run section 11, and commit
the regenerated fixtures.**
