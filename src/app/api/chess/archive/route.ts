import { NextResponse } from 'next/server';
import { getGameRepo } from '@/server/gameRepo';

export async function GET() {
  const games = await getGameRepo().listArchive();
  return NextResponse.json({ games });
}
