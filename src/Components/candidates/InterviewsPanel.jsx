import React, { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { secondaryButtonClass } from '../handover/itemTypes';
import { useAuth } from '../../context/AuthContext';
import FeedbackForm from './FeedbackForm';
import InterviewDialog from './InterviewDialog';
import InterviewFacts from './InterviewFacts';
import { focusRing, panelClass } from './parts';

const smallButton = `px-3 min-h-[44px] rounded-lg text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 ${focusRing}`;

// `write(request, message)` saves, reloads the page and rejects with the reason when it fails; `act` does the same with a toast.
export default function InterviewsPanel({ candidate, api, write, act, busy }) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(null);
  const [feedbackFor, setFeedbackFor] = useState(null);

  const ownFeedback = (i) => i.feedback.find((f) => f.user === user?.id);
  // Open at once for an interviewer who still owes feedback; everyone else opens it.
  const asked = (i) => feedbackFor === i.id || (!ownFeedback(i) && i.interviewers.some((p) => p.id === user?.id));

  const save = async (values) => {
    const { interview } = editing;
    await write(
      () => (interview ? api.updateInterview(interview.id, values) : api.addInterview(candidate.id, values)),
      interview ? 'Interview changed' : 'Interview scheduled',
    );
    setEditing(null);
  };
  const setStatus = (interview, status, message) => act(() => api.updateInterview(interview.id, { status }), message);

  return (
    <section aria-labelledby="interviews-heading" className={`${panelClass} p-4 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="interviews-heading" className="text-lg font-semibold text-gray-900">Interviews</h2>
        {candidate.can?.edit && (
          <button type="button" onClick={() => setEditing({ interview: null })} className={secondaryButtonClass}>
            <CalendarPlus size={16} aria-hidden="true" /> Schedule interview
          </button>
        )}
      </div>
      {candidate.interviews.length === 0 && <p className="mt-3 text-sm text-gray-600">No interviews yet.</p>}
      <ul className="divide-y divide-gray-100">
        {candidate.interviews.map((i) => (
          <li key={i.id} className="py-4 last:pb-0">
            <InterviewFacts interview={i} />
            {i.feedback.map((f) => (
              <div key={f.user} className="mt-2 text-sm bg-gray-50 rounded-lg p-3">
                <p className="font-medium text-gray-900">{f.user_name}: {f.score} of 5</p>
                {f.feedback && <p className="text-gray-700 whitespace-pre-wrap break-words">{f.feedback}</p>}
              </div>
            ))}
            {i.can?.edit && (
              <div className="mt-1 -ml-3 flex flex-wrap">
                <button type="button" onClick={() => setEditing({ interview: i })} className={smallButton}>Change</button>
                {i.status === 'planned' ? (
                  <>
                    <button type="button" disabled={busy} onClick={() => setStatus(i, 'done', 'Interview marked done')} className={smallButton}>Mark done</button>
                    <button type="button" disabled={busy} onClick={() => setStatus(i, 'missed', 'Interview marked missed')} className={smallButton}>Mark missed</button>
                    <button type="button" disabled={busy} onClick={() => setStatus(i, 'cancelled', 'Interview cancelled')} className={smallButton}>Cancel interview</button>
                  </>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setStatus(i, 'planned', 'Interview planned again')} className={smallButton}>Plan again</button>
                )}
              </div>
            )}
            {i.can?.feedback && i.status !== 'cancelled' && !asked(i) && (
              <button type="button" onClick={() => setFeedbackFor(i.id)} className={`-ml-3 ${smallButton}`}>
                {ownFeedback(i) ? 'Change my feedback' : 'Add feedback'}
              </button>
            )}
            {i.can?.feedback && i.status !== 'cancelled' && asked(i) && (
              <FeedbackForm
                interviewId={i.id}
                own={ownFeedback(i)}
                onSubmit={async (values) => {
                  await write(() => api.sendFeedback(i.id, values), 'Feedback saved');
                  setFeedbackFor(null);
                }}
              />
            )}
          </li>
        ))}
      </ul>
      {editing && <InterviewDialog candidate={candidate} interview={editing.interview} onSubmit={save} onClose={() => setEditing(null)} />}
    </section>
  );
}
