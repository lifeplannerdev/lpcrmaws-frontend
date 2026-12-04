import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useApi } from '../../context/ApiContext';
import { useHandoverApi } from '../../hooks/useHandoverApi';
import ModalShell from './ModalShell';
import Field from './FormField';
import { splitServerErrors } from './serverErrors';
import {
  ITEM_TYPES,
  TYPE_ORDER,
  PHONE_KINDS,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
} from './itemTypes';

const EMPTY = {
  item_type: 'LOGIN',
  title: '',
  details: '',
  credential: '',
  asset: '',
  phone_number: '',
  phone_kind: 'SIM',
  voxbay_ref: '',
  url: '',
};

const fromItem = (item) => ({
  ...EMPTY,
  item_type: item.item_type,
  title: item.title || '',
  details: item.details || '',
  credential: item.credential ?? '',
  asset: item.asset ?? '',
  phone_number: item.phone_number || '',
  phone_kind: item.phone_kind || 'SIM',
  voxbay_ref: item.voxbay_ref || '',
  url: item.url || '',
});

const isValidUrl = (value) => {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
};

const asArray = (data) => (Array.isArray(data) ? data : data?.results || []);

// Server field names this form renders for each type; anything else is shown in the alert.
const RENDERED_FIELDS = {
  base: ['item_type', 'title', 'details'],
  LOGIN: ['credential'],
  MAILBOX: ['credential'],
  PHONE: ['phone_number', 'phone_kind', 'voxbay_ref'],
  DEVICE: ['asset'],
  LINK: ['url'],
  FILE: ['file'],
};

// Fields sent for each item type (besides title/details which apply to all).
const buildPayload = (form, file) => {
  const payload = { item_type: form.item_type, title: form.title.trim(), details: form.details };
  switch (form.item_type) {
    case 'LOGIN':
    case 'MAILBOX':
      if (form.credential !== '') payload.credential = Number(form.credential);
      break;
    case 'PHONE':
      payload.phone_number = form.phone_number.trim();
      payload.phone_kind = form.phone_kind;
      if (form.voxbay_ref.trim()) payload.voxbay_ref = form.voxbay_ref.trim();
      break;
    case 'DEVICE':
      if (form.asset !== '') payload.asset = Number(form.asset);
      break;
    case 'LINK':
      payload.url = form.url.trim();
      break;
    default:
      break;
  }
  return { payload, file };
};

const toFormData = (payload, file) => {
  const fd = new FormData();
  Object.entries(payload).forEach(([k, v]) => fd.append(k, v));
  if (file) fd.append('file', file);
  return fd;
};

