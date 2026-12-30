import React, { useCallback, useState } from 'react';
import { X } from 'lucide-react';
import FormField from '../handover/FormField';
import { inputClass } from '../handover/itemTypes';
import { useCandidatesApi } from '../../hooks/useCandidatesApi';
import { useDebounced, useLoad } from '../../hooks/useLoad';
import { companyLabel } from './stages';
import { focusRing } from './parts';

const NOTHING = Promise.resolve({ results: [] });

// Search and choose staff. `selected` is a list of {id, name}; The server narrows them to people who fit
// `company` and, with `forInterview`, who may open an interview. Nothing is filtered here: some staff work for every company.
export default function StaffPicker({ id, label, selected, onChange, multiple = false, company, forInterview = false, hint, error, required, floating = false }) {
  const api = useCandidatesApi();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const search = useDebounced(text.trim());
  const load = useCallback(() => (open ? api.staff({ search, company, for: forInterview ? 'interviewer' : '' }) : NOTHING), [api, open, search, company, forInterview]);
  const { data, error: failed, loading, reload } = useLoad(load);

  const options = (data?.results || []).filter((p) => !selected.some((s) => s.id === p.id));
  const choose = (person) => {
    onChange(multiple ? [...selected, person] : [person]);
    setText('');
    if (!multiple) setOpen(false);
  };

  return (
    <div
      className="relative"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation(); // close the list, not the dialog around it
          setOpen(false);
        }
      }}
    >
      <FormField id={id} label={label} hint={hint} error={error} required={required}>
        {(describedBy) => (
          <>
            {selected.length > 0 && (
              <ul className="flex flex-wrap gap-2 mb-2">
                {selected.map((p) => (
                  <li key={p.id} className="inline-flex items-center max-w-full rounded-lg bg-indigo-50 text-indigo-900 text-sm pl-3">
                    <span className="truncate">{p.name}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${p.name}`}
                      onClick={() => onChange(selected.filter((s) => s.id !== p.id))}
                      className={`p-2.5 rounded-lg hover:bg-indigo-100 ${focusRing}`}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {(multiple || selected.length === 0) && (
              <input
                id={id}
                type="search"
                autoComplete="off"
                value={text}
                placeholder="Search staff by name"
                onChange={(e) => { setText(e.target.value); setOpen(true); }}
                onFocus={() => setOpen(true)}
                onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
                aria-describedby={describedBy}
                aria-invalid={!!error}
                className={`${inputClass} min-h-[44px]`}
              />
            )}
          </>
        )}
      </FormField>
      {open && (multiple || selected.length === 0) && (
        <div className={`mt-1 max-h-52 overflow-y-auto bg-white border border-gray-200 rounded-xl p-1 ${floating ? 'absolute inset-x-0 z-20 shadow-lg' : ''}`}>
          {failed && (
            <p role="alert" className="p-2 text-sm text-red-800">
              Could not load staff. <button type="button" onClick={reload} className="underline font-medium">Try again</button>
            </p>
          )}
          {!failed && options.length === 0 && (
            <p role="status" className="p-2 text-sm text-gray-600">{loading ? 'Loading staff...' : 'No staff match this search.'}</p>
          )}
          {!failed && options.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => choose({ id: p.id, name: p.name })}
              className={`w-full text-left px-3 py-2 min-h-[44px] rounded-lg hover:bg-indigo-50 ${focusRing}`}
            >
              <span className="block text-sm font-medium text-gray-900">{p.name}</span>
              <span className="block text-xs text-gray-600">{[p.role, companyLabel(p.company)].filter(Boolean).join(', ')}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
