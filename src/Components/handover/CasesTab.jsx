import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Loader2, AlertTriangle, FolderOpen, ChevronRight } from 'lucide-react';
import { usePermissions } from '../../context/PermissionsContext';
import { useHandoverApi } from '../../hooks/useHandoverApi';
import StartCaseModal from './StartCaseModal';
import { primaryButtonClass, secondaryButtonClass } from './itemTypes';
import { CASE_STATUS_STYLES, chipClass, formatDay } from './caseStatus';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'AWAITING_SIGNOFF', label: 'Awaiting sign-off' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function CasesTab() {
  const { hasPermission } = usePermissions();
  const api = useHandoverApi();
  const navigate = useNavigate();
  const canManage = hasPermission('handover:manage');

  const [status, setStatus] = useState('');
  const [cases, setCases] = useState([]);
  const [next, setNext] = useState(null);
  const [page, setPage] = useState(1);
  const [state, setState] = useState('loading'); // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [starting, setStarting] = useState(false);

  // Request token: a response for an older filter is ignored, including its finally.
  const casesReq = useRef(0);

  const load = useCallback(async () => {
    const req = ++casesReq.current;
    setState('loading');
    setCases([]);
    setNext(null);
    setPage(1);
    setLoadingMore(false);
    setLoadMoreError(false);
    try {
      const data = await api.listCases(status ? { status } : {});
      if (req !== casesReq.current) return;
      setCases(data.results || []);
      setNext(data.next);
      setState('ready');
    } catch {
      if (req === casesReq.current) setState('error');
    }
  }, [api, status]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMore = async () => {
    const req = casesReq.current;
    const nextPage = page + 1;
    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const data = await api.listCases(status ? { status, page: nextPage } : { page: nextPage });
      if (req !== casesReq.current) return;
      setCases((prev) => [...prev, ...(data.results || [])]);
      setNext(data.next);
      setPage(nextPage);
    } catch {
      if (req === casesReq.current) setLoadMoreError(true);
    } finally {
      if (req === casesReq.current) setLoadingMore(false);
    }
  };

  const filterLabel = FILTERS.find((f) => f.value === status)?.label;

  return (
    <section aria-labelledby="cases-heading" className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 id="cases-heading" className="text-lg font-semibold text-gray-900">Handover cases</h2>
        {canManage && (
          <button type="button" onClick={() => setStarting(true)} className={primaryButtonClass}>
            <Plus size={16} aria-hidden="true" /> Start handover
          </button>
        )}
      </div>

      <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2 mb-5">
        {FILTERS.map((f) => {
          const active = f.value === status;
          return (
            <button
              key={f.value || 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => setStatus(f.value)}
              className={`px-3 py-2 min-h-[44px] rounded-lg text-sm font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                active
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {state === 'loading' && (
        <p role="status" className="flex items-center gap-2 text-sm text-gray-500 py-8">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading cases...
        </p>
      )}
      {state === 'error' && (
        <div role="alert" className="flex items-start gap-3 text-red-800 bg-red-50 border border-red-200 rounded-xl p-4">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium">Could not load cases.</p>
            <p className="text-sm">Check your connection and try again.</p>
            <button type="button" onClick={load} className={`${secondaryButtonClass} mt-2`}>Retry</button>
          </div>
        </div>
      )}
      {state === 'ready' && cases.length === 0 && (
        <div className="py-10 text-center text-gray-500">
          <FolderOpen className="mx-auto h-12 w-12 text-gray-300 mb-3" aria-hidden="true" />
          <p className="font-medium text-gray-800">
            {status ? `No handover cases are ${filterLabel.toLowerCase()}.` : 'No handover cases yet.'}
          </p>
          {canManage && !status && <p className="text-sm">Use Start handover when someone is leaving.</p>}
        </div>
      )}
      {state === 'ready' && cases.length > 0 && (
        <>
          <ul className="divide-y divide-gray-100 border-y border-gray-100">
            {cases.map((c) => {
              const chip = CASE_STATUS_STYLES[c.status] || CASE_STATUS_STYLES.DRAFT;
              return (
                <li key={c.id}>
                  <Link
                    to={`/handover/cases/${c.id}`}
                    className="flex items-center gap-3 py-3 px-2 -mx-2 min-h-[44px] rounded-lg hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <div className="min-w-0 flex-1 grid gap-1 sm:grid-cols-[1.4fr_1fr_auto] sm:items-center sm:gap-4">
                      <div className="min-w-0">
                        <p className="font-medium text-gray-900 break-words">{c.leaver_name}</p>
                        <p className="text-sm text-gray-500 break-words">
                          {c.successor_name ? `To ${c.successor_name}` : 'No successor yet'}
                        </p>
                      </div>
                      <p className="text-sm text-gray-600">
                        {c.last_working_day ? `Last day ${formatDay(c.last_working_day)}` : 'Last day not set'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`${chipClass} ${chip.className}`}>{chip.label}</span>
                        <span className="text-sm text-gray-600 whitespace-nowrap">{c.outstanding_count} outstanding</span>
                      </div>
                    </div>
                    <ChevronRight size={18} className="text-gray-400 shrink-0" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
          {loadMoreError && (
            <p role="alert" className="mt-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              Could not load more cases. Try again.
            </p>
          )}
          {next && (
            <div className="text-center mt-4">
              <button type="button" onClick={loadMore} disabled={loadingMore} className={secondaryButtonClass}>
                {loadingMore && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                Load more
              </button>
            </div>
          )}
        </>
      )}

      {starting && (
        <StartCaseModal
          onClose={() => setStarting(false)}
          onOpened={(created) => navigate(`/handover/cases/${created.id}`)}
        />
      )}
    </section>
  );
}