// `caseId` switches to add-to-case mode: the item is created through the case (held by the leaver).
export default function ItemFormModal({ open, onClose, holder, item, onSaved, caseId }) {
  const { authFetch, apiBaseUrl } = useApi();
  const api = useHandoverApi();
  const editing = !!item;

  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [credentials, setCredentials] = useState(null); // null = loading, false = failed
  const [assets, setAssets] = useState(null);
  const titleRef = useRef(null);

  // Reset when opened.
  useEffect(() => {
    if (!open) return;
    setForm(item ? fromItem(item) : caseId ? { ...EMPTY, item_type: 'FILE' } : EMPTY);
    setFile(null);
    setErrors({});
    setFormError('');
    setSaving(false);
  }, [open, item, caseId]);

  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open]);

  // Pickers: only title/username/name/serial are read, never secrets.
  const needsCredential = open && (form.item_type === 'LOGIN' || form.item_type === 'MAILBOX');
  const needsAsset = open && form.item_type === 'DEVICE';

  useEffect(() => {
    if (!needsCredential || credentials !== null) return;
    let cancelled = false;
    authFetch(`${apiBaseUrl}/credentials/`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((data) => !cancelled && setCredentials(asArray(data)))
      .catch(() => !cancelled && setCredentials(false));
    return () => { cancelled = true; };
  }, [needsCredential, credentials, authFetch, apiBaseUrl]);

  useEffect(() => {
    if (!needsAsset || assets !== null) return;
    let cancelled = false;
    authFetch(`${apiBaseUrl}/assets/`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((data) => !cancelled && setAssets(asArray(data)))
      .catch(() => !cancelled && setAssets(false));
    return () => { cancelled = true; };
  }, [needsAsset, assets, authFetch, apiBaseUrl]);

  if (!open) return null;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const fieldError = (key) => (errors[key] ? [].concat(errors[key]).join(' ') : undefined);

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next.title = 'Enter a title.';
    if (form.item_type === 'LINK' && !isValidUrl(form.url.trim())) {
      next.url = 'Enter a full link starting with http:// or https://.';
    }
    if (form.item_type === 'FILE' && !editing && !file) next.file = 'Choose a file to upload.';
    return next;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const local = validate();
    setErrors(local);
    setFormError('');
    if (Object.keys(local).length) return;

    const { payload } = buildPayload(form, file);
    const useFile = form.item_type === 'FILE' && file;
    setSaving(true);
    try {
      let saved;
      if (editing) {
        saved = await api.updateItem(
          item.id,
          useFile ? toFormData(payload, file) : payload,
        );
      } else if (caseId) {
        saved = await api.addItemToCase(caseId, useFile ? toFormData(payload, file) : payload);
      } else {
        const body = { holder: holder.id, ...payload };
        saved = await api.createItem(
          useFile ? toFormData(body, file) : body,
        );
      }
      onSaved?.(saved);
      onClose();
    } catch (err) {
      const shown = [...RENDERED_FIELDS.base, ...(RENDERED_FIELDS[form.item_type] || [])];
      const { fields, message } = splitServerErrors(err, shown, 'Could not save the item.');
      setErrors(fields);
      setFormError(message);
    } finally {
      setSaving(false);
    }
  };

  const type = form.item_type;
  const typeLabel = ITEM_TYPES[type]?.label || 'Item';

  const title = editing ? `Edit ${typeLabel.toLowerCase()}` : caseId ? 'Add to this case' : 'Add item';

  return (
    <ModalShell
      titleId="item-form-title"
      title={title}
      subtitle={holder?.name ? `Held by ${holder.name}` : undefined}
      onClose={onClose}
      busy={saving}
    >
      <form onSubmit={handleSubmit} noValidate className="px-5 py-4 space-y-4">
        {formError && (
          <div role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {formError}
          </div>
        )}

        <Field id="item-type" label="Item type" error={fieldError('item_type')}>
          {(d) => (
            <select
              id="item-type"
              value={type}
              onChange={set('item_type')}
              disabled={editing}
              aria-describedby={d}
              className={inputClass}
            >
              {TYPE_ORDER.map((t) => (
                <option key={t} value={t}>{ITEM_TYPES[t].label}</option>
              ))}
            </select>
          )}
        </Field>

        <Field id="item-title" label="Title" required error={fieldError('title')}>
          {(d) => (
            <input
              id="item-title"
              ref={titleRef}
              type="text"
              value={form.title}
              onChange={set('title')}
              aria-describedby={d}
              aria-invalid={!!errors.title}
              className={inputClass}
            />
          )}
        </Field>

        {(type === 'LOGIN' || type === 'MAILBOX') && (
          <Field
            id="item-credential"
            label="Vault entry"
            error={fieldError('credential')}
            hint="Only the title and username are shown. Passwords stay in the vault."
          >
            {(d) =>
              credentials === false ? (
                <input
                  id="item-credential"
                  type="number"
                  min="1"
                  value={form.credential}
                  onChange={set('credential')}
                  aria-describedby={d}
                  placeholder="Vault entry ID"
                  className={inputClass}
                />
              ) : (
                <select
                  id="item-credential"
                  value={form.credential}
                  onChange={set('credential')}
                  aria-describedby={d}
                  className={inputClass}
                >
                  <option value="">
                    {credentials === null ? 'Loading vault entries...' : 'No vault entry'}
                  </option>
                  {(credentials || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {[c.title, c.username].filter(Boolean).join(' / ')}
                    </option>
                  ))}
                </select>
              )
            }
          </Field>
        )}

        {type === 'PHONE' && (
          <>
            <Field id="item-phone" label="Phone number" error={fieldError('phone_number')}>
              {(d) => (
                <input
                  id="item-phone"
                  type="tel"
                  value={form.phone_number}
                  onChange={set('phone_number')}
                  aria-describedby={d}
                  aria-invalid={!!errors.phone_number}
                  className={inputClass}
                />
              )}
            </Field>
            <Field id="item-phone-kind" label="Phone kind" error={fieldError('phone_kind')}>
              {(d) => (
                <select
                  id="item-phone-kind"
                  value={form.phone_kind}
                  onChange={set('phone_kind')}
                  aria-describedby={d}
                  className={inputClass}
                >
                  {PHONE_KINDS.map((k) => (
                    <option key={k.value} value={k.value}>{k.label}</option>
                  ))}
                </select>
              )}
            </Field>
            <Field id="item-voxbay" label="Voxbay reference" error={fieldError('voxbay_ref')} hint="Optional.">
              {(d) => (
                <input
                  id="item-voxbay"
                  type="text"
                  value={form.voxbay_ref}
                  onChange={set('voxbay_ref')}
                  aria-describedby={d}
                  className={inputClass}
                />
              )}
            </Field>
          </>
        )}

        {type === 'DEVICE' && (
          <Field id="item-asset" label="Asset" error={fieldError('asset')}>
            {(d) =>
              assets === false ? (
                <input
                  id="item-asset"
                  type="number"
                  min="1"
                  value={form.asset}
                  onChange={set('asset')}
                  aria-describedby={d}
                  placeholder="Asset ID"
                  className={inputClass}
                />
              ) : (
                <select
                  id="item-asset"
                  value={form.asset}
                  onChange={set('asset')}
                  aria-describedby={d}
                  className={inputClass}
                >
                  <option value="">
                    {assets === null ? 'Loading assets...' : 'No asset'}
                  </option>
                  {(assets || []).map((a) => (
                    <option key={a.id} value={a.id}>
                      {[a.name, a.serial_number].filter(Boolean).join(' / ')}
                    </option>
                  ))}
                </select>
              )
            }
          </Field>
        )}

        {type === 'LINK' && (
          <Field id="item-url" label="Link" required error={fieldError('url')}>
            {(d) => (
              <input
                id="item-url"
                type="url"
                value={form.url}
                onChange={set('url')}
                aria-describedby={d}
                aria-invalid={!!errors.url}
                placeholder="https://"
                className={inputClass}
              />
            )}
          </Field>
        )}

        {type === 'FILE' && (
          <Field
            id="item-file"
            label="File"
            required={!editing}
            error={fieldError('file')}
            hint={editing ? 'Choose a file only if you want to replace the current one.' : undefined}
          >
            {(d) => (
              <input
                id="item-file"
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                aria-describedby={d}
                className="block w-full text-sm text-gray-700 file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-medium"
              />
            )}
          </Field>
        )}

        <Field id="item-details" label="Details" error={fieldError('details')} hint="Notes the next person needs.">
          {(d) => (
            <textarea
              id="item-details"
              rows={3}
              value={form.details}
              onChange={set('details')}
              aria-describedby={d}
              className={inputClass}
            />
          )}
        </Field>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} disabled={saving} className={`${secondaryButtonClass} disabled:opacity-50`}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={primaryButtonClass}>
            {saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            {saving ? 'Saving...' : 'Save item'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
