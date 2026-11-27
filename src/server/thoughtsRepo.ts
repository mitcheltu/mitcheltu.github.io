import { mkdir, readdir, readFile, writeFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Thought, ThoughtDraft } from '@/lib/thoughts';

export interface ThoughtsRepository { list(): Promise<Thought[]>; add(draft: ThoughtDraft): Promise<Thought>; }
/** One atomically published file per note avoids lost updates between writers. */
export class FileThoughtsRepository implements ThoughtsRepository {
  constructor(private directory: string) {}
  async list() {
    await mkdir(this.directory, { recursive:true });
    const files = (await readdir(this.directory)).filter(name => name.endsWith('.json')).sort().reverse().slice(0,80);
    return Promise.all(files.map(async file => JSON.parse(await readFile(path.join(this.directory, file), 'utf8')) as Thought));
  }
  async add(draft: ThoughtDraft) {
    await mkdir(this.directory, { recursive:true });
    const note: Thought = { ...draft, id:randomUUID(), createdAt:new Date().toISOString() };
    const name = Date.now() + '-' + note.id;
    const temp = path.join(this.directory, name + '.tmp');
    await writeFile(temp, JSON.stringify(note), { flag:'wx' });
    await rename(temp, path.join(this.directory, name + '.json'));
    return note;
  }
}
class SupabaseThoughtsRepository implements ThoughtsRepository {
  private async request(query: string, init?: RequestInit) {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('Thoughts database is not configured.');
    const response = await fetch(url + '/rest/v1/visitor_thoughts' + query, { ...init, cache:'no-store', signal:AbortSignal.timeout(8000), headers:{ apikey:key, Authorization:'Bearer ' + key, 'Content-Type':'application/json', Prefer:'return=representation' } });
    if (!response.ok) throw new Error('Thoughts database request failed.');
    return response.json() as Promise<Thought[]>;
  }
  list() { return this.request('?select=*&order=createdAt.desc&limit=80'); }
  async add(draft: ThoughtDraft) {
    const rows = await this.request('', { method:'POST', body:JSON.stringify({ ...draft, id:randomUUID(), createdAt:new Date().toISOString() }) });
    if (!rows[0]) throw new Error('No note returned from database.');
    return rows[0];
  }
}
export function getThoughtsRepo(): ThoughtsRepository {
  if (process.env.THOUGHTS_STORAGE === 'supabase') return new SupabaseThoughtsRepository();
  if (process.env.VERCEL) throw new Error('Configure Supabase for persistent thoughts on Vercel.');
  return new FileThoughtsRepository(process.env.THOUGHTS_DATA_DIR ?? path.join(process.cwd(), '.data', 'thoughts'));
}
