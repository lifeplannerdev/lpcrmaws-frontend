import React, { useCallback, useState } from 'react';
import { Briefcase, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import OpeningDialog from '../Components/candidates/OpeningDialog';
import { EmptyPanel, ErrorPanel, Page, RowsSkeleton, focusRing, panelClass } from '../Components/candidates/parts';
import { companyLabel } from '../Components/candidates/stages';
import { inputClass, primaryButtonClass } from '../Components/handover/itemTypes';
import { useCandidatesApi } from '../hooks/useCandidatesApi';
import { useLoad } from '../hooks/useLoad';

const textButton = `px-3 min-h-[44px] rounded-lg text-sm font-medium text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 ${focusRing}`;

export default function CandidateOpeningsPage() {
  const api = useCandidatesApi();
  const [status, setStatus] = useState('open');
  const { data, error, loading, reload } = useLoad(useCallback(() => api.openings(status), [api, status]));
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const canManage = Boolean(data?.can?.manage);

  const save = async (values) => {
    const { opening } = editing;
    try {
      await (opening ? api.updateOpening(opening.id, values) : api.addOpening(values));
    } catch (err) {
      if (err.lost) reload();
      throw err;
    }
    toast.success(opening ? 'Opening saved' : 'Opening added');
    setEditing(null);
    reload();
  };

  const setOpen = async (opening, next) => {
    setBusy(true);
    try {
      await api.updateOpening(opening.id, { status: next });
      toast.success(next === 'closed' ? 'Opening closed' : 'Opening open again');
      reload();
    } catch (err) {
      if (err.lost) reload();
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const addButton = canManage && (
    <button type="button" onClick={() => setEditing({ opening: null })} className={primaryButtonClass}><Plus size={16} aria-hidden="true" /> Add opening</button>
  );

  return (
    <Page back="/candidates" title="Openings" icon={Briefcase} subtitle="Positions you are hiring for, and how many are filled." actions={addButton}>
      <div className="mb-4 w-44">
        <label htmlFor="opening-status" className="block text-sm font-medium text-gray-800 mb-1">Show</label>
        <select id="opening-status" value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputClass} min-h-[44px] bg-white`}>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
          <option value="">All</option>
        </select>
      </div>
      {error && <ErrorPanel title="Could not load openings." error={error} onRetry={reload} />}
      {!error && !data && <RowsSkeleton rows={4} label="Loading openings" />}
      {!error && data?.results.length === 0 && (
        <EmptyPanel
          icon={Briefcase}
          title={status === 'open' ? 'No open positions' : 'No openings here'}
          text="Candidates can be linked to an opening to see how many places are filled."
        >
          {addButton}
        </EmptyPanel>
      )}
      {!error && data?.results.length > 0 && (
        <ul aria-busy={loading} className={`${panelClass} divide-y divide-gray-100 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {data.results.map((o) => (
            <li key={o.id} className="p-4 grid gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="font-semibold text-gray-900 break-words">{o.title}</p>
                <p className="text-sm text-gray-600 break-words">
                  {[companyLabel(o.company), o.location, o.owner_name && `Owner: ${o.owner_name}`, o.status === 'closed' && 'Closed'].filter(Boolean).join(', ')}
                </p>
              </div>
              <div className="text-sm tabular-nums">
                <p className="font-medium text-gray-900">{o.filled} of {o.openings} filled</p>
                <p className="text-gray-600">{o.candidates} {o.candidates === 1 ? 'candidate' : 'candidates'}</p>
              </div>
              {canManage && (
                <div className="-ml-3 sm:ml-0 flex">
                  <button type="button" aria-label={`Edit ${o.title}`} onClick={() => setEditing({ opening: o })} className={textButton}>Edit</button>
                  <button
                    type="button"
                    aria-label={`${o.status === 'open' ? 'Close' : 'Reopen'} ${o.title}`}
                    disabled={busy}
                    onClick={() => setOpen(o, o.status === 'open' ? 'closed' : 'open')}
                    className={textButton}
                  >
                    {o.status === 'open' ? 'Close' : 'Reopen'}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && <OpeningDialog opening={editing.opening} onSubmit={save} onClose={() => setEditing(null)} />}
    </Page>
  );
}
