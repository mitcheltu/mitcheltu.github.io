import { describe, it, expect, beforeEach } from 'vitest';
import { useChessStore } from './chessStore';

const s = () => useChessStore.getState();

describe('chessStore', () => {
  beforeEach(() => useChessStore.setState({ game: null, error: null, movedThisLoad: false, pending: null }));

  it('starts empty', () => {
    expect(s().game).toBeNull();
    expect(s().pending).toBeNull();
  });
  it('setPending records and clears a pending move', () => {
    s().setPending({ from: 'e2', to: 'e4', uci: 'e2e4' });
    expect(s().pending).toEqual({ from: 'e2', to: 'e4', uci: 'e2e4' });
    s().setPending(null);
    expect(s().pending).toBeNull();
  });
});
