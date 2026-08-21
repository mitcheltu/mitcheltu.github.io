import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const requestMove = vi.fn();
const cancelMove = vi.fn();
const disposeEngine = vi.fn();

vi.mock('@/engine/engineClient', () => ({
  requestMove: (...a: unknown[]) => requestMove(...a),
  cancelMove: () => cancelMove(),
  disposeEngine: () => disposeEngine(),
}));

import { useMatch } from './matchStore';
import { START_FEN, sideToMove } from '@/lib/chessGame';

function reply(uci: string) {
  requestMove.mockResolvedValueOnce({ uci, kind: 'heuristic', sims: 8, value: 0 });
}

/**
 * Run timers and drain microtasks. Long enough to cover the engine's opening
 * beat, so a test never has to know the exact delay.
 */
const flush = () => vi.advanceTimersByTimeAsync(700);

describe('matchStore', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // mockReset, not mockClear: queued mockResolvedValueOnce replies survive a
    // clear, and a leftover reply from one test becomes an illegal move in the
    // next.
    requestMove.mockReset();
    cancelMove.mockClear();
    disposeEngine.mockClear();
    useMatch.getState().abandon();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts in setup with no game', () => {
    expect(useMatch.getState().stage).toBe('SETUP');
    expect(useMatch.getState().moves).toEqual([]);
  });

  it('begins a game as White without asking the engine to move', async () => {
    useMatch.getState().begin('w', 'club');
    await flush();
    const s = useMatch.getState();
    expect(s.stage).toBe('PLAYING');
    expect(s.playerColor).toBe('w');
    expect(s.fen).toBe(START_FEN);
    expect(requestMove).not.toHaveBeenCalled();
  });

  it('lets the engine open when the player takes Black', async () => {
    reply('e2e4');
    useMatch.getState().begin('b', 'casual');
    await flush();
    await flush();
    expect(requestMove).toHaveBeenCalledWith(START_FEN, 'casual');
    expect(useMatch.getState().moves).toEqual(['e2e4']);
    expect(sideToMove(useMatch.getState().fen)).toBe('b');
  });

  it('records the player move then the engine reply', async () => {
    useMatch.getState().begin('w', 'club');
    await flush();
    reply('e7e5');
    await useMatch.getState().playerMove('e2e4');
    await flush();
    expect(useMatch.getState().moves).toEqual(['e2e4', 'e7e5']);
    expect(sideToMove(useMatch.getState().fen)).toBe('w');
  });

  it('refuses an illegal player move and keeps the position', async () => {
    useMatch.getState().begin('w', 'club');
    await flush();
    await useMatch.getState().playerMove('e2e7');
    expect(useMatch.getState().fen).toBe(START_FEN);
    expect(useMatch.getState().moves).toEqual([]);
    expect(requestMove).not.toHaveBeenCalled();
  });

  it('refuses a move when it is not the player turn', async () => {
    useMatch.getState().begin('w', 'club');
    await flush();
    // Never resolves — the engine is left thinking. Not awaited, because
    // playerMove only settles once the engine has replied.
    requestMove.mockReturnValueOnce(new Promise(() => {}));
    void useMatch.getState().playerMove('e2e4');
    await flush();
    expect(useMatch.getState().thinking).toBe(true);

    await useMatch.getState().playerMove('d2d4');
    expect(useMatch.getState().moves).toEqual(['e2e4']);
  });

  it('ends as a win when the player delivers mate', async () => {
    useMatch.getState().begin('w', 'club');
    await flush();
    // Scholar's mate, with the engine obligingly walking into it.
    reply('e7e5');
    await useMatch.getState().playerMove('e2e4');
    await flush();
    reply('b8c6');
    await useMatch.getState().playerMove('f1c4');
    await flush();
    reply('g8f6');
    await useMatch.getState().playerMove('d1h5');
    await flush();
    await useMatch.getState().playerMove('h5f7');
    await flush();

    const s = useMatch.getState();
    expect(s.stage).toBe('OVER');
    expect(s.result).toBe('win');
    expect(s.canSubmit).toBe(true);
  });

  it('ends as a loss when the engine mates the player', async () => {
    // The same scholar's mate, from the other side: the player takes Black and
    // walks into it.
    reply('e2e4');
    useMatch.getState().begin('b', 'club');
    await flush();
    await flush();
    reply('f1c4');
    await useMatch.getState().playerMove('e7e5');
    await flush();
    reply('d1h5');
    await useMatch.getState().playerMove('b8c6');
    await flush();
    reply('h5f7');
    await useMatch.getState().playerMove('g8f6');
    await flush();

    const s = useMatch.getState();
    expect(s.stage).toBe('OVER');
    expect(s.result).toBe('loss');
    expect(s.canSubmit).toBe(false);
  });

  it('cancels the engine and submits nothing when abandoned', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    useMatch.getState().begin('w', 'master');
    await flush();
    useMatch.getState().abandon();
    expect(cancelMove).toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(useMatch.getState().stage).toBe('SETUP');
    fetchSpy.mockRestore();
  });

  it('submits the whole move list as the evidence for a win', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );

    useMatch.getState().begin('w', 'master');
    await flush();
    reply('e7e5');
    await useMatch.getState().playerMove('e2e4');
    await flush();
    reply('b8c6');
    await useMatch.getState().playerMove('f1c4');
    await flush();
    reply('g8f6');
    await useMatch.getState().playerMove('d1h5');
    await flush();
    await useMatch.getState().playerMove('h5f7');
    await flush();

    await useMatch.getState().submit('Mitchel');

    expect(fetchSpy).toHaveBeenCalledOnce();
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/leaderboard/beat-the-engine');
    const body = JSON.parse((init as RequestInit).body as string);
    expect(body.name).toBe('Mitchel');
    expect(body.score).toBe(3); // master
    expect(body.meta.engineColor).toBe('b');
    expect(body.meta.moves).toEqual([
      'e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7',
    ]);
    expect(useMatch.getState().submitted).toBe(true);
    fetchSpy.mockRestore();
  });

  it('refuses to submit a game that was not won', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    useMatch.getState().begin('w', 'club');
    await flush();
    await useMatch.getState().submit('Nobody');
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('reports a rejected submission', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: false, reason: 'Pick another name.' }), {
        status: 400,
      }),
    );

    useMatch.getState().begin('w', 'casual');
    await flush();
    reply('e7e5');
    await useMatch.getState().playerMove('e2e4');
    await flush();
    reply('b8c6');
    await useMatch.getState().playerMove('f1c4');
    await flush();
    reply('g8f6');
    await useMatch.getState().playerMove('d1h5');
    await flush();
    await useMatch.getState().playerMove('h5f7');
    await flush();

    await useMatch.getState().submit('rude');
    expect(useMatch.getState().error).toBe('Pick another name.');
    expect(useMatch.getState().submitted).toBe(false);
    fetchSpy.mockRestore();
  });

  it('surfaces an engine failure instead of hanging', async () => {
    useMatch.getState().begin('w', 'club');
    await flush();
    requestMove.mockRejectedValueOnce(new Error('boom'));
    await useMatch.getState().playerMove('e2e4');
    await flush();
    expect(useMatch.getState().error).toMatch(/engine/i);
    expect(useMatch.getState().thinking).toBe(false);
  });

  it('ignores a cancelled search rather than reporting it as an error', async () => {
    useMatch.getState().begin('w', 'club');
    await flush();
    requestMove.mockRejectedValueOnce(new Error('cancelled'));
    await useMatch.getState().playerMove('e2e4');
    await flush();
    expect(useMatch.getState().error).toBeNull();
  });
});
