import React, { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import ModalShell from '../handover/ModalShell';
import { primaryButtonClass, secondaryButtonClass } from '../handover/itemTypes';
import { DialogButtons, ErrorPanel, FormMessage, RowsSkeleton, focusRing } from '../candidates/parts';
import { useLoad } from '../../hooks/useLoad';
import PlanFields from './PlanFields';
import { toPlan } from './constants';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const BLANK = { title: '', description: '', content_type: 'OTHER', assignee: '', weekdays: [0, 1, 2, 3, 4], is_active: true };

function TemplateForm({ template, people, api, onSaved, onCancel }) {
  const [values, setValues] = useState(template);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggle = (day) => setValues({
    ...values,
    weekdays: values.weekdays.includes(day) ? values.weekdays.filter((d) => d !== day) : [...values.weekdays, day],
  });

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = { ...toPlan(values), weekdays: values.weekdays, is_active: values.is_active };
    try {
      await (values.id ? api.updateTemplate(values.id, body) : api.addTemplate(body));
      toast.success('Repeating task saved');
      onSaved();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-3">
      <PlanFields values={values} set={setValues} people={people} />
      <fieldset>
        <legend className="text-sm font-medium text-gray-800 mb-1">Due every</legend>
        <div className="flex flex-wrap gap-x-4">
          {DAYS.map((name, day) => (
            <label key={name} className="inline-flex items-center gap-2 min-h-[44px] text-sm">
              <input type="checkbox" checked={values.weekdays.includes(day)} onChange={() => toggle(day)} />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      {values.id && (
        <label className="flex items-center gap-2 min-h-[44px] text-sm">
          <input type="checkbox" checked={values.is_active} onChange={(e) => setValues({ ...values, is_active: e.target.checked })} />
          Keep repeating
        </label>
      )}
      <p className="text-sm text-gray-600">Changes apply from today to tasks nobody has started.</p>
      <FormMessage>{error}</FormMessage>
      <DialogButtons saving={busy} label="Save" savingLabel="Saving" onCancel={onCancel} />
    </form>
  );
}

export default function RepeatingDialog({ people, api, onClose, onChanged }) {
  const [page, setPage] = useState(1);
  const { data, error, reload } = useLoad(useCallback(() => api.templates(page), [api, page]));
  const [editing, setEditing] = useState(null);

  const saved = () => {
    setEditing(null);
    reload();
    onChanged();
  };

  const describe = (t) => [t.assignee_name || 'No writer yet', t.weekdays.map((d) => DAYS[d]).join(', '), !t.is_active && 'Stopped']
    .filter(Boolean).join('. ');

  return (
    <ModalShell titleId="repeating-title" title="Repeating tasks" subtitle="What comes up every week" onClose={onClose} maxWidth="sm:max-w-2xl">
      <div className="px-5 py-4 space-y-3">
        {editing ? (
          <TemplateForm template={editing} people={people} api={api} onSaved={saved} onCancel={() => setEditing(null)} />
        ) : (
          <>
            {error && <ErrorPanel title="Could not load repeating tasks." error={error} onRetry={reload} />}
            {!error && !data && <RowsSkeleton rows={3} label="Loading repeating tasks" />}
            {data && (
              <ul className="divide-y divide-gray-100">
                {data.results.map((t) => (
                  <li key={t.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 break-words">{t.title}</p>
                      <p className="text-sm text-gray-600">{describe(t)}</p>
                    </div>
                    <button type="button" aria-label={`Edit ${t.title}`} onClick={() => setEditing({ ...t, assignee: t.assignee ?? '' })} className={`px-3 min-h-[44px] rounded-lg text-sm font-medium text-indigo-700 hover:bg-indigo-50 ${focusRing}`}>Edit</button>
                  </li>
                ))}
              </ul>
            )}
            {data && (data.previous || data.next) && (
              <div className="flex gap-2">
                <button type="button" disabled={!data.previous} onClick={() => setPage(page - 1)} className={secondaryButtonClass}>Previous</button>
                <button type="button" disabled={!data.next} onClick={() => setPage(page + 1)} className={secondaryButtonClass}>Next</button>
              </div>
            )}
            <button type="button" onClick={() => setEditing(BLANK)} className={primaryButtonClass}>Add repeating task</button>
          </>
        )}
      </div>
    </ModalShell>
  );
}
