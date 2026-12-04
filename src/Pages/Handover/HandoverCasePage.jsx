import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRightLeft, Loader2, AlertTriangle, SearchX, Plus } from 'lucide-react';
import Navbar from '../../Components/layouts/Navbar';
import { useApi } from '../../context/ApiContext';
import { useAuth } from '../../context/AuthContext';
import { usePermissions } from '../../context/PermissionsContext';
import { useHandoverApi } from '../../hooks/useHandoverApi';
import CaseChecklist from '../../Components/handover/CaseChecklist';
import SignoffBar from '../../Components/handover/SignoffBar';
import AuditPanel from '../../Components/handover/AuditPanel';
import ItemFormModal from '../../Components/handover/ItemFormModal';
import { fetchActiveStaff, personName } from '../../Components/handover/staff';
import { errorDetail } from '../../Components/handover/serverErrors';
import { inputClass, primaryButtonClass, secondaryButtonClass } from '../../Components/handover/itemTypes';
import {
  CASE_STATUS_STYLES, REVEALABLE_STATUSES, chipClass, formatDateTime, formatDay,
} from '../../Components/handover/caseStatus';

function SuccessorControl({ caseData, staff, canChange, busy, onSave }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(caseData.successor ?? ''));

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-gray-900 break-words">{caseData.successor_name || 'Not chosen yet'}</span>
        {canChange && (
          <button
            type="button"
            onClick={() => { setValue(String(caseData.successor ?? '')); setEditing(true); }}
            className="text-sm font-medium text-indigo-700 underline min-h-[44px] px-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {caseData.successor ? 'Change' : 'Choose'}<span className="sr-only"> successor</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!value) return;
        if (await onSave(Number(value))) setEditing(false);
      }}
    >
      <label htmlFor="case-successor-select" className="sr-only">Successor</label>
      <select
        id="case-successor-select"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        disabled={busy}
        className={`${inputClass} sm:w-56`}
      >
        <option value="">Choose a person</option>
        {staff.filter((p) => p.id !== caseData.leaver).map((p) => (
          <option key={p.id} value={p.id}>{personName(p)}</option>
        ))}
      </select>
      <button type="submit" disabled={busy || !value} className={primaryButtonClass}>Save</button>
      <button type="button" onClick={() => setEditing(false)} className={secondaryButtonClass}>Cancel</button>
    </form>
  );
}

