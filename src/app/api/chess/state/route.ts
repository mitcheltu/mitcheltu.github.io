import { NextResponse } from 'next/server';
import { getGameRepo } from '@/server/gameRepo';

export async function GET() {
  const game = await getGameRepo().getActive();
  return NextResponse.json({ game });
}
