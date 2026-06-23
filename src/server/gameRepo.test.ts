import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryGameRepository } from './gameRepo';

describe('InMemoryGameRepository', () => {
  let repo: InMemoryGameRepository;
  beforeEach(() => { repo = new InMemoryGameRepository(); });

  it('serves a fresh active game', async () => {
    const g = await repo.getActive();
    expect(g.ply).toBe(0);
    expect(g.status).toBe('active');
  });
  it('applies a move and advances ply', async () => {
    const g = await repo.getActive();
    const r = await repo.submitMove({ ply: g.ply, uci: 'e2e4', playerName: 'Mitch' });
    expect(r.ok).toBe(true);
    expect((await repo.getActive()).ply).toBe(1);
  });
  it('rejects a stale ply', async () => {
    await repo.submitMove({ ply: 0, uci: 'e2e4', playerName: 'a' });
    const r = await repo.submitMove({ ply: 0, uci: 'd2d4', playerName: 'b' });
    expect(r.ok).toBe(false);
  });
  it('archives a finished game and seeds a new one', async () => {
    // Scholar's mate: white mates with Qxf7#.
    for (const uci of ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7']) {
      const g = await repo.getActive();
      await repo.submitMove({ ply: g.ply, uci, playerName: 'p' });
    }
    expect(await repo.listArchive()).toHaveLength(1);
    expect((await repo.getActive()).ply).toBe(0); // new game seeded
  });
});
