import React, { useMemo, useRef, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAssetSpacesApi } from '../../hooks/useAssetSpacesApi';
import ModalShell from '../handover/ModalShell';
import Field from '../handover/FormField';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '../handover/itemTypes';
import { assetQuantity, groupRooms, isBulk } from './assetHelpers';

export default function MoveDialog({ asset, locations, onDone, onClose }) {
  const api = useAssetSpacesApi();
  const bulk = isBulk(asset);
  const available = assetQuantity(asset);
  const [target, setTarget] = useState('');
  const [quantity, setQuantity] = useState(String(available));
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const targetRef = useRef(null);

  useEffect(() => {
    targetRef.current?.focus();
  }, []);

  const groups = useMemo(
    () => groupRooms((locations || []).filter((l) => Number(l.id) !== Number(asset.assigned_location))),
    [locations, asset.assigned_location],
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const next = {};
    if (!target) next.target = 'Choose a target room.';
    const qty = Number(quantity);
    if (bulk && (!Number.isInteger(qty) || qty < 1 || qty > available)) {
      next.quantity = `Quantity must be between 1 and ${available}.`;
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    const payload = { to_location: Number(target) };
    if (bulk) payload.quantity = qty;
    payload.reason = reason.trim();
    setSaving(true);
    try {
      const updated = await api.moveAsset(asset.id, payload);
      onDone?.(updated);
    } catch (err) {
      setFormError(err.message || 'Could not move this asset.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell titleId="move-asset-title" title="Move asset" subtitle={asset.name} onClose={onClose} busy={saving}>
      <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
        <Field id="move-target" label="Target room" required error={errors.target}>
          {(describedBy) => (
            <select
              id="move-target"
              ref={targetRef}
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={errors.target ? 'true' : undefined}
              className={inputClass}
            >
              <option value="">Select a room</option>
              {groups.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.rooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
        </Field>

        {bulk && (
          <Field id="move-qty" label="Quantity to move" required error={errors.quantity} hint={`${available} available in this line.`}>
            {(describedBy) => (
              <input
                id="move-qty"
                type="number"
                inputMode="numeric"
                min={1}
                max={available}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                aria-describedby={describedBy}
                aria-invalid={errors.quantity ? 'true' : undefined}
                className={inputClass}
              />
            )}
          </Field>
        )}

        <Field id="move-reason" label="Reason (optional)">
          {(describedBy) => (
            <input
              id="move-reason"
              type="text"
              maxLength={200}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-describedby={describedBy}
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
            Move
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
