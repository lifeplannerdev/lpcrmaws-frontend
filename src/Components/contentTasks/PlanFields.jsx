import React from 'react';
import { inputClass } from '../handover/itemTypes';
import { CONTENT_TYPES } from './constants';

export const fieldClass = `${inputClass} bg-white`;

export function Field({ label, children }) {
  return (
    <label className="block text-sm font-medium text-gray-800">
      {label}
      <div className="mt-1 font-normal">{children}</div>
    </label>
  );
}

// Title, brief, type and writer: shared by one-off tasks and repeating ones.
export default function PlanFields({ values, set, people }) {
  const change = (name) => (e) => set({ ...values, [name]: e.target.value });
  const gone = values.assignee && !people.some((p) => String(p.id) === String(values.assignee));
  return (
    <>
      <Field label="Title">
        <input required maxLength={200} value={values.title} onChange={change('title')} className={fieldClass} />
      </Field>
      <Field label="What to do">
        <textarea rows={2} value={values.description} onChange={change('description')} className={fieldClass} />
      </Field>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Kind of content">
          <select value={values.content_type} onChange={change('content_type')} className={fieldClass}>
            {CONTENT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </Field>
        <Field label="Writer">
          <select value={values.assignee ?? ''} onChange={change('assignee')} className={fieldClass}>
            <option value="">Not decided</option>
            {gone && <option value={values.assignee}>Current writer (no access)</option>}
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
      </div>
    </>
  );
}
