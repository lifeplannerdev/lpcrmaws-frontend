import React, { useCallback, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Briefcase, CalendarClock, Columns3, List, Plus, Search, SlidersHorizontal, Users } from 'lucide-react';
import Pagination from '../Components/common/Pagination';
import CandidateBoard from '../Components/candidates/CandidateBoard';
import CandidateList from '../Components/candidates/CandidateList';
import StaffPicker from '../Components/candidates/StaffPicker';
import { EmptyPanel, ErrorPanel, Page, RowsSkeleton, focusRing } from '../Components/candidates/parts';
import { canInterview, seesAllCompanies } from '../Components/candidates/access';
import { COMPANIES, STAGES } from '../Components/candidates/stages';
import { useStageMove } from '../Components/candidates/useStageMove';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '../Components/handover/itemTypes';
import { usePermissions } from '../context/PermissionsContext';
import { PAGE_SIZE, useCandidatesApi } from '../hooks/useCandidatesApi';
import { useDebounced, useLoad } from '../hooks/useLoad';

// Puts one candidate into the column of its stage and keeps the counts right.
const placeOnBoard = (board, candidate) => {
  if (!board?.columns) return board;
  const old = STAGES.find((s) => board.columns[s.id].some((c) => c.id === candidate.id))?.id;
  if (old === candidate.stage) {
    const same = board.columns[old].map((c) => (c.id === candidate.id ? candidate : c));
    return { ...board, columns: { ...board.columns, [old]: same } };
  }
  const columns = { ...board.columns, [candidate.stage]: [candidate, ...board.columns[candidate.stage]] };
  const counts = { ...board.stage_counts, [candidate.stage]: (board.stage_counts[candidate.stage] || 0) + 1 };
  if (old) {
    columns[old] = board.columns[old].filter((c) => c.id !== candidate.id);
    counts[old] = Math.max(0, (counts[old] || 0) - 1);
  }
  return { ...board, columns, stage_counts: counts };
};

const tabClass = (active) => `shrink-0 px-3.5 min-h-[44px] rounded-xl text-sm font-medium border transition-colors ${focusRing} ${
  active ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
}`;

