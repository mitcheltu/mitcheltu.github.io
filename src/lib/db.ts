// The one database the site writes to: Supabase, spoken to straight from the
// browser over its REST API. The site is a static export on GitHub Pages, so
// there is no server of our own to sit in between.
//
// That is safe by Supabase's design, not by hiding anything: the publishable
// (anon) key below can only do what the row-level-security policies in
// supabase/schema.sql allow. Visitors may add a letter or a score, and read
// scores. Nobody but the owner, in the Supabase dashboard, can read the mail.
//
// Configure with NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
// (in .env.local for development, and as repository variables for the Pages
// build). Without them, scores are kept in this browser only and letters
// cannot be sent.

/**
 * The project's base URL. The dashboard shows it both bare and as the REST
 * endpoint (`…supabase.co/rest/v1/`), so accept either: requests add `/rest/v1/`
 * themselves, and doubling it would 404 every call.
 */
export function projectUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
}

const URL = projectUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
const KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

export const dbConfigured = Boolean(URL && KEY);

export class DbError extends Error {}

async function rest(path: string, init: RequestInit = {}): Promise<Response> {
  if (!dbConfigured) throw new DbError('not-configured');
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    ...init,
    cache: 'no-store',
    signal: init.signal ?? AbortSignal.timeout(9000),
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!res.ok) throw new DbError(`${res.status}`);
  return res;
}

/** Add one row. Nothing is read back: visitors are not allowed to read the mail they send. */
export async function insertRow(table: string, row: Record<string, unknown>): Promise<void> {
  await rest(table, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
}

/** Read rows with a PostgREST query string, e.g. `board=eq.x&select=name&limit=5`. */
export async function selectRows<T>(table: string, query: string): Promise<T[]> {
  const res = await rest(`${table}?${query}`);
  return (await res.json()) as T[];
}
