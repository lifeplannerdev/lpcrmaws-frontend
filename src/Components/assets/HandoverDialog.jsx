import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useAssetSpacesApi } from '../../hooks/useAssetSpacesApi';
import ModalShell from '../handover/ModalShell';
import Field from '../handover/FormField';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '../handover/itemTypes';
import { NO_RECIPIENT_REASONS, assetQuantity, isBulk, personName } from './assetHelpers';

const managerOf = (asset, locations) => {
  const fromAsset = asset.assigned_location_details?.assigned_to_details;
  if (fromAsset) return fromAsset;
  const room = (locations || []).find((l) => Number(l.id) === Number(asset.assigned_location));
  return room?.assigned_to_details || null;
};

export default function HandoverDialog({ asset, employees, locations, onDone, onClose }) {
  const api = useAssetSpacesApi();
  const bulk = isBulk(asset);
  const total = assetQuantity(asset);
  const manager = managerOf(asset, locations);
  const managerName = manager ? personName(manager) : '';

  const [recipient, setRecipient] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const firstRef = useRef(null);

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const noRecipient = bulk || !recipient;
  const recipientUser = (employees || []).find((e) => String(e.id) === String(recipient));

  const outcomeText = (handover) => {
    if (handover.status === 'PENDING') {
      return `Waiting for ${recipientUser ? personName(recipientUser) : 'the recipient'} to accept`;
    }
    if (handover.fallback === 'SPACE_MANAGER') {
      return managerName ? `Moved to ${managerName}` : 'Moved to the Space Manager';
    }
    if (handover.fallback === 'POOL') return 'Moved to the unassigned pool';
    return 'Handover completed';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (noRecipient && !reason) {
      setErrors({ reason: 'Choose why there is no recipient.' });
      return;
    }
    setErrors({});
    const payload = { asset: asset.id, quantity: noRecipient ? total : 1 };
    if (noRecipient) {
      payload.no_recipient_reason = reason;
      if (note.trim()) payload.no_recipient_note = note.trim();
    } else {
      payload.to_holder = Number(recipient);
    }
    setSaving(true);
    try {
      const handover = await api.startHandover(payload);
      setResult({ handover, text: outcomeText(handover) });
    } catch (err) {
      setFormError(err.message || 'Could not start the handover.');
    } finally {
      setSaving(false);
    }
  };

  if (result) {
    return (
      <ModalShell titleId="handover-title" title="Handover started" subtitle={asset.name} onClose={() => onDone?.(result.handover)}>
        <div className="p-5 space-y-4">
          <p role="status" className="flex items-start gap-2 text-sm text-gray-900">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{result.text}</span>
          </p>
          <div className="flex justify-end">
            <button type="button" autoFocus onClick={() => onDone?.(result.handover)} className={primaryButtonClass}>Done</button>
          </div>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell titleId="handover-title" title="Hand over asset" subtitle={asset.name} onClose={onClose} busy={saving}>
      <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
        {!bulk && (
          <Field id="handover-recipient" label="Recipient (optional)" hint="Leave empty to send it to the Space Manager or the pool.">
            {(describedBy) => (
              <select
                id="handover-recipient"
                ref={firstRef}
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                aria-describedby={describedBy}
                className={inputClass}
              >
                <option value="">No recipient</option>
                {(employees || []).map((emp) => (
                  <option key={emp.id} value={emp.id}>{personName(emp)}</option>
                ))}
              </select>
            )}
          </Field>
        )}

        {bulk && (
          <p className="text-sm text-gray-600 bg-gray-50 border border-gray-200 rounded-xl p-3">
            Bulk items cannot be held by a person. Quantity: the whole line ({total}).
          </p>
        )}

        {noRecipient && (
          <>
            <p className="text-sm text-indigo-800 bg-indigo-50 border border-indigo-100 rounded-xl p-3">
              {managerName ? `Will go to ${managerName} or the unassigned pool` : 'Will go to the unassigned pool'}
            </p>
            <Field id="handover-reason" label="Reason" required error={errors.reason}>
              {(describedBy) => (
                <select
                  id="handover-reason"
                  ref={bulk ? firstRef : undefined}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  aria-describedby={describedBy}
                  aria-invalid={errors.reason ? 'true' : undefined}
                  className={inputClass}
                >
                  <option value="">Select a reason</option>
                  {NO_RECIPIENT_REASONS.map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </select>
              )}
            </Field>
            <Field id="handover-note" label="Note (optional)">
              {(describedBy) => (
                <textarea
                  id="handover-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  aria-describedby={describedBy}
                  className={inputClass}
                />
              )}
            </Field>
          </>
        )}

        {formError && (
          <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">{formError}</p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className={secondaryButtonClass}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButtonClass}>
            {saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            Hand over
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
