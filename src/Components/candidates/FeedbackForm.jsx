import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { inputClass, primaryButtonClass } from '../handover/itemTypes';
import { useSubmit } from '../../hooks/useSubmit';
import { FormMessage } from './parts';

export default function FeedbackForm({ interviewId, own, onSubmit }) {
  const [score, setScore] = useState(own?.score || 0);
  const [text, setText] = useState(own?.feedback || '');
  const { saving, message, run, refuse, errorFor } = useSubmit(['score', 'feedback']);

  const submit = (e) => {
    e.preventDefault();
    if (!score) return refuse({ score: 'Choose a score from 1 to 5.' });
    return run(() => onSubmit({ score, feedback: text.trim() }));
  };
  const scoreError = errorFor('score');

  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-3 max-w-xl">
      <FormMessage>{message}</FormMessage>
      <fieldset aria-describedby={scoreError ? `score-error-${interviewId}` : undefined}>
        <legend className="text-sm font-medium text-gray-800 mb-1">Your score (1 low, 5 high)</legend>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className={`relative w-11 h-11 inline-flex items-center justify-center rounded-xl border text-sm font-semibold cursor-pointer transition-colors has-focus-visible:ring-2 has-focus-visible:ring-indigo-500 has-focus-visible:ring-offset-2 ${
                score === n ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <input type="radio" name={`score-${interviewId}`} value={n} checked={score === n} onChange={() => setScore(n)} className="absolute inset-0 opacity-0 cursor-pointer" />
              {n}
            </label>
          ))}
        </div>
        {scoreError && <p id={`score-error-${interviewId}`} role="alert" className="mt-1 text-sm text-red-700">{scoreError}</p>}
      </fieldset>
      <div>
        <label htmlFor={`feedback-${interviewId}`} className="block text-sm font-medium text-gray-800 mb-1">Feedback</label>
        <textarea id={`feedback-${interviewId}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} />
        {errorFor('feedback') && <p role="alert" className="mt-1 text-sm text-red-700">{errorFor('feedback')}</p>}
      </div>
      <button type="submit" disabled={saving} className={primaryButtonClass}>
        {saving && <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" />}
        {saving ? 'Saving...' : 'Save feedback'}
      </button>
    </form>
  );
}
