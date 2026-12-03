import React, { useState } from 'react';
import { Send, BadgeCheck, Lock, Ban, Loader2 } from 'lucide-react';
import ModalShell from './ModalShell';
import { errorDetail } from './serverErrors';
import { primaryButtonClass, secondaryButtonClass } from './itemTypes';
import { ROTATION_TYPES, formatDateTime } from './caseStatus';

const dangerButtonClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-red-50 text-red-700 text-sm font-medium border border-red-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Reasons Request sign-off is not available yet (the server enforces the same rules).
const signoffBlockers = (caseData) => {
  const rows = caseData.rows || [];
  const pending = rows.filter((r) => r.action === 'PENDING').length;
  const unrotated = rows.filter(
    (r) => r.action === 'REASSIGN' && ROTATION_TYPES.includes(r.type_snapshot) && !r.rotation_confirmed,
  ).length;
  const blockers = [];
  if (!caseData.successor) blockers.push('Choose a successor');
  if (pending) blockers.push(`${plural(pending, 'item')} pending`);
  if (unrotated) blockers.push(`${plural(unrotated, 'password rotation')} to confirm`);
  return blockers;
};

function ConfirmDialog({ id, title, confirmLabel, danger, onCancel, onConfirm, children }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setSaving(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(errorDetail(err, 'Something went wrong. Try again.'));
      setSaving(false);
    }
  };

  return (
    <ModalShell titleId={id} title={title} onClose={onCancel} busy={saving} maxWidth="sm:max-w-md">
      <div className="px-5 py-4 space-y-4">
        {error && (
          <div role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
            {error}
          </div>
        )}
        {children}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <button type="button" onClick={onCancel} disabled={saving} className={`${secondaryButtonClass} disabled:opacity-50`}>
            Keep open
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={saving}
            className={danger ? dangerButtonClass : primaryButtonClass}
          >
            {saving && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function CloseDialog({ caseData, onCancel, onClose }) {
  const [deactivate, setDeactivate] = useState(false);
  const flag = !!caseData.deactivate_leaver_on_close;
  const leaver = caseData.leaver_name;

  return (
    <ConfirmDialog
      id="close-case-title"
      title="Close this case?"
      confirmLabel="Close case"
      onCancel={onCancel}
      onConfirm={() => onClose(flag && deactivate)}
    >
      <p className="text-sm text-gray-700">
        Reassigned items move to their new holders and are marked transferred. Retired items are marked retired.
        This cannot be undone.
      </p>
      {flag && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2">
          <p className="text-sm font-medium text-amber-900">This will also deactivate {leaver}&apos;s account.</p>
          <label className="flex items-start gap-3 min-h-[44px] cursor-pointer">
            <input
              type="checkbox"
              checked={deactivate}
              onChange={(e) => setDeactivate(e.target.checked)}
              className="mt-0.5 h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500"
            />
            <span className="text-sm text-gray-800">Yes, deactivate {leaver}&apos;s account</span>
          </label>
          <p className="text-xs text-amber-900">Leave this unticked to close the case and keep the account active.</p>
        </div>
      )}
    </ConfirmDialog>
  );
}

export default function SignoffBar({
  caseData, canManage, canSignOff, busy, onRequestSignoff, onSignOff, onClose, onCancel,
}) {
  const [dialog, setDialog] = useState(null); // 'close' | 'cancel' | null
  const { status } = caseData;
  const blockers = status === 'IN_PROGRESS' ? signoffBlockers(caseData) : [];
  const signed = !!caseData.signed_off_at;
  const canCancel = canManage && (status === 'IN_PROGRESS' || status === 'AWAITING_SIGNOFF');

  let message;
  if (status === 'IN_PROGRESS') {
    message = blockers.length ? `Before sign-off: ${blockers.join(', ')}.` : 'Ready to request sign-off.';
  } else if (status === 'AWAITING_SIGNOFF') {
    message = signed
      ? `Signed off ${formatDateTime(caseData.signed_off_at)}. Ready to close.`
      : `Waiting for sign-off by ${caseData.successor_name || 'the successor'}.`;
  } else if (status === 'CLOSED') {
    message = `Closed ${formatDateTime(caseData.closed_at)}.`;
  } else if (status === 'CANCELLED') {
    message = 'This case was cancelled. The register was left unchanged.';
  }

  const actions = [];
  if (status === 'IN_PROGRESS' && canManage) {
    actions.push(
      <button key="request" type="button" onClick={onRequestSignoff} disabled={busy || blockers.length > 0} className={primaryButtonClass}>
        <Send size={16} aria-hidden="true" /> Request sign-off
      </button>,
    );
  }
  if (status === 'AWAITING_SIGNOFF' && !signed && canSignOff) {
    actions.push(
      <button key="signoff" type="button" onClick={onSignOff} disabled={busy} className={primaryButtonClass}>
        <BadgeCheck size={16} aria-hidden="true" /> Sign off
      </button>,
    );
  }
  if (status === 'AWAITING_SIGNOFF' && signed && canManage) {
    actions.push(
      <button key="close" type="button" onClick={() => setDialog('close')} disabled={busy} className={primaryButtonClass}>
        <Lock size={16} aria-hidden="true" /> Close case
      </button>,
    );
  }
  if (canCancel) {
    actions.push(
      <button key="cancel" type="button" onClick={() => setDialog('cancel')} disabled={busy} className={dangerButtonClass}>
        <Ban size={16} aria-hidden="true" /> Cancel case
      </button>,
    );
  }

  return (
    <section aria-label="Sign-off" className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-gray-700" aria-live="polite">{message}</p>
        {actions.length > 0 && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>

      {dialog === 'close' && (
        <CloseDialog
          caseData={caseData}
          onCancel={() => setDialog(null)}
          onClose={async (confirmDeactivate) => {
            await onClose(confirmDeactivate);
            setDialog(null);
          }}
        />
      )}
      {dialog === 'cancel' && (
        <ConfirmDialog
          id="cancel-case-title"
          title="Cancel this case?"
          confirmLabel="Cancel case"
          danger
          onCancel={() => setDialog(null)}
          onConfirm={async () => {
            await onCancel();
            setDialog(null);
          }}
        >
          <p className="text-sm text-gray-700">
            The checklist is discarded and every register item stays with {caseData.leaver_name}.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}
