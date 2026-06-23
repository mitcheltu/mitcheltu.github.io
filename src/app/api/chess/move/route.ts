import { NextRequest, NextResponse } from 'next/server';
import { getGameRepo } from '@/server/gameRepo';
import { cleanName } from '@/lib/nameFilter';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body || typeof body.ply !== 'number' || typeof body.uci !== 'string' || typeof body.name !== 'string') {
    return NextResponse.json({ ok: false, reason: 'Bad request.' }, { status: 400 });
  }
  const named = cleanName(body.name);
  if (!named.ok) return NextResponse.json({ ok: false, reason: named.reason }, { status: 400 });

  const result = await getGameRepo().submitMove({ ply: body.ply, uci: body.uci, playerName: named.name! });
  return NextResponse.json(result, { status: result.ok ? 200 : 409 });
}
