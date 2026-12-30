import React, { useState } from 'react';
import { FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { inputClass, isSafeUrl, secondaryButtonClass } from '../handover/itemTypes';
import { useSubmit } from '../../hooks/useSubmit';
import { FormMessage, focusRing, panelClass } from './parts';
import { FILE_KINDS } from './stages';
import { FILE_ACCEPT, checkFile, formatWhen } from './format';

function FileLink({ url, children }) {
  if (!isSafeUrl(url)) return <span className="text-sm text-gray-700 break-all">{children}</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={`text-sm font-medium text-indigo-700 hover:underline break-all rounded ${focusRing}`}>
      {children}
    </a>
  );
}

export default function FilesPanel({ candidate, api, write, act, busy }) {
  const [kind, setKind] = useState('resume');
  const [removing, setRemoving] = useState(null);
  const { saving, message, run, refuse, errorFor } = useSubmit(['file', 'kind']);
  const { files, resume_url: resumeUrl } = candidate;
  const canEdit = candidate.can?.edit;
  const showOldResume = resumeUrl && !files.some((f) => f.kind === 'resume');

  const upload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const problem = checkFile(file);
    if (problem) refuse({ file: problem });
    else run(() => write(() => api.uploadFile(candidate.id, file, kind), 'File added'));
    e.target.value = '';
  };

  return (
    <section aria-labelledby="files-heading" className={`${panelClass} p-4 sm:p-6`}>
      <h2 id="files-heading" className="text-lg font-semibold text-gray-900">Resume and files</h2>
      {files.length === 0 && !showOldResume && <p className="mt-2 text-sm text-gray-600">No files yet.</p>}
      <ul className="mt-2 divide-y divide-gray-100">
        {showOldResume && (
          <li className="py-3 flex items-center gap-3">
            <FileText size={18} className="text-gray-500 shrink-0" aria-hidden="true" />
            <FileLink url={resumeUrl}>Resume</FileLink>
          </li>
        )}
        {files.map((f) => (
          <li key={f.id} className="py-2">
            <div className="flex items-center gap-3">
              <FileText size={18} className="text-gray-500 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <FileLink url={f.url}>{f.name}</FileLink>
                <p className="text-xs text-gray-600">{[FILE_KINDS[f.kind] || f.kind, f.uploaded_by_name, formatWhen(f.created_at)].filter(Boolean).join(', ')}</p>
              </div>
              {canEdit && (
                <button type="button" aria-label={`Delete ${f.name}`} onClick={() => setRemoving(f.id)} className={`p-3 text-gray-600 hover:text-red-700 hover:bg-red-50 rounded-lg ${focusRing}`}>
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              )}
            </div>
            {removing === f.id && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-gray-800">
                Delete this file for good?
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => { await act(() => api.removeFile(candidate.id, f.id), 'File deleted'); setRemoving(null); }}
                  className={`px-3 min-h-[44px] rounded-lg font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 ${focusRing}`}
                >
                  Delete file
                </button>
                <button type="button" onClick={() => setRemoving(null)} className={`px-3 min-h-[44px] rounded-lg hover:bg-gray-100 ${focusRing}`}>Keep</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="mt-3 space-y-3">
          <FormMessage>{message}</FormMessage>
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-[130px]">
              <label htmlFor="file-kind" className="block text-sm font-medium text-gray-800 mb-1">File type</label>
              <select id="file-kind" value={kind} onChange={(e) => setKind(e.target.value)} disabled={saving} className={`${inputClass} min-h-[44px]`}>
                {Object.entries(FILE_KINDS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
            <label className={`${secondaryButtonClass} relative cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-indigo-500 ${saving ? 'opacity-50' : ''}`}>
              {saving ? <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />}
              {saving ? 'Uploading...' : 'Choose file'}
              <input type="file" accept={FILE_ACCEPT} disabled={saving} onChange={upload} aria-describedby="file-hint" className="absolute inset-0 w-full opacity-0 cursor-pointer" />
            </label>
          </div>
          {errorFor('file') || errorFor('kind')
            ? <p id="file-hint" role="alert" className="text-sm text-red-700">{errorFor('file') || errorFor('kind')}</p>
            : <p id="file-hint" className="text-xs text-gray-600">PDF, Word, JPG or PNG, at most 10 MB.</p>}
        </div>
      )}
    </section>
  );
}
