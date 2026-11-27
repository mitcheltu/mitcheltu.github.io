'use client';

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import type { Thought, ThoughtDraft } from '@/lib/thoughts';

const colors = ['yellow', 'pink', 'blue', 'green'] as const;

async function fetchNotes(signal: AbortSignal): Promise<Thought[]> {
  const response = await fetch('/api/thoughts', { cache:'no-store', signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The board could not be loaded.');
  return data.notes;
}

function Star({ filled }: { filled: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={filled ? 'rating-star is-filled' : 'rating-star'}><path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3L3 9.4l6.2-.9Z" /></svg>;
}

export function ThoughtsBoard() {
  const [notes, setNotes] = useState<Thought[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');
  const [initials, setInitials] = useState('');
  const [rating, setRating] = useState(0);
  const [color, setColor] = useState<ThoughtDraft['color']>('yellow');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const loadController = useRef<AbortController | null>(null);
  const savingRef = useRef(false);

  function loadNotes() {
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    return fetchNotes(controller.signal).then(data => {
      if (!controller.signal.aborted) setNotes(data);
    }).catch(cause => {
      if (!controller.signal.aborted) setLoadError(cause instanceof Error ? cause.message : 'The board could not be loaded.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
  }

  useEffect(() => {
    void loadNotes();
    return () => loadController.current?.abort();
  }, []);

  function refreshNotes() {
    setLoading(true);
    setLoadError('');
    void loadNotes();
  }

  async function postNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    setError('');
    setStatus('');
    if (!rating) { setError('Choose a rating from 1 to 5.'); return; }
    savingRef.current = true;
    setSaving(true);
    // An older board request must not overwrite a newly saved note.
    loadController.current?.abort();
    setLoading(false);
    try {
      const response = await fetch('/api/thoughts', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message, initials, rating, color }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Your note was not saved. Please try again.');
      setNotes(previous => [data.note, ...previous.filter(note => note.id !== data.note.id)].slice(0, 80));
      setMessage(''); setInitials(''); setRating(0);
      setStatus('Your note is on the board. Thank you!');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your note was not saved. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return <section id="thoughts" aria-labelledby="thoughts-heading" className="thoughts-section mx-auto w-full max-w-6xl px-6 py-16 md:px-10">
    <div className="thoughts-heading"><h2 id="thoughts-heading">Leave Your Thoughts</h2></div>
    <div className="whiteboard">
      <div className="board-toolbar"><span>{`${notes.length}${notes.length === 80 ? ' recent' : ''} ${notes.length === 1 ? 'note' : 'notes'}`}</span><button type="button" onClick={refreshNotes} disabled={loading || saving} aria-label="Refresh notes"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M20 7v5h-5M20 12a8 8 0 1 0-2 5M20 12a8 8 0 0 0-2-5" /></svg>{loading ? 'Loading…' : 'Refresh'}</button></div>
      {loadError && <p className="board-load-error" role="alert">{loadError} Use Refresh to try again.</p>}
      <div className="board-layout">
        <form className="note-composer" onSubmit={postNote} aria-label="Leave a note">
          <fieldset disabled={saving} className="composer-fields">
            <div className="sticky-note draft-note" data-color={color}>
              <label htmlFor="thought-message" className="note-label">Your thoughts</label>
              <textarea id="thought-message" value={message} onChange={event => setMessage(event.target.value)} required maxLength={240} placeholder="What did you think?" aria-describedby="note-public" />
              <fieldset className="note-rating"><legend>Rate the website</legend><div className="rating-options">{[1,2,3,4,5].map(value => <label key={value} className="rating-option"><input type="radio" name="thought-rating" value={value} checked={rating === value} onChange={() => setRating(value)} aria-label={`${value} out of 5`} /><span><Star filled={value <= rating} /><span className="rating-number">{value}</span></span></label>)}</div></fieldset>
              <div className="note-signature"><label htmlFor="thought-initials">Signed</label><input id="thought-initials" value={initials} onChange={event => setInitials(event.target.value.replace(/[^a-z]/gi, '').toUpperCase().slice(0, 2))} required pattern="[A-Za-z]{2}" minLength={2} maxLength={2} placeholder="AB" title="Exactly two letters" aria-label="Your initials (two letters)" autoComplete="off" spellCheck={false} /><span className="note-count">{message.length}/240</span></div>
            </div>
            <fieldset className="note-colors"><legend className="sr-only">Sticky note color</legend>{colors.map(value => <label key={value} className="note-swatch" data-color={value}><input type="radio" name="note-color" value={value} checked={color === value} onChange={() => setColor(value)} aria-label={`${value} note`} /><span aria-hidden="true">{color === value ? '✓' : ''}</span></label>)}</fieldset>
            <button className="post-note" type="submit">{saving ? 'Posting…' : 'Post note'}<span aria-hidden="true">↗</span></button>
          </fieldset>
          <p id="note-public" className="note-public">Notes are public. Sign with two initials.</p>
          {error && <p className="note-error" role="alert">{error}</p>}
          <p className="note-status" role="status">{status}</p>
        </form>
        <div className="posted-notes" aria-label="Visitor notes" aria-busy={loading}>
          {!notes.length && !loading && !loadError && <div className="board-empty"><svg viewBox="0 0 110 75" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M95 17c-20-12-40-8-49 7s-2 28 10 22 1-22-14-21S14 38 9 57m-3-14 2 17 17-6" /></svg><p>No notes yet.</p></div>}
          {notes.map(note => <article key={note.id} className="sticky-note posted-note" data-color={note.color} style={{ '--note-tilt': `${((parseInt(note.id.slice(0, 4), 16) || 0) % 7 - 3) * .65}deg` } as CSSProperties}>
            <div className="posted-rating" aria-label={`${note.rating} out of 5`}>{[1,2,3,4,5].map(value => <Star key={value} filled={value <= note.rating} />)}</div>
            <p className="visitor-message">{note.message}</p>
            <footer><span className="visitor-initials">{note.initials}</span><time dateTime={note.createdAt}>{new Date(note.createdAt).toLocaleDateString('en-US', { month:'short', day:'numeric', timeZone:'UTC' })}</time></footer>
          </article>)}
        </div>
      </div>
      <div className="whiteboard-tray" aria-hidden="true"><span className="board-marker" /><span className="board-eraser" /></div>
    </div>
  </section>;
}
