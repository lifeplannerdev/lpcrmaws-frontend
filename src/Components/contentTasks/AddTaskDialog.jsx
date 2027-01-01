import React, { useState } from 'react';
import toast from 'react-hot-toast';
import ModalShell from '../handover/ModalShell';
import { DialogButtons, FormMessage } from '../candidates/parts';
import { isChanged, okToDiscard } from '../candidates/discard';
import PlanFields, { Field, fieldClass } from './PlanFields';
import { toPlan } from './constants';

export default function AddTaskDialog({ date, people, api, onClose, onAdded }) {
  const [start] = useState({ title: '', description: '', content_type: 'OTHER', assignee: '', date });
  const [values, setValues] = useState(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.add({ ...toPlan(values), date: values.date });
      toast.success('Task added');
      onAdded();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <ModalShell titleId="add-task-title" title="Add a task" subtitle="For one day only" busy={busy} onClose={() => { if (okToDiscard(isChanged(values, start))) onClose(); }}>
      <form onSubmit={save} className="px-5 py-4 space-y-3">
        <PlanFields values={values} set={setValues} people={people} />
        <Field label="Due on">
          <input type="date" required value={values.date} onChange={(e) => setValues({ ...values, date: e.target.value })} className={fieldClass} />
        </Field>
        <FormMessage>{error}</FormMessage>
        <DialogButtons saving={busy} label="Add task" savingLabel="Adding" onCancel={onClose} />
      </form>
    </ModalShell>
  );
}
