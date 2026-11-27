import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET, POST } from './[board]/route';
import { __resetLeaderboardRepo } from '@/server/leaderboardRepo';
import { minStridesFor, TRACK_LENGTH } from '@/lib/dash';

/** Stride evidence from a run that actually happened. */
const RUN = { strides: minStridesFor(TRACK_LENGTH) + 40 };

// Runs against the in-memory repository, which is what getLeaderboardRepo()
// selects when SUPABASE_URL is absent.

const params = (board: string) => ({ params: Promise.resolve({ board }) });

// The rate limiter is module-level and deliberately survives between requests,
// so each case posts from its own address. The flood case passes one explicitly.
let visitor = 0;

function post(board: string, body: unknown, ip = `10.0.0.${++visitor}`) {
  return new NextRequest(`http://localhost/api/leaderboard/${board}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });
}

function get(board: string) {
  return new NextRequest(`http://localhost/api/leaderboard/${board}`);
}

beforeEach(() => __resetLeaderboardRepo());

describe('GET /api/leaderboard/[board]', () => {
  it('404s an unknown board', async () => {
    const res = await GET(get('nope'), params('nope'));
    expect(res.status).toBe(404);
  });

  it('returns an empty board before anyone has played', async () => {
    const res = await GET(get('dash-100m'), params('dash-100m'));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({ ok: true, entries: [] });
  });
});

describe('POST /api/leaderboard/[board]', () => {
  it('accepts a clean submission and returns the ranked board', async () => {
    const res = await POST(
      post('dash-100m', { name: 'Mitch', score: 11.2, meta: RUN }),
      params('dash-100m'),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.entries).toHaveLength(1);
    expect(body.entries[0]).toMatchObject({ name: 'Mitch', score: 11.2 });
  });

  it('ranks a faster time above a slower one', async () => {
    await POST(post('dash-100m', { name: 'Slow', score: 15, meta: RUN }), params('dash-100m'));
    const res = await POST(
      post('dash-100m', { name: 'Fast', score: 10, meta: RUN }),
      params('dash-100m'),
    );
    const body = await res.json();
    expect(body.entries.map((e: { name: string }) => e.name)).toEqual([
      'Fast',
      'Slow',
    ]);
  });

  it('ranks a bigger fish above a smaller one', async () => {
    await POST(post('biggest-catch', { name: 'Small', score: 8 }), params('biggest-catch'));
    const res = await POST(
      post('biggest-catch', { name: 'Big', score: 40 }),
      params('biggest-catch'),
    );
    const body = await res.json();
    expect(body.entries[0].name).toBe('Big');
  });

  it('rejects an inappropriate name', async () => {
    const res = await POST(
      post('dash-100m', { name: 'fuck', score: 11, meta: RUN }),
      params('dash-100m'),
    );
    expect(res.status).toBe(400);
    const board = await (await GET(get('dash-100m'), params('dash-100m'))).json();
    expect(board.entries).toHaveLength(0);
  });

  it('rejects leetspeak evasion of the name filter', async () => {
    const res = await POST(
      post('dash-100m', { name: 'sh1t', score: 11, meta: RUN }),
      params('dash-100m'),
    );
    expect(res.status).toBe(400);
  });

  it('rejects an impossible time', async () => {
    const res = await POST(
      post('dash-100m', { name: 'Cheater', score: 0.01, meta: RUN }),
      params('dash-100m'),
    );
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toMatchObject({ ok: false });
  });

  it('rejects a fish bigger than the pond can produce', async () => {
    const res = await POST(
      post('biggest-catch', { name: 'Cheater', score: 1e6 }),
      params('biggest-catch'),
    );
    expect(res.status).toBe(400);
  });

  it('rejects a dash run with too few strides to have covered the distance', async () => {
    const res = await POST(
      post('dash-100m', { name: 'Cheater', score: 9.9, meta: { strides: 3 } }),
      params('dash-100m'),
    );
    expect(res.status).toBe(400);
  });

  it('rejects a dash run with no stride evidence at all', async () => {
    const res = await POST(
      post('dash-100m', { name: 'Cheater', score: 9.9 }),
      params('dash-100m'),
    );
    expect(res.status).toBe(400);
  });

  it('does not demand stride evidence from boards that have none', async () => {
    const res = await POST(
      post('biggest-catch', { name: 'Angler', score: 22 }),
      params('biggest-catch'),
    );
    expect(res.status).toBe(200);
  });

  it('rejects a missing score', async () => {
    const res = await POST(post('dash-100m', { name: 'A' }), params('dash-100m'));
    expect(res.status).toBe(400);
  });

  it('rejects a malformed body', async () => {
    const req = new NextRequest('http://localhost/api/leaderboard/dash-100m', {
      method: 'POST',
      body: 'not json',
    });
    const res = await POST(req, params('dash-100m'));
    expect(res.status).toBe(400);
  });

  it('404s an unknown board before doing any work', async () => {
    const res = await POST(post('../secrets', { name: 'A', score: 1 }), params('../secrets'));
    expect(res.status).toBe(404);
  });

  it('rate-limits a flood from one address', async () => {
    const ip = '198.51.100.77';
    let last = 0;
    for (let i = 0; i < 15; i++) {
      const res = await POST(
        post('dash-100m', { name: `P${i}`, score: 11 + i, meta: RUN }, ip),
        params('dash-100m'),
      );
      last = res.status;
    }
    expect(last).toBe(429);
  });
});
