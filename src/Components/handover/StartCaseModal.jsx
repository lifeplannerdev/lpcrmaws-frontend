import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useApi } from '../../context/ApiContext';
import { useHandoverApi } from '../../hooks/useHandoverApi';
import ModalShell from './ModalShell';
import Field from './FormField';
import { splitServerErrors } from './serverErrors';
import { fetchActiveStaff, personName } from './staff';
import { inputClass, primaryButtonClass, secondaryButtonClass } from './itemTypes';

const EMPTY = {
  leaver: '',
  successor: '',
  last_working_day: '',
  reason: '',
  notes: '',
  deactivate_leaver_on_close: false,
};

const RENDERED_FIELDS = ['leaver', 'successor', 'last_working_day', 'reason', 'notes', 'deactivate_leaver_on_close'];

export default function StartCaseModal({ onClose, onOpened }) {
  const { authFetch, apiBaseUrl } = useApi();
  const api = useHandoverApi();
  const [form, setForm] = useState(EMPTY);
  const [staff, setStaff] = useState(null); // null = loading, false = failed
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const leaverRef = useRef(null);

  useEffect(() => {
    leaverRef.current?.focus();
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchActiveStaff(authFetch, apiBaseUrl, { pageSize: 100 })
      .then((list) => !cancelled && setStaff(list))
      .catch(() => !cancelled && setStaff(false));
    return () => { cancelled = true; };
  }, [authFetch, apiBaseUrl]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const fieldError = (key) => (errors[key] ? [].concat(errors[key]).join(' ') : undefined);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.leaver) {
      setErrors({ leaver: 'Choose who is leaving.' });
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const created = await api.openCase({
        leaver: Number(form.leaver),
        successor: form.successor ? Number(form.successor) : null,
        last_working_day: form.last_working_day || null,
        reason: form.reason.trim(),
        notes: form.notes,
        deactivate_leaver_on_close: form.deactivate_leaver_on_close,
      });
      setSaving(false);
      onOpened(created);
    } catch (err) {
      const { fields, message } = splitServerErrors(err, RENDERED_FIELDS, 'Could not open the case.');
      setErrors(fields);
      setFormError(message);
      setSaving(false);
    }
  };

  const people = staff || [];
  const staffPlaceholder = staff === null ? 'Loading staff...' : staff === false ? 'Could not load staff' : 'Choose a person';

  return (
    <ModalShell titleId="start-case-title" title="Start handover" onClose={onClose} busy={saving}>
      <form onSubmit={handleSubmit} noValidate className="px-5 py-4 space-y-4">
        {formError && (
          <div role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {formError}
          </div>
        )}

        <Field id="case-leaver" label="Leaver" required error={fieldError('leaver')}>
          {(d) => (
            <select
              id="case-leaver"
              ref={leaverRef}
              value={form.leaver}
              onChange={(e) => {
                const leaver = e.target.value;
                // The leaver cannot also be the successor.
                setForm((f) => ({ ...f, leaver, successor: f.successor === leaver ? '' : f.successor }));
              }}
              aria-describedby={d}
              aria-invalid={!!errors.leaver}
              className={inputClass}
            >
              <option value="">{staffPlaceholder}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>{personName(p)}</option>
              ))}
            </select>
          )}
        </Field>

        <Field
          id="case-successor"
          label="Successor"
          error={fieldError('successor')}
          hint="Optional now. Needed before sign-off."
        >
          {(d) => (
            <select
              id="case-successor"
              value={form.successor}
              onChange={set('successor')}
              aria-describedby={d}
              className={inputClass}
            >
              <option value="">{staff === null ? 'Loading staff...' : 'Choose later'}</option>
              {people
                .filter((p) => String(p.id) !== form.leaver)
                .map((p) => (
                  <option key={p.id} value={p.id}>{personName(p)}</option>
                ))}
            </select>
          )}
        </Field>

        <Field id="case-lwd" label="Last working day" error={fieldError('last_working_day')}>
          {(d) => (
            <input
              id="case-lwd"
              type="date"
              value={form.last_working_day}
              onChange={set('last_working_day')}
              aria-describedby={d}
              aria-invalid={!!errors.last_working_day}
              className={inputClass}
            />
          )}
        </Field>

        <Field id="case-reason" label="Reason" error={fieldError('reason')}>
          {(d) => (
            <input
              id="case-reason"
              type="text"
              maxLength={255}
              value={form.reason}
              onChange={set('reason')}
              aria-describedby={d}
              className={inputClass}
            />
          )}
        </Field>

        <Field id="case-notes" label="Notes" error={fieldError('notes')}>
          {(d) => (
            <textarea
              id="case-notes"
              rows={3}
              value={form.notes}
              onChange={set('notes')}
              aria-describedby={d}
              className={inputClass}
            />
          )}
        </Field>

        <div>
          <label className="flex items-start gap-3 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={form.deactivate_leaver_on_close}
              onChange={(e) => setForm((f) => ({ ...f, deactivate_leaver_on_close: e.target.checked }))}
              aria-describedby="case-deactivate-hint"
              className="mt-0.5 h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500"
            />
            <span className="text-sm font-medium text-gray-800">
              Deactivate leaver&apos;s account when the case is closed
            </span>
          </label>
          <p id="case-deactivate-hint" className="ml-8 text-xs text-gray-500">
            You will be asked to confirm again when closing.
          </p>
          {fieldError('deactivate_leaver_on_close') && (
            <p role="alert" className="ml-8 mt-1 text-sm text-red-700">{fieldError('deactivate_leaver_on_close')}</p>
          )}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} disabled={saving} className={secondaryButtonClass}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={primaryButtonClass}>
            {saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            {saving ? 'Opening...' : 'Open case'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
