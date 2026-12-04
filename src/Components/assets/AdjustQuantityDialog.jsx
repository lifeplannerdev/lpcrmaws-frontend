import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAssetSpacesApi } from '../../hooks/useAssetSpacesApi';
import ModalShell from '../handover/ModalShell';
import Field from '../handover/FormField';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '../handover/itemTypes';
import { assetQuantity } from './assetHelpers';

export default function AdjustQuantityDialog({ asset, onDone, onClose }) {
  const api = useAssetSpacesApi();
  const current = assetQuantity(asset);
  const [quantity, setQuantity] = useState(String(current));
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const qtyRef = useRef(null);

  useEffect(() => {
    qtyRef.current?.focus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const next = {};
    const qty = Number(quantity);
    if (quantity === '' || !Number.isInteger(qty) || qty < 0) next.quantity = 'Enter a whole number, 0 or more.';
    else if (qty === current) next.quantity = 'That is already the current quantity.';
    if (!reason.trim()) next.reason = 'A reason is required.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const updated = await api.adjustQuantity(asset.id, { quantity: qty, reason: reason.trim() });
      onDone?.(updated);
    } catch (err) {
      setFormError(err.message || 'Could not change the quantity.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell titleId="adjust-qty-title" title="Adjust quantity" subtitle={asset.name} onClose={onClose} busy={saving}>
      <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
        <Field id="adjust-qty" label="New quantity" required error={errors.quantity} hint={`Currently ${current}.`}>
          {(describedBy) => (
            <input
              id="adjust-qty"
              ref={qtyRef}
              type="number"
              inputMode="numeric"
              min={0}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={errors.quantity ? 'true' : undefined}
              className={inputClass}
            />
          )}
        </Field>

        <Field id="adjust-reason" label="Reason" required error={errors.reason}>
          {(describedBy) => (
            <input
              id="adjust-reason"
              type="text"
              maxLength={200}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={errors.reason ? 'true' : undefined}
              className={inputClass}
            />
          )}
        </Field>

        {formError && (
          <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl p-3">{formError}</p>
        )}

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving} className={secondaryButtonClass}>Cancel</button>
          <button type="submit" disabled={saving} className={primaryButtonClass}>
            {saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            Save quantity
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
