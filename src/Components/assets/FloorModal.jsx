import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAssetSpacesApi } from '../../hooks/useAssetSpacesApi';
import ModalShell from '../handover/ModalShell';
import Field from '../handover/FormField';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '../handover/itemTypes';

// Creates a floor inside a branch. `level` orders floors (0 = ground).
export default function FloorModal({ branches, defaultBranchId, onSaved, onClose }) {
  const api = useAssetSpacesApi();
  const [branch, setBranch] = useState(defaultBranchId && defaultBranchId !== 'all' ? String(defaultBranchId) : '');
  const [name, setName] = useState('');
  const [level, setLevel] = useState('0');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const branchRef = useRef(null);

  useEffect(() => {
    branchRef.current?.focus();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const next = {};
    if (!branch) next.branch = 'Choose a branch.';
    if (!name.trim()) next.name = 'Enter a floor name.';
    if (level === '' || !Number.isInteger(Number(level))) next.level = 'Level must be a whole number.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const floor = await api.createFloor({ branch: Number(branch), name: name.trim(), level: Number(level) });
      onSaved?.(floor);
    } catch (err) {
      setFormError(err.message || 'Could not save the floor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell titleId="floor-modal-title" title="Add floor" onClose={onClose} busy={saving} maxWidth="sm:max-w-md">
      <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
        <Field id="floor-branch" label="Branch" required error={errors.branch}>
          {(describedBy) => (
            <select
              id="floor-branch"
              ref={branchRef}
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={errors.branch ? 'true' : undefined}
              className={inputClass}
            >
              <option value="">Select a branch</option>
              {(branches || []).map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}
        </Field>
        <Field id="floor-name" label="Floor name" required error={errors.name}>
          {(describedBy) => (
            <input
              id="floor-name"
              type="text"
              placeholder="e.g. Ground floor, First floor"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={errors.name ? 'true' : undefined}
              className={inputClass}
            />
          )}
        </Field>
        <Field id="floor-level" label="Level" error={errors.level} hint="Used for ordering. Ground floor is 0, first floor is 1.">
          {(describedBy) => (
            <input
              id="floor-level"
              type="number"
              inputMode="numeric"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              aria-describedby={describedBy}
              aria-invalid={errors.level ? 'true' : undefined}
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
            Save floor
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
