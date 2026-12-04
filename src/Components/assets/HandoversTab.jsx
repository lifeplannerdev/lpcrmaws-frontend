import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRightLeft, Loader2 } from 'lucide-react';
import { useAssetSpacesApi } from '../../hooks/useAssetSpacesApi';
import { inputClass } from '../handover/itemTypes';
import { ErrorBanner } from './assetUi';
import { smallGreen, smallNeutral, smallRed } from './assetHelpers';

const STATUSES = [
  ['PENDING', 'Pending'],
  ['COMPLETED', 'Completed'],
  ['REJECTED', 'Rejected'],
  ['EXPIRED', 'Expired'],
  ['CANCELLED', 'Cancelled'],
];
const STATUS_STYLE = {
  PENDING: 'bg-amber-50 text-amber-800 border-amber-300',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  EXPIRED: 'bg-gray-100 text-gray-600 border-gray-300',
  CANCELLED: 'bg-gray-100 text-gray-600 border-gray-300',
};
const STATUS_LABEL = Object.fromEntries(STATUSES);

const FALLBACK_TARGET = { SPACE_MANAGER: 'Space Manager', POOL: 'Unassigned pool' };

const formatDate = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString();
};

// canAct: user holds assets:handover. Recipients may accept or reject, initiators may cancel.
export default function HandoversTab({ company, currentUserId, canAct, onChanged }) {
  const api = useAssetSpacesApi();
  const [status, setStatus] = useState('PENDING');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const data = await api.listHandovers({ company, status });
      if (id !== requestId.current) return;
      setItems(Array.isArray(data) ? data : data?.results || []);
    } catch (err) {
      if (id !== requestId.current) return;
      setItems([]);
      setError(err.message || 'Could not load handovers.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [api, company, status]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (handover, fn) => {
    setBusyId(handover.id);
    setActionError('');
    try {
      await fn();
      await load();
      onChanged?.();
    } catch (err) {
      setActionError(err.message || 'That did not work.');
    } finally {
      setBusyId(null);
    }
  };

  const isRecipient = (h) => currentUserId != null && Number(h.to_holder) === Number(currentUserId);
  const isInitiator = (h) => currentUserId != null && Number(h.initiated_by) === Number(currentUserId);

  return (
    <section aria-label="Handovers" className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 max-w-xs">
        <label htmlFor="handover-status" className="block text-sm font-medium text-gray-700 mb-1">Status</label>
        <select id="handover-status" value={status} onChange={(e) => setStatus(e.target.value)} className={inputClass}>
          <option value="">All statuses</option>
          {STATUSES.map(([code, label]) => (
            <option key={code} value={code}>{label}</option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}
      {actionError && <ErrorBanner message={actionError} />}

      {loading ? (
        <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" aria-hidden="true" />
          Loading handovers...
        </div>
      ) : items.length === 0 && !error ? (
        <div className="bg-white/70 rounded-2xl p-12 border border-gray-100 text-center">
          <ArrowRightLeft className="w-10 h-10 text-gray-300 mx-auto mb-3" aria-hidden="true" />
          <p className="font-semibold text-gray-800">
            {status ? `No ${STATUS_LABEL[status].toLowerCase()} handovers.` : 'No handovers yet.'}
          </p>
          <p className="text-sm text-gray-500 mt-1">Start one with Hand over on an asset in a room.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((h) => {
            const pending = h.status === 'PENDING';
            const canDecide = pending && (isRecipient(h) || canAct);
            const canCancel = pending && (isInitiator(h) || canAct);
            const busy = busyId === h.id;
            return (
              <li key={h.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-gray-900 break-words">{h.asset_name || `Asset ${h.asset}`}</h3>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_STYLE[h.status] || STATUS_STYLE.EXPIRED}`}>
                      {STATUS_LABEL[h.status] || h.status}
                    </span>
                    {h.quantity > 1 && <span className="text-xs text-gray-500">Qty {h.quantity}</span>}
                  </div>
                  <p className="text-sm text-gray-600 mt-1 break-words">
                    {h.from_holder_name || h.from_location_name || 'Unassigned'}
                    {' to '}
                    {h.to_holder_name || h.to_location_name || FALLBACK_TARGET[h.fallback] || 'no recipient'}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Started {formatDate(h.created_at)}
                    {h.initiated_by_name ? ` by ${h.initiated_by_name}` : ''}
                    {pending && h.expires_at ? `, expires ${formatDate(h.expires_at)}` : ''}
                  </p>
                </div>
                {(canDecide || canCancel) && (
                  <div className="flex flex-wrap gap-2">
                    {canDecide && (
                      <>
                        <button type="button" disabled={busy} onClick={() => run(h, () => api.acceptHandover(h.id))} className={smallGreen}>
                          Accept
                        </button>
                        <button type="button" disabled={busy} onClick={() => run(h, () => api.rejectHandover(h.id))} className={smallRed}>
                          Reject
                        </button>
                      </>
                    )}
                    {canCancel && (
                      <button type="button" disabled={busy} onClick={() => run(h, () => api.cancelHandover(h.id))} className={smallNeutral}>
                        Cancel handover
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
