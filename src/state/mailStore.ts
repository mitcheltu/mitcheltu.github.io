import { create } from 'zustand';
import { dbConfigured, insertRow } from '@/lib/db';

// The mailbox: a letter goes straight into the `mail` table (see db.ts and
// supabase/schema.sql), which only the owner can read.

export const MESSAGE_MAX = 2000;
export const FROM_MAX = 60;

/** A message, and who it is from: that is all. */
export interface Letter {
  message: string;
  from: string;
  /** A field people cannot see. Anything in it came from a bot. */
  trap: string;
}

export type MailStatus = 'idle' | 'sending' | 'sent' | 'error';

interface MailState {
  status: MailStatus;
  /** Letters sent this visit; the mailbox raises its flag when this changes. */
  sent: number;
  send: (letter: Letter) => Promise<void>;
  reset: () => void;
}

export function letterProblem(letter: Letter): 'empty' | 'unsigned' | 'long' | null {
  const message = letter.message.trim(), from = letter.from.trim();
  if (!message) return 'empty';
  if (!from) return 'unsigned';
  if (message.length > MESSAGE_MAX || from.length > FROM_MAX) return 'long';
  return null;
}

export const useMail = create<MailState>((set, get) => ({
  status: 'idle',
  sent: 0,
  reset: () => set({ status: 'idle' }),
  send: async (letter) => {
    if (get().status === 'sending' || letterProblem(letter)) return;
    // A bot filled the hidden field: look as if it went, send nothing.
    if (letter.trap) { set({ status: 'sent', sent: get().sent + 1 }); return; }
    if (!dbConfigured) { set({ status: 'error' }); return; }
    set({ status: 'sending' });
    try {
      await insertRow('mail', {
        message: letter.message.trim(),
        name: letter.from.trim(),
      });
      set({ status: 'sent', sent: get().sent + 1 });
    } catch {
      set({ status: 'error' });
    }
  },
}));
