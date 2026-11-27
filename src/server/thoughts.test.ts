// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { FileThoughtsRepository } from './thoughtsRepo';
import { ThoughtInput } from '@/lib/thoughts';
import { GET, POST } from '@/app/api/thoughts/route';

let directory: string;
const draft = { initials:'MT', message:'Test note', rating:4, color:'blue' as const };
beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'portfolio-thoughts-test-'));
  vi.stubEnv('THOUGHTS_DATA_DIR', directory);
  vi.stubEnv('THOUGHTS_STORAGE', 'file');
  vi.stubEnv('VERCEL', '');
});
afterEach(async () => { vi.unstubAllEnvs(); await rm(directory, { recursive:true, force:true }); });

function request(body: unknown, headers?: Record<string, string>) {
  return new Request('http://localhost:3000/api/thoughts', {
    method:'POST', headers:{ 'Content-Type':'application/json', 'x-forwarded-for':randomUUID(), ...headers }, body:JSON.stringify(body),
  });
}

describe('visitor thoughts', () => {
  it('validates initials, message, rating and color at the server boundary', () => {
    expect(ThoughtInput.parse({ ...draft, initials:' mt ', message:' hello ' })).toMatchObject({ initials:'MT', message:'hello' });
    for (const changes of [{initials:'M'}, {initials:'ABC'}, {initials:'12'}, {message:'  '}, {message:'a'.repeat(241)}, {rating:0}, {rating:6}, {rating:2.5}, {color:'red'}]) {
      expect(ThoughtInput.safeParse({ ...draft, ...changes }).success).toBe(false);
    }
  });
  it('preserves concurrent contributions across repository instances', async () => {
    await Promise.all(Array.from({ length:12 }, (_, index) => new FileThoughtsRepository(directory).add({ ...draft, message:`Note ${index}` })));
    const notes = await new FileThoughtsRepository(directory).list();
    expect(notes).toHaveLength(12);
    expect(new Set(notes.map(note => note.id)).size).toBe(12);
    expect(new Set(notes.map(note => note.message)).size).toBe(12);
  });
  it('posts a validated note and reads it from the shared board', async () => {
    const response = await POST(request({ ...draft, initials:'mt' }));
    expect(response.status).toBe(201);
    const { note } = await response.json();
    expect(note).toMatchObject(draft);
    const board = await GET();
    expect(board.headers.get('Cache-Control')).toBe('no-store');
    expect((await board.json()).notes).toEqual([note]);
  });
  it('rejects invalid, oversized and cross-origin submissions without saving', async () => {
    expect((await POST(request({ ...draft, rating:8 }))).status).toBe(400);
    expect((await POST(request({ ...draft, message:'a'.repeat(4100) }))).status).toBe(413);
    expect((await POST(request(draft, { origin:'https://unrelated.example' }))).status).toBe(403);
    expect((await GET()).status).toBe(200);
    expect((await new FileThoughtsRepository(directory).list()).length).toBe(0);
  });
  it('limits bursts of contributions', async () => {
    const ip = randomUUID();
    for (let i=0; i<5; i++) expect((await POST(request(draft, { 'x-forwarded-for':ip }))).status).toBe(201);
    const response = await POST(request(draft, { 'x-forwarded-for':ip }));
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBeTruthy();
  });
  it('does not claim to save when durable storage is unavailable', async () => {
    vi.stubEnv('VERCEL', '1');
    expect((await POST(request(draft))).status).toBe(503);
  });
});
