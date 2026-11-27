import { NextResponse } from 'next/server';
import { ThoughtInput } from '@/lib/thoughts';
import { getThoughtsRepo } from '@/server/thoughtsRepo';
import { RateLimiter, clientKey } from '@/server/rateLimit';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = new RateLimiter(5, 60_000);
export async function GET() {
  try { return NextResponse.json({ notes:await getThoughtsRepo().list() }, { headers:{ 'Cache-Control':'no-store' } }); }
  catch { return NextResponse.json({ error:'The board could not be loaded. Please try again.' }, { status:503 }); }
}
export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return NextResponse.json({ error:'Invalid request origin.' }, { status:403 });
  const limit = limiter.check(clientKey(request.headers));
  if (!limit.ok) return NextResponse.json({ error:'Please wait a minute before adding another note.' }, { status:429, headers:{ 'Retry-After':String(limit.retryAfter) } });
  try {
    if (Number(request.headers.get('content-length')) > 4096) return NextResponse.json({ error:'Your note is too long.' }, { status:413 });
    const body = await request.text();
    if (body.length > 4096) return NextResponse.json({ error:'Your note is too long.' }, { status:413 });
    let data: unknown;
    try { data = JSON.parse(body); } catch { return NextResponse.json({ error:'Invalid note.' }, { status:400 }); }
    const parsed = ThoughtInput.safeParse(data);
    if (!parsed.success) return NextResponse.json({ error:parsed.error.issues[0].message }, { status:400 });
    const note = await getThoughtsRepo().add(parsed.data);
    return NextResponse.json({ note }, { status:201 });
  } catch { return NextResponse.json({ error:'Your note was not saved. Please try again.' }, { status:503 }); }
}
