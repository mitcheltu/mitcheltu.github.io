// Minimal in-house profanity filter. Extend BANNED as needed.
const BANNED = ['shit', 'fuck', 'bitch', 'asshole', 'cunt', 'nigger', 'faggot', 'dick', 'pussy', 'bastard'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };

function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[013457@$]/g, (c) => LEET[c] ?? c)
    .replace(/[^a-z]/g, '');
}

export interface CleanNameResult { ok: boolean; name?: string; reason?: string; }

export function cleanName(raw: string): CleanNameResult {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 1) return { ok: false, reason: 'Name is required.' };
  if (name.length > 24) return { ok: false, reason: 'Name must be 24 characters or fewer.' };
  const norm = normalize(name);
  if (BANNED.some((w) => norm.includes(w))) return { ok: false, reason: 'Please choose a different name.' };
  return { ok: true, name };
}
