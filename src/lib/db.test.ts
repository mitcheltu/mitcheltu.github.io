import { describe, expect, it } from 'vitest';
import { projectUrl } from './db';

describe('the Supabase project URL', () => {
  it('is taken bare or as the REST endpoint the dashboard shows', () => {
    for (const raw of ['https://abc.supabase.co', 'https://abc.supabase.co/', 'https://abc.supabase.co/rest/v1', 'https://abc.supabase.co/rest/v1/', ' https://abc.supabase.co/rest/v1/ ']) {
      expect(projectUrl(raw)).toBe('https://abc.supabase.co');
    }
  });
});
