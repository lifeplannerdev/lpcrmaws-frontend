import React, { useState } from 'react';
import ModalShell from '../handover/ModalShell';
import FormField from '../handover/FormField';
import { inputClass } from '../handover/itemTypes';
import { useAuth } from '../../context/AuthContext';
import { usePermissions } from '../../context/PermissionsContext';
import { useSubmit } from '../../hooks/useSubmit';
import StaffPicker from './StaffPicker';
import { seesAllCompanies } from './access';
import { DialogButtons, FormMessage } from './parts';
import { COMPANIES } from './stages';
import { isChanged, okToDiscard } from './discard';

const valuesOf = (form) => ({
  company: form.company,
  title: form.title.trim(),
  location: form.location.trim(),
  openings: Number(form.openings),
  owner: form.owner[0]?.id ?? null,
});

export default function OpeningDialog({ opening, onSubmit, onClose }) {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const [start] = useState(() => ({
    company: opening?.company || user?.company || '',
    title: opening?.title || '',
    location: opening?.location || '',
    openings: String(opening?.openings ?? 1),
    owner: opening?.owner ? [{ id: opening.owner, name: opening.owner_name }] : [],
  }));
  const [form, setForm] = useState(start);
  const { saving, message, blocked, run, refuse, errorFor } = useSubmit(Object.keys(start), { once: !opening });
  const close = () => { if (okToDiscard(!blocked && isChanged(form, start))) onClose(); };
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    const values = valuesOf(form);
    const problems = {};
    if (!values.title) problems.title = 'Enter a title.';
    if (!values.company) problems.company = 'Choose a company.';
    if (!Number.isInteger(values.openings) || values.openings < 1) problems.openings = 'Enter a whole number, 1 or more.';
    if (Object.keys(problems).length) return refuse(problems);
    if (!opening) return run(() => onSubmit(values));
    const before = valuesOf(start);
    const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== before[k]));
    return Object.keys(changed).length ? run(() => onSubmit(changed)) : onClose();
  };

  const input = (field, label, props = {}) => (
    <FormField id={`opening-${field}`} label={label} required={props.required} error={errorFor(field)}>
      {(d) => (
        <input
          id={`opening-${field}`}
          type="text"
          {...props}
          value={form[field]}
          onChange={set(field)}
          aria-describedby={d}
          aria-invalid={!!errorFor(field)}
          className={`${inputClass} min-h-[44px]`}
        />
      )}
    </FormField>
  );

  return (
    <ModalShell titleId="opening-dialog-title" title={opening ? 'Edit opening' : 'Add opening'} onClose={close} busy={saving}>
      <form onSubmit={submit} noValidate className="p-5 space-y-4">
        <FormMessage>{message}</FormMessage>
        {input('title', 'Title', { required: true })}
        <div className="grid sm:grid-cols-2 gap-4">
          {input('location', 'Location')}
          {input('openings', 'Places', { type: 'number', min: 1, step: 1, required: true })}
        </div>
        {(seesAllCompanies(hasPermission) || !start.company) && (
          <FormField id="opening-company" label="Company" required error={errorFor('company')}>
            {(d) => (
              <select id="opening-company" value={form.company} onChange={(e) => setForm((f) => ({ ...f, company: e.target.value, owner: [] }))} aria-describedby={d} className={`${inputClass} min-h-[44px]`}>
                <option value="" disabled>Choose a company</option>
                {COMPANIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            )}
          </FormField>
        )}
        <StaffPicker id="opening-owner" label="Owner" company={form.company} selected={form.owner} onChange={(owner) => setForm((f) => ({ ...f, owner }))} error={errorFor('owner')} />
        <DialogButtons saving={saving} label={opening ? 'Save' : 'Add'} savingLabel="Saving..." blocked={blocked} onCancel={close} />
      </form>
    </ModalShell>
  );
}
