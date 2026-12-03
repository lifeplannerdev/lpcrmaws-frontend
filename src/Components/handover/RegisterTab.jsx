import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, Plus, Loader2, UserRound, PackageOpen, AlertTriangle } from 'lucide-react';
import { useApi } from '../../context/ApiContext';
import { usePermissions } from '../../context/PermissionsContext';
import { useHandoverApi } from '../../hooks/useHandoverApi';
import ItemRow from './ItemRow';
import ItemFormModal from './ItemFormModal';
import { ITEM_TYPES, TYPE_ORDER, inputClass, primaryButtonClass, secondaryButtonClass } from './itemTypes';

const personName = (s) =>
  `${s.first_name || ''} ${s.last_name || ''}`.trim() || s.name || s.username || `User ${s.id}`;

export default function RegisterTab() {
  const { authFetch, apiBaseUrl } = useApi();
  const { hasPermission } = usePermissions();
  const api = useHandoverApi();
  const canManage = hasPermission('handover:manage');

  // People (same /staff/ endpoint and `search` param as StaffPage).
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [people, setPeople] = useState([]);
  const [peopleState, setPeopleState] = useState('loading'); // loading | ready | error
  const [selected, setSelected] = useState(null);

  // Items for the selected person.
  const [items, setItems] = useState([]);
  const [itemCount, setItemCount] = useState(null);
  const [next, setNext] = useState(null);
  const [page, setPage] = useState(1);
  const [itemsState, setItemsState] = useState('idle'); // idle | loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);

  // Request tokens: responses that are no longer current are ignored.
  const peopleReq = useRef(0);
  const itemsReq = useRef(0);
  const selectedRef = useRef(null);

  const [modal, setModal] = useState({ open: false, item: null, person: null });

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadPeople = useCallback(async () => {
    const req = ++peopleReq.current;
    setPeopleState('loading');
    try {
      const qs = new URLSearchParams({ status: 'active', page_size: '50' });
      if (debounced) qs.set('search', debounced);
      const res = await authFetch(`${apiBaseUrl}/staff/?${qs.toString()}`);
      if (!res.ok) throw new Error('failed');
      const data = await res.json();
      if (req !== peopleReq.current) return;
      setPeople(Array.isArray(data) ? data : data.results || []);
      setPeopleState('ready');
    } catch {
      if (req === peopleReq.current) setPeopleState('error');
    }
  }, [authFetch, apiBaseUrl, debounced]);

  useEffect(() => {
    loadPeople();
  }, [loadPeople]);

  const loadItems = useCallback(
    async (person) => {
      const req = ++itemsReq.current;
      setItemsState('loading');
      setLoadMoreError(false);
      setLoadingMore(false);
      setItems([]);
      setNext(null);
      setItemCount(null);
      setPage(1);
      try {
        const data = await api.listItems({ holder: person.id });
        if (req !== itemsReq.current) return;
        setItems(data.results || []);
        setNext(data.next);
        setItemCount(data.count ?? (data.results || []).length);
        setItemsState('ready');
      } catch {
        if (req === itemsReq.current) setItemsState('error');
      }
    },
    [api],
  );

  const choose = (person) => {
    selectedRef.current = person;
    setSelected(person);
    loadItems(person);
  };

  const loadMore = async () => {
    const nextPage = page + 1;
    const req = itemsReq.current;
    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const data = await api.listItems({ holder: selected.id, page: nextPage });
      if (req !== itemsReq.current) return;
      setItems((prev) => [...prev, ...(data.results || [])]);
      setNext(data.next);
      setItemCount(data.count ?? itemCount);
      setPage(nextPage);
    } catch {
      if (req === itemsReq.current) setLoadMoreError(true);
    } finally {
      if (req === itemsReq.current) setLoadingMore(false);
    }
  };

  const groups = useMemo(
    () =>
      TYPE_ORDER.map((t) => ({ type: t, rows: items.filter((i) => i.item_type === t) })).filter(
        (g) => g.rows.length,
      ),
    [items],
  );

  const selectedName = selected ? personName(selected) : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6">
      {/* People */}
      <section aria-labelledby="people-heading" className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 self-start">
        <h2 id="people-heading" className="text-base font-semibold text-gray-900 mb-3">People</h2>
        <div className="relative mb-3">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search people"
            placeholder="Search by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${inputClass} pl-9`}
          />
        </div>

        {peopleState === 'loading' && (
          <p role="status" className="flex items-center gap-2 text-sm text-gray-500 py-4">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading people...
          </p>
        )}
        {peopleState === 'error' && (
          <div role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl p-3">
            <p>Could not load people.</p>
            <button type="button" onClick={loadPeople} className="mt-2 underline font-medium">Retry</button>
          </div>
        )}
        {peopleState === 'ready' && people.length === 0 && (
          <p className="text-sm text-gray-500 py-4">No people match this search.</p>
        )}
        {peopleState === 'ready' && people.length >= 50 && (
          <p className="text-xs text-gray-500 mb-2">Showing first 50, search to narrow</p>
        )}
        {peopleState === 'ready' && people.length > 0 && (
          <ul className="max-h-[60vh] overflow-y-auto -mx-1 space-y-1">
            {people.map((p) => {
              const active = selected?.id === p.id;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => choose(p)}
                    aria-pressed={active}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      active ? 'bg-indigo-50 text-indigo-900 ring-1 ring-indigo-200' : 'hover:bg-gray-50 text-gray-800'
                    }`}
                  >
                    <span className="block font-medium break-words">{personName(p)}</span>
                    {p.role_names?.length > 0 && (
                      <span className="block text-xs text-gray-500">{p.role_names.join(', ')}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Items */}
      <section aria-labelledby="items-heading" className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-6 min-w-0">
        {!selected ? (
          <div className="py-12 text-center text-gray-500">
            <UserRound className="mx-auto h-12 w-12 text-gray-300 mb-3" aria-hidden="true" />
            <h2 id="items-heading" className="font-medium text-gray-800">Select a person</h2>
            <p className="text-sm">Pick someone from the list to see what they hold.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h2 id="items-heading" className="text-lg font-semibold text-gray-900 break-words">
                  {selectedName}
                </h2>
                {itemsState === 'ready' && (
                  <p className="text-sm text-gray-500">
                    {itemCount} {itemCount === 1 ? 'item' : 'items'}
                  </p>
                )}
              </div>
              {canManage && (
                <button type="button" onClick={() => setModal({ open: true, item: null, person: selected })} className={primaryButtonClass}>
                  <Plus size={16} aria-hidden="true" /> Add item
                </button>
              )}
            </div>

            {itemsState === 'loading' && (
              <p role="status" className="flex items-center gap-2 text-sm text-gray-500 py-8">
                <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading items...
              </p>
            )}
            {itemsState === 'error' && (
              <div role="alert" className="flex items-start gap-3 text-red-800 bg-red-50 border border-red-200 rounded-xl p-4">
                <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-medium">Could not load items.</p>
                  <p className="text-sm">Check your connection and try again.</p>
                  <button type="button" onClick={() => loadItems(selected)} className={`${secondaryButtonClass} mt-2`}>
                    Retry
                  </button>
                </div>
              </div>
            )}
            {itemsState === 'ready' && items.length === 0 && (
              <div className="py-10 text-center text-gray-500">
                <PackageOpen className="mx-auto h-12 w-12 text-gray-300 mb-3" aria-hidden="true" />
                <p className="font-medium text-gray-800">No handover items recorded for {selectedName}.</p>
                {canManage && <p className="text-sm">Use Add item to record logins, phones, devices and duties.</p>}
              </div>
            )}
            {itemsState === 'ready' && groups.length > 0 && (
              <div className="space-y-6">
                {groups.map(({ type, rows }) => (
                  <div key={type}>
                    <h3 className="text-sm font-semibold text-gray-800 border-b border-gray-100 pb-2">
                      {ITEM_TYPES[type].plural}{' '}
                      <span className="font-normal text-gray-500">({rows.length})</span>
                    </h3>
                    <ul className="divide-y divide-gray-100">
                      {rows.map((item) => (
                        <ItemRow
                          key={item.id}
                          item={item}
                          canManage={canManage}
                          onEdit={(it) => setModal({ open: true, item: it, person: selected })}
                        />
                      ))}
                    </ul>
                  </div>
                ))}
                {loadMoreError && (
                  <p role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    Could not load more items. Try again.
                  </p>
                )}
                {next && (
                  <div className="text-center">
                    <button type="button" onClick={loadMore} disabled={loadingMore} className={secondaryButtonClass}>
                      {loadingMore && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                      Load more
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <ItemFormModal
        open={modal.open}
        item={modal.item}
        holder={modal.person ? { id: modal.person.id, name: personName(modal.person) } : null}
        onClose={() => setModal({ open: false, item: null, person: null })}
        onSaved={() => {
          // Only refresh if the saved person is still the one on screen.
          const current = selectedRef.current;
          if (current && modal.person && current.id === modal.person.id) loadItems(current);
        }}
      />
    </div>
  );
}
