import React, { useState } from 'react';
import ModalShell from '../handover/ModalShell';
import FormField from '../handover/FormField';
import { inputClass } from '../handover/itemTypes';
import { useSubmit } from '../../hooks/useSubmit';
import StaffPicker from './StaffPicker';
import { DialogButtons, FormMessage } from './parts';
import { INTERVIEW_MODES } from './stages';
import { isChanged, okToDiscard } from './discard';
import { indiaInputToIso, isoToIndiaInput } from './format';

const FIELDS = ['at', 'mode', 'place', 'interviewers'];

// Without `interview` it schedules a new one; with it only the changed fields are sent.
export default function InterviewDialog({ candidate, interview, onSubmit, onClose }) {
  const [start] = useState(() => ({
    at: isoToIndiaInput(interview?.at),
    mode: interview?.mode || 'in_person',
    place: interview?.place || '',
    interviewers: interview?.interviewers || [],
  }));
  const [form, setForm] = useState(start);
  const { saving, message, blocked, run, refuse, errorFor } = useSubmit(FIELDS, { once: !interview });
  const close = () => { if (okToDiscard(!blocked && isChanged(form, start))) onClose(); };
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.at) return refuse({ at: 'Choose the date and time.' });
    const ids = (people) => people.map((p) => p.id);
    const values = { at: indiaInputToIso(form.at), mode: form.mode, place: form.place.trim(), interviewers: ids(form.interviewers) };
    if (interview) {
      if (form.at === start.at) delete values.at;
      if (form.mode === start.mode) delete values.mode;
      if (values.place === start.place) delete values.place;
      if (String(ids(form.interviewers).sort()) === String(ids(start.interviewers).sort())) delete values.interviewers;
      if (!Object.keys(values).length) return onClose();
    }
    return run(() => onSubmit(values));
  };

  return (
    <ModalShell titleId="interview-title" title={interview ? 'Change interview' : 'Schedule interview'} subtitle={candidate.name} onClose={close} busy={saving}>
      <form onSubmit={submit} noValidate className="p-5 space-y-4">
        <FormMessage>{message}</FormMessage>
        <div className="grid sm:grid-cols-2 gap-4">
          <FormField id="interview-at" label="Date and time" required error={errorFor('at')} hint="India time">
            {(d) => <input id="interview-at" type="datetime-local" value={form.at} onChange={set('at')} aria-describedby={d} aria-invalid={!!errorFor('at')} className={`${inputClass} min-h-[44px]`} />}
          </FormField>
          <FormField id="interview-mode" label="How" error={errorFor('mode')}>
            {(d) => (
              <select id="interview-mode" value={form.mode} onChange={set('mode')} aria-describedby={d} className={`${inputClass} min-h-[44px]`}>
                {Object.entries(INTERVIEW_MODES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            )}
          </FormField>
        </div>
        <FormField id="interview-place" label="Place or link" error={errorFor('place')}>
          {(d) => <input id="interview-place" value={form.place} onChange={set('place')} aria-describedby={d} className={`${inputClass} min-h-[44px]`} />}
        </FormField>
        <StaffPicker
          id="interview-people"
          label="Interviewers"
          multiple
          purpose="interviewer"
          company={candidate.company}
          selected={form.interviewers}
          onChange={(interviewers) => setForm((f) => ({ ...f, interviewers }))}
          error={errorFor('interviewers')}
          hint="They get a notification."
        />
        <DialogButtons saving={saving} label={interview ? 'Save' : 'Schedule'} savingLabel="Saving..." blocked={blocked} onCancel={close} />
      </form>
    </ModalShell>
  );
}