export default function HandoverCasePage() {
  const { caseId } = useParams();
  const id = Number(caseId);
  const api = useHandoverApi();
  const { authFetch, apiBaseUrl } = useApi();
  const { user } = useAuth();
  const { hasPermission } = usePermissions();

  const [caseData, setCaseData] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | notfound | error
  const [refreshError, setRefreshError] = useState(false);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [staff, setStaff] = useState([]);
  const [addingItem, setAddingItem] = useState(false);

  // Request token: only the latest getCase response may update the page.
  const caseReq = useRef(0);
  const hasCase = useRef(false);

  const reload = useCallback(async () => {
    const req = ++caseReq.current;
    if (!hasCase.current) setState('loading');
    try {
      const data = await api.getCase(id);
      if (req !== caseReq.current) return;
      hasCase.current = true;
      setCaseData(data);
      setRefreshError(false);
      setState('ready');
      setVersion((v) => v + 1);
    } catch (err) {
      if (req !== caseReq.current) return;
      if (hasCase.current) setRefreshError(true);
      else setState(err?.status === 404 || err?.status === 403 ? 'notfound' : 'error');
    }
  }, [api, id]);

  useEffect(() => {
    hasCase.current = false;
    reload();
  }, [reload]);

  const canManage = hasPermission('handover:manage');
  const status = caseData?.status;
  const editable = canManage && status === 'IN_PROGRESS';

  useEffect(() => {
    if (!editable) return undefined;
    let cancelled = false;
    fetchActiveStaff(authFetch, apiBaseUrl, { pageSize: 100 })
      .then((list) => !cancelled && setStaff(list))
      .catch(() => !cancelled && setStaff([]));
    return () => { cancelled = true; };
  }, [editable, authFetch, apiBaseUrl]);

  // Runs one case action, then reloads. Returns true on success; errors show the server detail.
  const run = async (fn, successMessage) => {
    setBusy(true);
    setActionError('');
    try {
      await fn();
      if (successMessage) toast.success(successMessage);
      await reload();
      return true;
    } catch (err) {
      setActionError(errorDetail(err, 'That did not work. Try again.'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleClose = async (confirmDeactivate) => {
    const flagged = !!caseData.deactivate_leaver_on_close;
    const leaverName = caseData.leaver_name;
    const result = await api.closeCase(id, { confirmDeactivate }); // errors are shown in the dialog
    setActionError('');
    toast.success('Case closed');
    if (flagged && !result?.leaver_deactivated) {
      toast(`Account deactivation was skipped; ${leaverName}'s account is still active.`);
    }
    await reload();
  };

  if (state !== 'ready') {
    return (
      <div className="min-h-screen bg-gray-50 pb-12">
        <Navbar />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <BackLink />
          {state === 'loading' && (
            <p role="status" className="flex items-center gap-2 text-sm text-gray-500 py-12">
              <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading case...
            </p>
          )}
          {state === 'notfound' && (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm py-12 px-4 text-center text-gray-500">
              <SearchX className="mx-auto h-12 w-12 text-gray-300 mb-3" aria-hidden="true" />
              <h1 className="font-medium text-gray-800">Case not found or you do not have access to it.</h1>
            </div>
          )}
          {state === 'error' && (
            <div role="alert" className="flex items-start gap-3 text-red-800 bg-red-50 border border-red-200 rounded-xl p-4">
              <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">Could not load this case.</p>
                <button type="button" onClick={reload} className={`${secondaryButtonClass} mt-2`}>Retry</button>
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  const chip = CASE_STATUS_STYLES[status] || CASE_STATUS_STYLES.DRAFT;
  const userId = user?.id;
  const isSuccessor = userId != null && userId === caseData.successor;
  const canSignOff = isSuccessor || hasPermission('handover:signoff');
  const isParticipant = !!user?.is_superuser || (userId != null && (userId === caseData.opened_by || isSuccessor));
  const canReveal = hasPermission('handover:reveal_secrets') && REVEALABLE_STATUSES.includes(status) && isParticipant;
  const canSeeAudit = hasPermission('handover:view_all') || canManage;

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <BackLink />

        <header className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3 break-words min-w-0">
              <ArrowRightLeft className="h-6 w-6 text-indigo-600 shrink-0" aria-hidden="true" />
              Handover: {caseData.leaver_name}
            </h1>
            <span className={`${chipClass} ${chip.className}`}>{chip.label}</span>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div>
              <dt className="text-gray-500">Successor</dt>
              <dd>
                <SuccessorControl
                  key={caseData.successor ?? 'none'}
                  caseData={caseData}
                  staff={staff}
                  canChange={editable}
                  busy={busy}
                  onSave={(userIdToSet) => run(() => api.setSuccessor(id, userIdToSet), 'Successor updated')}
                />
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Last working day</dt>
              <dd className="font-medium text-gray-900">{formatDay(caseData.last_working_day) || 'Not set'}</dd>
            </div>
            <div>
              <dt className="text-gray-500">Opened</dt>
              <dd className="font-medium text-gray-900">
                {caseData.opened_by_name || 'Unknown'}
                <span className="block font-normal text-gray-600">{formatDateTime(caseData.opened_at)}</span>
              </dd>
            </div>
            <div>
              <dt className="text-gray-500">Reason</dt>
              <dd className="font-medium text-gray-900 break-words">{caseData.reason || 'Not given'}</dd>
            </div>
          </dl>
          {caseData.notes && <p className="mt-4 text-sm text-gray-700 whitespace-pre-line break-words">{caseData.notes}</p>}
          {caseData.deactivate_leaver_on_close && (
            <p className="mt-3 text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              {caseData.leaver_name}&apos;s account is set to be deactivated on close (confirmed again when closing).
            </p>
          )}
        </header>

        {refreshError && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            Could not refresh the case. What you see may be out of date.
            <button type="button" onClick={reload} className="underline font-medium min-h-[44px]">Retry</button>
          </div>
        )}
        {actionError && (
          <div role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {actionError}
          </div>
        )}

        <SignoffBar
          caseData={caseData}
          canManage={canManage}
          canSignOff={canSignOff}
          busy={busy}
          onRequestSignoff={() => run(() => api.requestSignoff(id), 'Sign-off requested')}
          onSignOff={() => run(() => api.signOff(id), 'Case signed off')}
          onClose={handleClose}
          onCancel={async () => {
            await api.cancelCase(id); // errors are shown in the dialog
            setActionError('');
            toast.success('Case cancelled');
            await reload();
          }}
        />

        <div className={`grid gap-6 ${canSeeAudit ? 'lg:grid-cols-[1fr_320px]' : ''}`}>
          <div className="space-y-6 min-w-0">
            <CaseChecklist
              caseData={caseData}
              staff={staff}
              canEdit={editable}
              canReveal={canReveal}
              busy={busy}
              onResolve={(row, payload) => run(() => api.resolveRow(id, row.id, payload), 'Checklist updated')}
            />

            {editable && (
              <section aria-labelledby="materials-heading" className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-6">
                <h2 id="materials-heading" className="text-lg font-semibold text-gray-900">Materials</h2>
                <p className="text-sm text-gray-600 mt-1 mb-3">
                  Found something during handover? Add it to {caseData.leaver_name}&apos;s register and this checklist.
                </p>
                <button type="button" onClick={() => setAddingItem(true)} className={secondaryButtonClass}>
                  <Plus size={16} aria-hidden="true" /> Add file / link / note to this case
                </button>
              </section>
            )}
          </div>
          {canSeeAudit && <AuditPanel caseId={id} refreshKey={version} />}
        </div>
      </main>

      <ItemFormModal
        open={addingItem}
        caseId={id}
        holder={{ id: caseData.leaver, name: caseData.leaver_name }}
        onClose={() => setAddingItem(false)}
        onSaved={() => {
          toast.success('Added to the case');
          reload();
        }}
      />
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to="/handover?tab=cases"
      className="inline-flex items-center gap-2 text-sm font-medium text-indigo-700 min-h-[44px] rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
    >
      <ArrowLeft size={16} aria-hidden="true" /> Back to cases
    </Link>
  );
}
