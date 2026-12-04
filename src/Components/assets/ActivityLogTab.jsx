import React, { useCallback, useEffect, useRef, useState } from 'react';
import { History, Loader2 } from 'lucide-react';
import { useAssetSpacesApi } from '../../hooks/useAssetSpacesApi';
import { inputClass, secondaryButtonClass } from '../handover/itemTypes';
import { ErrorBanner } from './assetUi';
import { LOG_ACTIONS } from './assetHelpers';

const ACTION_LABELS = Object.fromEntries(LOG_ACTIONS);

const formatWhen = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
};

const endpoint = (row, side) => row[`${side}_location_name`] || row[`${side}_holder_name`] || '\u2014';

// assetId, locationId and holderId are optional context filters passed by the caller.
export default function ActivityLogTab({ company, assetId, locationId, holderId }) {
  const api = useAssetSpacesApi();
  const [action, setAction] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [rows, setRows] = useState([]);
  const [next, setNext] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  const params = useCallback(
    (pageNo) => ({
      company,
      asset: assetId,
      location: locationId,
      holder: holderId,
      action,
      date_from: dateFrom,
      date_to: dateTo,
      ...(pageNo > 1 ? { page: pageNo } : {}),
    }),
    [company, assetId, locationId, holderId, action, dateFrom, dateTo],
  );

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const data = await api.listLog(params(1));
      if (id !== requestId.current) return;
      setRows(Array.isArray(data) ? data : data?.results || []);
      setNext(Array.isArray(data) ? false : !!data?.next);
      setPage(1);
    } catch (err) {
      if (id !== requestId.current) return;
      setRows([]);
      setError(err.message || 'Could not load the activity log.');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [api, params]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    const id = requestId.current;
    setLoadingMore(true);
    try {
      const data = await api.listLog(params(page + 1));
      if (id !== requestId.current) return;
      setRows((prev) => [...prev, ...(data?.results || [])]);
      setNext(!!data?.next);
      setPage((p) => p + 1);
    } catch (err) {
      if (id === requestId.current) setError(err.message || 'Could not load more.');
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <section aria-label="Activity log" className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="log-action" className="block text-sm font-medium text-gray-700 mb-1">Action</label>
          <select id="log-action" value={action} onChange={(e) => setAction(e.target.value)} className={inputClass}>
            <option value="">All actions</option>
            {LOG_ACTIONS.map(([code, label]) => (
              <option key={code} value={code}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="log-from" className="block text-sm font-medium text-gray-700 mb-1">From</label>
          <input id="log-from" type="date" value={dateFrom} max={dateTo || undefined} onChange={(e) => setDateFrom(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="log-to" className="block text-sm font-medium text-gray-700 mb-1">To</label>
          <input id="log-to" type="date" value={dateTo} min={dateFrom || undefined} onChange={(e) => setDateTo(e.target.value)} className={inputClass} />
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" aria-hidden="true" />
          Loading activity...
        </div>
      ) : rows.length === 0 && !error ? (
        <div className="bg-white/70 rounded-2xl p-12 border border-gray-100 text-center">
          <History className="w-10 h-10 text-gray-300 mx-auto mb-3" aria-hidden="true" />
          <p className="font-semibold text-gray-800">No activity matches these filters.</p>
          <p className="text-sm text-gray-500 mt-1">Moves, handovers and quantity changes appear here as they happen.</p>
        </div>
      ) : rows.length > 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm text-left">
            <caption className="sr-only">Asset activity, newest first</caption>
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                {['When', 'Who', 'What', 'From', 'To', 'Qty', 'Reason'].map((h) => (
                  <th key={h} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((row) => (
                <tr key={row.id} className="align-top">
                  <td className="px-4 py-3 whitespace-nowrap text-gray-600">{formatWhen(row.created_at)}</td>
                  <td className="px-4 py-3 text-gray-900">{row.actor_name || '\u2014'}</td>
                  <td className="px-4 py-3">
                    <span className="block font-medium text-gray-900">{ACTION_LABELS[row.action] || row.action}</span>
                    <span className="block text-xs text-gray-500">{row.asset_label}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{endpoint(row, 'from')}</td>
                  <td className="px-4 py-3 text-gray-700">{endpoint(row, 'to')}</td>
                  <td className="px-4 py-3 tabular-nums text-gray-700">{row.quantity}</td>
                  <td className="px-4 py-3 text-gray-700 break-words">{row.reason || row.note || '\u2014'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {next && !loading && (
        <div className="flex justify-center">
          <button type="button" onClick={loadMore} disabled={loadingMore} className={secondaryButtonClass}>
            {loadingMore && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            Load more
          </button>
        </div>
      )}
    </section>
  );
}
