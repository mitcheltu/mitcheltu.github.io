import { NextRequest, NextResponse } from 'next/server';
import { getWorldGridRepo } from '@/server/worldGridRepo';
import { encodeGrid, normalize, MAX_CELLS_PER_FLUSH } from '@/lib/wornPaths';
import { RateLimiter, clientKey } from '@/server/rateLimit';

// Worn paths. The only contribution endpoint that accepts no text at all, and
// therefore the only one with nothing to moderate.

// Generous: a visitor exploring for a while flushes every 15s.
const limiter = new RateLimiter(30, 60_000);

export async function GET() {
  const grid = await getWorldGridRepo().get();
  return NextResponse.json(
    { grid: encodeGrid(normalize(grid)) },
    { headers: { 'Cache-Control': 'public, max-age=30' } },
  );
}

export async function POST(req: NextRequest) {
  const gate = limiter.check(clientKey(req.headers));
  if (!gate.ok) {
    return NextResponse.json(
      { ok: false, reason: 'Too many requests.' },
      { status: 429, headers: { 'Retry-After': String(gate.retryAfter) } },
    );
  }

  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.cells)) {
    return NextResponse.json({ ok: false, reason: 'Bad request.' }, { status: 400 });
  }

  // applyHits already skips invalid indices and enforces the cap, but rejecting
  // an absurd payload before it is parsed keeps a bad actor from making the
  // server allocate on their behalf.
  if (body.cells.length > MAX_CELLS_PER_FLUSH * 4) {
    return NextResponse.json({ ok: false, reason: 'Too many cells.' }, { status: 400 });
  }

  await getWorldGridRepo().contribute(body.cells as number[]);
  return NextResponse.json({ ok: true });
}