export default function CandidatesPage() {
  const api = useCandidatesApi();
  const { hasPermission } = usePermissions();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'board' ? 'board' : 'list';
  const stage = STAGES.some((s) => s.id === params.get('stage')) ? params.get('stage') : '';
  const opening = params.get('opening') || '';
  const company = params.get('company') || '';
  const archived = params.get('archived') === '1' ? '1' : '';

  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const [owner, setOwner] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const ownerId = owner[0]?.id || '';

  // The page number belongs to one set of filters; any other set starts at 1.
  const filterKey = [stage, opening, company, archived, search, ownerId].join('|');
  const [paging, setPaging] = useState({ key: filterKey, page: 1 });
  const page = paging.key === filterKey ? paging.page : 1;

  const set = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  const load = useCallback(() => {
    const filters = { search, opening, owner: ownerId, company, archived };
    return view === 'board' ? api.board(filters) : api.list({ ...filters, stage, page });
  }, [api, view, search, stage, opening, ownerId, company, archived, page]);
  const { data: answer, error, loading, reload, setData, hold } = useLoad(load);
  const data = answer && Boolean(answer.columns) === (view === 'board') ? answer : null;

  const loadOpenings = useCallback(() => api.openings('open'), [api]);
  const { data: openingData, error: openingError } = useLoad(loadOpenings);
  const openings = (openingData?.results || []).filter((o) => !company || o.company === company);

  const { move, dialog } = useStageMove({
    show: useCallback((c) => setData((d) => placeOnBoard(d, c)), [setData]),
    reload,
    hold,
  });

  const counts = answer?.stage_counts || {};
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const filterCount = [opening, company, archived, ownerId].filter(Boolean).length;
  const filtered = Boolean(filterCount || search || (stage && view === 'list'));
  const from = params.toString() ? `?${params}` : '';
  const clear = () => {
    setText('');
    setOwner([]);
    setParams(view === 'board' ? { view } : {}, { replace: true });
  };

  // Someone may add candidates without the right to see them.
  const refused = error?.status === 403;
  const addLink = (refused ? hasPermission('candidates:create') : answer?.can?.create) && (
    <Link to="/candidates/new" className={primaryButtonClass}><Plus size={16} aria-hidden="true" /> Add candidate</Link>
  );
  const empty = data && (view === 'board' ? total === 0 : data.results.length === 0);

  if (refused) {
    return (
      <Page title="Candidates" icon={Users}>
        <EmptyPanel
          icon={Users}
          title="You cannot see the candidates"
          text={addLink ? 'You can add new ones. To see the list, ask for the right to view candidates.' : 'Ask for the right to view candidates.'}
        >
          {addLink}
        </EmptyPanel>
      </Page>
    );
  }

  return (
    <Page
      title="Candidates"
      icon={Users}
      subtitle="Who is at which step, and when the next interview is."
      actions={(
        <>
          {canInterview(hasPermission) && (
            <Link to="/candidates/my-interviews" className={secondaryButtonClass}><CalendarClock size={16} aria-hidden="true" /> My interviews</Link>
          )}
          <Link to="/candidates/openings" className={secondaryButtonClass}><Briefcase size={16} aria-hidden="true" /> Openings</Link>
          {addLink}
        </>
      )}
    >
      <div className="flex flex-wrap gap-2 mb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden="true" />
          <input
            type="search"
            aria-label="Search candidates"
            placeholder="Name, phone, email or position"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={`${inputClass} pl-9 min-h-[44px] bg-white`}
          />
        </div>
        <button type="button" aria-expanded={showFilters} aria-controls="candidate-filters" onClick={() => setShowFilters((s) => !s)} className={secondaryButtonClass}>
          <SlidersHorizontal size={16} aria-hidden="true" /> Filters{filterCount > 0 && ` (${filterCount})`}
        </button>
        <div role="group" aria-label="View" className="flex gap-1">
          <button type="button" aria-pressed={view === 'list'} onClick={() => set({ view: '' })} className={`${tabClass(view === 'list')} inline-flex items-center gap-2`}>
            <List size={16} aria-hidden="true" /> List
          </button>
          <button type="button" aria-pressed={view === 'board'} onClick={() => set({ view: 'board' })} className={`${tabClass(view === 'board')} inline-flex items-center gap-2`}>
            <Columns3 size={16} aria-hidden="true" /> Board
          </button>
        </div>
      </div>

      <div id="candidate-filters" className={`${showFilters ? 'grid' : 'hidden'} gap-4 sm:grid-cols-2 lg:grid-cols-4 items-start mb-4 p-4 bg-white rounded-xl border border-gray-100`}>
        {seesAllCompanies(hasPermission) && (
          <div>
            <label htmlFor="filter-company" className="block text-sm font-medium text-gray-800 mb-1">Company</label>
            <select id="filter-company" value={company} onChange={(e) => set({ company: e.target.value, opening: '' })} className={`${inputClass} min-h-[44px]`}>
              <option value="">All companies</option>
              {COMPANIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="filter-opening" className="block text-sm font-medium text-gray-800 mb-1">Opening</label>
          <select id="filter-opening" value={opening} disabled={Boolean(openingError)} onChange={(e) => set({ opening: e.target.value })} className={`${inputClass} min-h-[44px]`}>
            <option value="">{openingError ? 'Openings could not be loaded' : 'All openings'}</option>
            {openings.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}
          </select>
        </div>
        <StaffPicker id="filter-owner" label="Owner" company={company} selected={owner} onChange={setOwner} floating />
        <label className="flex items-center gap-3 min-h-[44px] sm:mt-6 text-sm font-medium text-gray-800 cursor-pointer">
          <input type="checkbox" checked={Boolean(archived)} onChange={(e) => set({ archived: e.target.checked ? '1' : '' })} className="h-5 w-5 rounded border-gray-300 accent-indigo-600" />
          Archived only
        </label>
      </div>

      {view === 'list' && (
        <div role="group" aria-label="Stage" className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-4 px-4 sm:mx-0 sm:px-0">
          {[{ id: '', label: 'All' }, ...STAGES].map((s) => (
            <button key={s.id || 'all'} type="button" aria-pressed={stage === s.id} onClick={() => set({ stage: s.id })} className={tabClass(stage === s.id)}>
              {s.label}{' '}
              {answer && <span className="tabular-nums font-normal">{s.id ? counts[s.id] || 0 : total}</span>}
            </button>
          ))}
        </div>
      )}

      {error && <ErrorPanel title="Could not load candidates." error={error} onRetry={reload} />}
      {!error && !data && <RowsSkeleton label="Loading candidates" />}
      {!error && empty && (filtered ? (
        <EmptyPanel icon={Users} title="No candidates match" text="Try another stage, search or filter.">
          <button type="button" onClick={clear} className={secondaryButtonClass}>Clear filters</button>
        </EmptyPanel>
      ) : (
        <EmptyPanel icon={Users} title="No candidates yet" text="People who apply appear here, step by step from applied to hired.">{addLink}</EmptyPanel>
      ))}
      {!error && data && !empty && (view === 'board' ? (
        <CandidateBoard columns={data.columns} counts={counts} from={from} busy={loading} onMove={move} onOpenStage={(id) => set({ view: '', stage: id })} />
      ) : (
        <>
          <CandidateList candidates={data.results} from={from} busy={loading} />
          {data.count > PAGE_SIZE && (
            <Pagination className="mt-6 flex-wrap" currentPage={page} totalPages={Math.ceil(data.count / PAGE_SIZE)} onPageChange={(p) => setPaging({ key: filterKey, page: p })} />
          )}
        </>
      ))}
      {dialog}
    </Page>
  );
}
