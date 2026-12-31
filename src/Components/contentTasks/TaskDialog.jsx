import React, { useState } from 'react';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import ModalShell from '../handover/ModalShell';
import { primaryButtonClass, secondaryButtonClass } from '../handover/itemTypes';
import { FormMessage } from '../candidates/parts';
import { isChanged, okToDiscard } from '../candidates/discard';
import PlanFields, { Field, fieldClass } from './PlanFields';
import { STATUS, isEditable, toPlan } from './constants';

const WORK = [
  { name: 'topic', label: 'Topic', rows: 0 },
  { name: 'research_notes', label: 'Research notes', rows: 4 },
  { name: 'content', label: 'Content', rows: 8 },
  { name: 'links', label: 'Reference links, one per line', rows: 3 },
];

const pick = (task, names) => Object.fromEntries(names.map((n) => [n, task[n] ?? '']));
const workOf = (task) => pick(task, WORK.map((f) => f.name));
const planOf = (task) => pick(task, ['title', 'description', 'content_type', 'assignee']);

function ReadWork({ task }) {
  const filled = WORK.filter((f) => task[f.name]);
  if (!filled.length) return <p className="text-sm text-gray-600">Nothing written yet.</p>;
  return (
    <dl className="space-y-3">
      {filled.map((f) => (
        <div key={f.name}>
          <dt className="text-sm font-medium text-gray-500">{f.name === 'links' ? 'Reference links' : f.label}</dt>
          <dd className="text-sm text-gray-900 whitespace-pre-wrap break-words">
            {f.name !== 'links' ? task[f.name] : task.links.split('\n').filter(Boolean).map((line, i) => (
              /^https?:\/\//i.test(line.trim())
                ? <a key={i} href={line.trim()} target="_blank" rel="noopener noreferrer" className="block text-indigo-700 underline">{line.trim()}</a>
                : <span key={i} className="block">{line}</span>
            ))}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function TaskDialog({ task, userId, manage, people, api, onClose, onChanged }) {
  const writing = task.assignee === userId && isEditable(task);
  const [work, setWork] = useState(() => workOf(task));
  const [plan, setPlan] = useState(() => planOf(task));
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const workChanged = writing && isChanged(work, workOf(task));
  const planChanged = manage && isChanged(plan, planOf(task));
  const close = () => { if (okToDiscard(workChanged || planChanged || remarks)) onClose(); };

  const run = async (action, done, { stay = false } = {}) => {
    setBusy(true);
    setError('');
    try {
      const saved = await action();
      toast.success(done);
      // The server trims what it saves: show exactly that, so the draft does not look unsaved.
      if (stay) setWork(workOf(saved));
      onChanged(stay ? saved : null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const canReview = manage && task.status === 'SUBMITTED';
  const canSendBack = manage && (task.status === 'SUBMITTED' || task.status === 'APPROVED');
  const ownWork = task.assignee === userId;

  return (
    <ModalShell
      titleId="content-task-title"
      title={task.title}
      subtitle={`${format(parseISO(task.date), 'EEEE d MMMM')}, ${task.assignee_name || 'no writer yet'}, ${STATUS[task.status].label.toLowerCase()}`}
      onClose={close}
      busy={busy}
      maxWidth="sm:max-w-3xl"
    >
      <div className="px-5 py-4 space-y-4">
        {task.description && <p className="text-sm text-gray-700 whitespace-pre-wrap">{task.description}</p>}
        {task.review_remarks && (
          <div className={`rounded-lg border px-3 py-2 text-sm ${STATUS[task.status].cell}`}>
            <p className="font-medium text-gray-900">{task.reviewed_by_name || 'Reviewer'} wrote</p>
            <p className="text-gray-800 whitespace-pre-wrap">{task.review_remarks}</p>
          </div>
        )}

        {writing ? (
          <form
            className="space-y-3"
            onSubmit={(e) => { e.preventDefault(); run(() => api.submit(task.id, work), 'Sent for review'); }}
          >
            {WORK.map((f) => (
              <Field key={f.name} label={f.label}>
                {f.rows === 0 ? (
                  <input maxLength={255} value={work[f.name]} onChange={(e) => setWork({ ...work, [f.name]: e.target.value })} className={fieldClass} />
                ) : (
                  <textarea rows={f.rows} value={work[f.name]} onChange={(e) => setWork({ ...work, [f.name]: e.target.value })} className={fieldClass} />
                )}
              </Field>
            ))}
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" disabled={busy || !workChanged} onClick={() => run(() => api.save(task.id, work), 'Draft saved', { stay: true })} className={secondaryButtonClass}>Save draft</button>
              <button type="submit" disabled={busy || !work.content.trim()} className={primaryButtonClass}>Send for review</button>
            </div>
          </form>
        ) : (
          <ReadWork task={task} />
        )}

        {canSendBack && (
          <div className="space-y-2 border-t border-gray-100 pt-4">
            <Field label="Remarks for the writer">
              <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={fieldClass} />
            </Field>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button type="button" disabled={busy || !remarks.trim()} onClick={() => run(() => api.requestChanges(task.id, remarks), 'Changes requested')} className={secondaryButtonClass}>Request changes</button>
              {canReview && !ownWork && (
                <button type="button" disabled={busy} onClick={() => run(() => api.approve(task.id, remarks), 'Approved')} className={primaryButtonClass}>Approve</button>
              )}
            </div>
          </div>
        )}

        <FormMessage>{error}</FormMessage>

        {manage && (
          <details className="border-t border-gray-100 pt-3">
            <summary className="cursor-pointer text-sm font-medium text-indigo-700 min-h-[44px] flex items-center">Change the plan for this day</summary>
            <form
              className="space-y-3 pt-2"
              onSubmit={(e) => { e.preventDefault(); run(() => api.save(task.id, toPlan(plan)), 'Task updated'); }}
            >
              <PlanFields values={plan} set={setPlan} people={people} />
              <div className="flex flex-col-reverse sm:flex-row sm:justify-between gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => { if (window.confirm('Remove this task from this day?')) run(() => api.remove(task.id), 'Task removed'); }}
                  className={`${secondaryButtonClass} text-red-700`}
                >
                  Remove task
                </button>
                <button type="submit" disabled={busy || !planChanged || !plan.title.trim()} className={primaryButtonClass}>Save plan</button>
              </div>
            </form>
          </details>
        )}
      </div>
    </ModalShell>
  );
}
