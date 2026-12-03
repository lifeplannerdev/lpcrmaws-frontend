import React, { useEffect, useState } from 'react';
import { History, Loader2 } from 'lucide-react';
import { useHandoverApi } from '../../hooks/useHandoverApi';
import { formatDateTime } from './caseStatus';

const ACTION_LABELS = {
  OPEN: 'Opened the case',
  VIEW_CASE: 'Viewed the case',
  REVEAL_SECRET: 'Revealed a password',
  REASSIGN: 'Reassigned an item',
  SIGNOFF: 'Signed off',
  CLOSE: 'Closed the case',
  CANCEL: 'Cancelled the case',
};

// Latest audit rows for one case (first page only). `refreshKey` reloads it after case changes.
export default function AuditPanel({ caseId, refreshKey }) {
  const api = useHandoverApi();
  const [entries, setEntries] = useState([]);
  const [count, setCount] = useState(0);
  const [state, setState] = useState('loading'); // loading | ready | error
  const [retry, setRetry] = useState(0);

  // The cleanup flag drops responses for an older case, refresh or retry.
  useEffect(() => {
    let cancelled = false;
    api
      .listAudit({ case: caseId })
      .then((data) => {
        if (cancelled) return;
        setEntries(data.results || []);
        setCount(data.count ?? (data.results || []).length);
        setState('ready');
      })
      .catch(() => {
        if (!cancelled) setState('error');
      });
    return () => { cancelled = true; };
  }, [api, caseId, refreshKey, retry]);

  return (
    <section aria-labelledby="audit-heading" className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-5 self-start">
      <h2 id="audit-heading" className="text-base font-semibold text-gray-900 flex items-center gap-2 mb-3">
        <History size={18} className="text-indigo-600" aria-hidden="true" /> Activity
      </h2>
      {state === 'loading' && (
        <p role="status" className="flex items-center gap-2 text-sm text-gray-500 py-2">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading activity...
        </p>
      )}
      {state === 'error' && (
        <div role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl p-3">
          <p>Could not load activity.</p>
          <button type="button" onClick={() => { setState('loading'); setRetry((n) => n + 1); }} className="mt-2 underline font-medium min-h-[44px]">Retry</button>
        </div>
      )}
      {state === 'ready' && entries.length === 0 && <p className="text-sm text-gray-500">No activity recorded yet.</p>}
      {state === 'ready' && entries.length > 0 && (
        <>
          <ol className="space-y-3">
            {entries.map((e) => (
              <li key={e.id} className="text-sm border-l-2 border-indigo-100 pl-3">
                <p className="font-medium text-gray-900">{ACTION_LABELS[e.action] || e.action}</p>
                <p className="text-gray-600 break-words">{e.user_name || 'Unknown user'}</p>
                <p className="text-xs text-gray-500">
                  <time dateTime={e.created_at}>{formatDateTime(e.created_at)}</time>
                </p>
              </li>
            ))}
          </ol>
          {count > entries.length && (
            <p className="mt-3 text-xs text-gray-500">Showing the latest {entries.length} of {count}.</p>
          )}
        </>
      )}
    </section>
  );
}
