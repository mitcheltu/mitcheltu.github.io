import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThoughtsBoard } from './ThoughtsBoard';

afterEach(() => vi.unstubAllGlobals());
const note = { id:'a123', initials:'AB', rating:4, message:'A test thought.', color:'pink', createdAt:'2026-09-18T12:00:00Z' };
const response = (body: unknown, ok = true) => Promise.resolve({ ok, json:async () => body });
function fillNote() {
  fireEvent.change(screen.getByLabelText('Your thoughts'), { target:{ value:note.message } });
  fireEvent.change(screen.getByLabelText('Your initials (two letters)'), { target:{ value:'ab' } });
  fireEvent.click(screen.getByRole('radio', { name:'4 out of 5' }));
  fireEvent.click(screen.getByRole('radio', { name:'pink note' }));
}
describe('thoughts board', () => {
  it('posts the chosen rating and signature, then clears the draft after success', async () => {
    const fetchMock = vi.fn().mockImplementationOnce(() => response({notes:[]})).mockImplementationOnce(() => response({note}));
    vi.stubGlobal('fetch', fetchMock);
    render(<ThoughtsBoard />);
    await screen.findByText('No notes yet.');
    fillNote();
    fireEvent.click(screen.getByRole('button', { name:'Post note' }));
    await screen.findByText('Your note is on the board. Thank you!');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ message:note.message, initials:'AB', rating:4, color:'pink' });
    expect(screen.getByText(note.message)).toBeInTheDocument();
    expect(screen.getByLabelText('Your thoughts')).toHaveValue('');
    expect(screen.getByText('AB')).toBeInTheDocument();
  });
  it('keeps the draft and never displays an unsaved note when posting fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementationOnce(() => response({notes:[]})).mockImplementationOnce(() => response({error:'Your note was not saved.'}, false)));
    render(<ThoughtsBoard />);
    await screen.findByText('No notes yet.');
    fillNote();
    fireEvent.click(screen.getByRole('button', { name:'Post note' }));
    await screen.findByRole('alert');
    expect(screen.getByLabelText('Your thoughts')).toHaveValue(note.message);
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
  it('requires an explicit rating and supports retrying a failed load', async () => {
    const fetchMock = vi.fn().mockImplementationOnce(() => response({error:'Board unavailable'}, false)).mockImplementationOnce(() => response({notes:[note]}));
    vi.stubGlobal('fetch', fetchMock);
    render(<ThoughtsBoard />);
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name:'Refresh notes' }));
    await screen.findByText(note.message);
    fireEvent.submit(screen.getByRole('form', { name:'Leave a note' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Choose a rating'));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
