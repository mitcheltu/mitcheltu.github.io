import { NextRequest, NextResponse } from 'next/server';
import { getLeaderboardRepo } from '@/server/leaderboardRepo';
import { BOARDS, isBoardId, isPlausibleScore, validateMeta } from '@/lib/leaderboard';
import { cleanName } from '@/lib/nameFilter';
import { RateLimiter, clientKey } from '@/server/rateLimit';

// Score submission. Server-authoritative: the client proposes a name and a
// number, and neither is trusted.
//
// Three gates, in order of how much they actually protect:
//   1. cleanName    — the only defence that matters, because the name is the
//                     one piece of visitor-authored content on the board.
//   2. plausibility — rejects impossible values (a 0.01s hundred metres) and,
//                     per board, the evidence behind them (a run with too few
//                     strides to have covered the distance).
//   3. rate limit   — a speed bump; see rateLimit.ts for why it is not more.

const limiter = new RateLimiter(10, 60_000);

type Params = { params: Promise<{ board: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { board } = await params;
  if (!isBoardId(board)) {
    return NextResponse.json({ ok: false, reason: 'Unknown board.' }, { status: 404 });
  }
  const entries = await getLeaderboardRepo().top(board);
  return NextResponse.json({ ok: true, board, entries });
}

export async function POST(req: NextRequest, { params }: Params) {
  const { board } = await params;
  if (!isBoardId(board)) {
    return NextResponse.json({ ok: false, reason: 'Unknown board.' }, { status: 404 });
  }

  const gate = limiter.check(clientKey(req.headers));
  if (!gate.ok) {
    return NextResponse.json(
      { ok: false, reason: 'Too many submissions — try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(gate.retryAfter) } },
    );
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body.name !== 'string') {
    return NextResponse.json({ ok: false, reason: 'Bad request.' }, { status: 400 });
  }

  const named = cleanName(body.name);
  if (!named.ok) {
    return NextResponse.json({ ok: false, reason: named.reason }, { status: 400 });
  }

  const spec = BOARDS[board];
  if (!isPlausibleScore(spec, body.score)) {
    return NextResponse.json(
      { ok: false, reason: 'That score is not possible.' },
      { status: 400 },
    );
  }

  const meta = validateMeta(board, body.meta);
  if (!meta.ok) {
    return NextResponse.json({ ok: false, reason: meta.reason }, { status: 400 });
  }

  const entries = await getLeaderboardRepo().submit(board, {
    name: named.name!,
    score: body.score,
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json({ ok: true, board, entries });
}
