import React, { useState } from 'react';
import { ArrowRightLeft, CalendarClock, FileText, History, StickyNote, UserCheck } from 'lucide-react';
import { inputClass, secondaryButtonClass } from '../handover/itemTypes';
import { useSubmit } from '../../hooks/useSubmit';
import { FormMessage, panelClass } from './parts';
import { formatWhen } from './format';

const ICONS = { stage: ArrowRightLeft, note: StickyNote, interview: CalendarClock, file: FileText, hire: UserCheck, imported: History };

// `stale`: the history shown may miss the latest entries.
export default function HistoryPanel({ candidate, api, write, stale }) {
  const [text, setText] = useState('');
  const { saving, message, blocked, run, refuse, unblock, errorFor } = useSubmit(['text'], { once: true });

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return refuse({ text: 'Write a note first.' });
    if (await run(() => write(() => api.addNote(candidate.id, text.trim()), 'Note added'))) setText('');
    return undefined;
  };

  return (
    <section aria-labelledby="history-heading" className={`${panelClass} p-4 sm:p-6`}>
      <h2 id="history-heading" className="text-lg font-semibold text-gray-900">History</h2>
      {candidate.can?.edit && (
        <form onSubmit={submit} noValidate className="mt-3 space-y-2">
          <FormMessage>{message}</FormMessage>
          <label htmlFor="candidate-note" className="block text-sm font-medium text-gray-800">Note</label>
          <textarea id="candidate-note" rows={2} value={text} readOnly={saving || blocked} onChange={(e) => setText(e.target.value)} aria-invalid={!!errorFor('text')} className={`${inputClass} read-only:text-gray-600`} />
          {errorFor('text') && <p role="alert" className="text-sm text-red-700">{errorFor('text')}</p>}
          {blocked ? (
            <div className="flex flex-wrap items-center gap-2 text-sm text-gray-800">
              Is the note in the history below?
              <button type="button" disabled={stale} onClick={() => { setText(''); unblock(); }} className={`${secondaryButtonClass} disabled:opacity-50`}>Yes, clear it</button>
              <button type="button" disabled={stale} onClick={unblock} className={`${secondaryButtonClass} disabled:opacity-50`}>No, it is not there</button>
            </div>
          ) : (
            <button type="submit" disabled={saving} className={secondaryButtonClass}>{saving ? 'Adding...' : 'Add note'}</button>
          )}
        </form>
      )}
      {candidate.events.length === 0 && <p className="mt-3 text-sm text-gray-600">Nothing recorded yet.</p>}
      <ol className="mt-4 space-y-4">
        {candidate.events.map((e) => (
          <li key={e.id} className="flex gap-3">
            {React.createElement(ICONS[e.kind] || History, { size: 16, className: 'mt-0.5 shrink-0 text-gray-500', 'aria-hidden': true })}
            <div className="min-w-0">
              <p className="text-sm text-gray-900 whitespace-pre-wrap break-words">{e.text}</p>
              <span className="text-xs text-gray-600">{[e.author_name, formatWhen(e.created_at)].filter(Boolean).join(', ')}</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
