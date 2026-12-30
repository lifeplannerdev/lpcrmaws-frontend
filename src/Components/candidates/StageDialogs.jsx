import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import ModalShell from '../handover/ModalShell';
import FormField from '../handover/FormField';
import { inputClass } from '../handover/itemTypes';
import { usePermissions } from '../../context/PermissionsContext';
import { useSubmit } from '../../hooks/useSubmit';
import StaffPicker from './StaffPicker';
import { DialogButtons, FormMessage, focusRing } from './parts';
import { okToDiscard } from './discard';

export function RejectDialog({ candidate, onSubmit, onClose }) {
  const [reason, setReason] = useState('');
  const { saving, message, run, refuse, errorFor } = useSubmit(['reason']);
  const close = () => { if (okToDiscard(Boolean(reason.trim()))) onClose(); };

  const submit = (e) => {
    e.preventDefault();
    if (!reason.trim()) return refuse({ reason: 'Enter a reason.' });
    return run(() => onSubmit(reason.trim()));
  };

  return (
    <ModalShell titleId="reject-title" title={`Reject ${candidate.name}`} onClose={close} busy={saving}>
      <form onSubmit={submit} noValidate className="p-5 space-y-4">
        <FormMessage>{message}</FormMessage>
        <FormField id="reject-reason" label="Reason" required error={errorFor('reason')} hint="Kept in the candidate's history.">
          {(d) => (
            <textarea
              id="reject-reason"
              rows={3}
              autoFocus
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-describedby={d}
              aria-invalid={!!errorFor('reason')}
              className={inputClass}
            />
          )}
        </FormField>
        <DialogButtons danger saving={saving} label="Reject" savingLabel="Rejecting..." onCancel={close} />
      </form>
    </ModalShell>
  );
}

const staffPrefill = ({ name, email, phone, company }) => {
  const [firstName, ...rest] = name.trim().split(/\s+/);
  return { firstName, lastName: rest.join(' '), email: email || '', personalPhone: phone || '', company };
};

export function HireDialog({ candidate, onSubmit, onClose }) {
  const { hasPermission } = usePermissions();
  const [person, setPerson] = useState([]);
  const { saving, message, run, refuse, errorFor } = useSubmit(['user_id']);
  // The staff form itself opens only with an edit right; the server also needs staff:create.
  const canAddStaff = hasPermission('staff:create') && (hasPermission('staff:edit_any') || hasPermission('staff:edit_tenant'));

  const submit = (e) => {
    e.preventDefault();
    if (!person.length) return refuse({ user_id: 'Choose the staff record.' });
    return run(() => onSubmit(person[0].id));
  };

  return (
    <ModalShell titleId="hire-title" title={`Hire ${candidate.name}`} subtitle="Link the staff record of the person who joined" onClose={onClose} busy={saving}>
      <form onSubmit={submit} noValidate className="p-5 space-y-4">
        <FormMessage>{message}</FormMessage>
        <StaffPicker
          id="hire-staff"
          purpose="hire"
          label="Staff record"
          required
          selected={person}
          onChange={setPerson}
          company={candidate.company}
          error={errorFor('user_id')}
        />
        {canAddStaff && (
          <p className="text-sm text-gray-600">
            No staff record yet?{' '}
            <Link to="/staff/create" state={{ prefill: staffPrefill(candidate) }} className={`text-indigo-700 underline font-medium rounded ${focusRing}`}>
              Add staff
            </Link>{' '}
            first, then come back to finish hiring.
          </p>
        )}
        <DialogButtons saving={saving} label="Mark as hired" savingLabel="Saving..." onCancel={onClose} />
      </form>
    </ModalShell>
  );
}
