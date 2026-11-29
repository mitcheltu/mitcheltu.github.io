'use client';
import { useEffect, useRef, useState } from 'react';
import { useExperience } from '@/state/experienceStore';
import { FROM_MAX, letterProblem, MESSAGE_MAX, useMail, type Letter } from '@/state/mailStore';
import { CheckIcon, MailIcon, SendIcon, SpinnerIcon, WarnIcon } from './icons';

const EMPTY: Letter = { message: '', from: '', trap: '' };

/**
 * Writing a letter at the mailbox: a message and who it is from, one send button. When it has
 * gone, the mailbox's flag goes up and you are back on your feet.
 */
export function MailHUD() {
  const phase = useExperience((s) => s.phase);
  const back = useExperience((s) => s.back);
  const { status, send, reset } = useMail();
  const [letter, setLetter] = useState<Letter>(EMPTY);
  const box = useRef<HTMLTextAreaElement>(null);
  const open = phase === 'FOCUS_MAIL';

  useEffect(() => {
    if (!open) return;
    reset();
    box.current?.focus();
  }, [open, reset]);

  // Once it is sent, stand back up after a beat so the flag can be seen going up.
  useEffect(() => {
    if (!open || status !== 'sent') return;
    const t = window.setTimeout(() => { setLetter(EMPTY); back(); }, 1300);
    return () => window.clearTimeout(t);
  }, [open, status, back]);

  if (!open) return null;

  const problem = letterProblem(letter);
  const field = (key: keyof Letter) => ({
    value: letter[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setLetter((l) => ({ ...l, [key]: e.target.value })),
  });

  return (
    <div className="w-ui fixed inset-0 z-30 grid place-items-center bg-black/30">
      <form
        className="w-panel w-stack w-[min(26rem,90vw)]"
        aria-label="Send me a letter"
        onSubmit={(e) => { e.preventDefault(); void send(letter); }}
      >
        <p className="w-row w-title m-0"><MailIcon size={24} /> Mail</p>
        <textarea ref={box} rows={6} maxLength={MESSAGE_MAX} placeholder="Write anything…" aria-label="Message" className="w-input" {...field('message')} />
        <input maxLength={FROM_MAX} placeholder="From" aria-label="From" required className="w-input" autoComplete="name" {...field('from')} />
        {/* Hidden from people; bots fill it in. */}
        <input tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px opacity-0" {...field('trap')} />
        <div className="w-row justify-between">
          <span className="w-dim text-[10px]" aria-live="polite">
            {status === 'error' ? <span className="w-row w-bad"><WarnIcon size={16} /> Not sent</span> : `${letter.message.length}/${MESSAGE_MAX}`}
          </span>
          <button type="submit" className="w-hexbtn" disabled={problem !== null || status === 'sending' || status === 'sent'} aria-label="Send" title="Send">
            {status === 'sending' ? <SpinnerIcon /> : status === 'sent' ? <CheckIcon /> : <SendIcon />}
          </button>
        </div>
      </form>
    </div>
  );
}
