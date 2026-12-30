import React, { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArchiveRestore, Mail, MessageCircle, Pencil, Phone, Trash2, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import ModalShell from '../Components/handover/ModalShell';
import { primaryButtonClass, secondaryButtonClass } from '../Components/handover/itemTypes';
import FilesPanel from '../Components/candidates/FilesPanel';
import HistoryPanel from '../Components/candidates/HistoryPanel';
import InterviewsPanel from '../Components/candidates/InterviewsPanel';
import { DialogButtons, ErrorPanel, FormMessage, Page, PageSkeleton, StageBadge, focusRing, panelClass } from '../Components/candidates/parts';
import { whatsappUrl } from '../Components/candidates/format';
import { STAGES, companyLabel, stageOf } from '../Components/candidates/stages';
import { useStageMove } from '../Components/candidates/useStageMove';
import { useCandidatesApi } from '../hooks/useCandidatesApi';
import { useLoad } from '../hooks/useLoad';
import { useSubmit } from '../hooks/useSubmit';
import { useVoxbayCall } from '../hooks/useVoxbayCall';

function DeleteDialog({ candidate, onSubmit, onClose }) {
  const { saving, message, run } = useSubmit();
  return (
    <ModalShell titleId="delete-title" title={`Delete ${candidate.name}?`} onClose={onClose} busy={saving}>
      <form onSubmit={(e) => { e.preventDefault(); run(onSubmit); }} className="p-5 space-y-4">
        <FormMessage>{message}</FormMessage>
        <p className="text-sm text-gray-700">This removes the candidate, the history and every file. It cannot be undone. Archive keeps the record instead.</p>
        <DialogButtons danger saving={saving} label="Delete permanently" savingLabel="Deleting..." onCancel={onClose} />
      </form>
    </ModalShell>
  );
}

function StagePicker({ candidate, onMove }) {
  if (!candidate.can?.edit) return null;
  return (
    <div role="group" aria-label="Move to stage" className="mt-5 flex flex-wrap gap-2">
      {STAGES.filter((s) => s.id !== 'hired' || candidate.stage === 'hired').map((s) => {
        const active = s.id === candidate.stage;
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={active}
            onClick={() => onMove(candidate, s.id)}
            className={`px-3.5 min-h-[44px] rounded-xl border text-sm font-medium transition-colors ${focusRing} ${
              active ? `${s.badge} font-semibold` : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}

function Facts({ candidate: c }) {
  const facts = [
    ['Position', c.position_applied],
    ['Opening', c.opening_title],
    ['Company', companyLabel(c.company)],
    ['Phone', c.phone],
    ['Email', c.email],
    ['Source', c.source],
    ['Owner', c.owner_name],
  ].filter(([, value]) => value);
  return (
    <section aria-labelledby="facts-heading" className={`${panelClass} p-4 sm:p-6`}>
      <h2 id="facts-heading" className="text-lg font-semibold text-gray-900">Details</h2>
      <dl className="mt-3 space-y-3 text-sm">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-gray-600">{label}</dt>
            <dd className="font-medium text-gray-900 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Candidate({ id }) {
  const api = useCandidatesApi();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { initiateCall, callingNumber } = useVoxbayCall();
  const { data: c, error, loading, reload, setData, hold } = useLoad(useCallback(() => api.detail(id), [api, id]));
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const back = `/candidates${state?.from || ''}`;

  const { move, dialog } = useStageMove({
    // Stage answers carry no interviews, files or history, so those stay until the reload.
    show: useCallback((next) => { setData((d) => ({ ...d, ...next })); }, [setData]),
    reload,
    hold,
    reloadAfter: true, // for the new line in the history
  });

  const write = async (request, message) => {
    try {
      await request();
      toast.success(message);
      reload();
    } catch (err) {
      if (err.lost) reload();
      throw err;
    }
  };
  const act = async (request, message) => {
    setBusy(true);
    try {
      await write(request, message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!c) {
    return (
      <Page back={back}>
        {!error && <PageSkeleton label="Loading candidate" />}
        {error?.status === 404 && <ErrorPanel title="Candidate not found"><p className="text-sm">It may have been deleted, or it belongs to another company.</p></ErrorPanel>}
        {error && error.status !== 404 && <ErrorPanel title="Could not load this candidate." error={error} onRetry={reload} />}
      </Page>
    );
  }

  const whatsapp = whatsappUrl(c.phone);
  const { can = {} } = c;
  const panel = { candidate: c, api, write, act, busy, stale: loading || Boolean(error) };

  return (
    <Page back={back}>
      {error && <div className="mb-4"><ErrorPanel title="This page may be out of date." error={error} onRetry={reload} /></div>}
      {state?.duplicates?.length > 0 && (
        <div role="status" className="mb-4 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-4">
          Saved. The same phone or email is also on:{' '}
          {state.duplicates.map((d, i) => (
            <React.Fragment key={d.id}>
              {i > 0 && ', '}
              <Link to={`/candidates/${d.id}`} className={`font-semibold underline rounded ${focusRing}`}>{d.name} ({stageOf(d.stage).label})</Link>
            </React.Fragment>
          ))}
        </div>
      )}

      <section className={`${panelClass} p-4 sm:p-6 mb-6`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 break-words">{c.name}</h1>
            <p className="mt-1 text-gray-600 break-words">{[c.opening_title || c.position_applied, companyLabel(c.company)].filter(Boolean).join(', ')}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StageBadge stage={c.stage} />
              {c.archived_at && <span className="text-sm text-gray-600">Archived</span>}
            </div>
            {c.stage === 'rejected' && c.rejection_reason && <p className="mt-2 text-sm text-gray-800 max-w-prose break-words">{c.rejection_reason}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {can.hire && c.stage !== 'hired' && (
              <button type="button" onClick={() => move(c, 'hired')} className={primaryButtonClass}><UserCheck size={16} aria-hidden="true" /> Hire</button>
            )}
            {c.phone && (
              <button type="button" onClick={() => initiateCall(c.phone)} disabled={Boolean(callingNumber)} className={secondaryButtonClass}><Phone size={16} aria-hidden="true" /> {callingNumber ? 'Calling...' : 'Call'}</button>
            )}
            {whatsapp && <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={secondaryButtonClass}><MessageCircle size={16} aria-hidden="true" /> WhatsApp</a>}
            {c.email && <a href={`mailto:${c.email}`} className={secondaryButtonClass}><Mail size={16} aria-hidden="true" /> Email</a>}
            {can.edit && <Link to={`/candidates/edit/${c.id}`} state={{ from: state?.from }} className={secondaryButtonClass}><Pencil size={16} aria-hidden="true" /> Edit</Link>}
          </div>
        </div>
        <StagePicker candidate={c} onMove={move} />
      </section>

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6 min-w-0">
          <InterviewsPanel {...panel} />
          <HistoryPanel {...panel} />
        </div>
        <div className="space-y-6 min-w-0">
          <Facts candidate={c} />
          <FilesPanel {...panel} />
          {(can.edit || can.delete) && (
            <div className="flex flex-wrap gap-2">
              {can.edit && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act(() => api.archive(c.id, !c.archived_at), c.archived_at ? 'Candidate restored' : 'Candidate archived')}
                  className={`${secondaryButtonClass} disabled:opacity-50`}
                >
                  {c.archived_at ? <ArchiveRestore size={16} aria-hidden="true" /> : <Archive size={16} aria-hidden="true" />}
                  {c.archived_at ? 'Restore' : 'Archive'}
                </button>
              )}
              {can.delete && (
                <button type="button" onClick={() => setDeleting(true)} className={`${secondaryButtonClass.replace('text-gray-700', 'text-red-700')}`}>
                  <Trash2 size={16} aria-hidden="true" /> Delete permanently
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {dialog}
      {deleting && (
        <DeleteDialog
          candidate={c}
          onClose={() => setDeleting(false)}
          onSubmit={async () => {
            await api.remove(c.id);
            toast.success('Candidate deleted');
            navigate(back, { replace: true });
          }}
        />
      )}
    </Page>
  );
}

export default function CandidateDetailPage() {
  const { id } = useParams();
  return <Candidate key={id} id={id} />;
}
