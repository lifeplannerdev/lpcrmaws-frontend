import React, { useState } from 'react';
import { ArrowRightLeft, Archive, ClipboardCheck } from 'lucide-react';
import RevealButton from './RevealButton';
import ItemDetails from './ItemDetails';
import { personName } from './staff';
import { ITEM_TYPES, TYPE_ORDER, inputClass, primaryButtonClass, secondaryButtonClass } from './itemTypes';
import { ROTATION_TYPES, ROW_ACTION_STYLES, chipClass } from './caseStatus';

// Options for the new-holder select: active staff minus the leaver, plus the current holder or successor
// if they are not in the loaded list.
const holderOptions = (staff, caseData, row) => {
  const options = staff.filter((p) => p.id !== caseData.leaver).map((p) => ({ id: p.id, name: personName(p) }));
  const ensure = (id, name) => {
    if (id && !options.some((o) => o.id === id)) options.unshift({ id, name: name || `User ${id}` });
  };
  ensure(row.new_holder, row.new_holder_name);
  ensure(caseData.successor, caseData.successor_name);
  return options;
};

function ChecklistRow({ row, caseData, staff, canEdit, canReveal, busy, onResolve }) {
  const [newHolder, setNewHolder] = useState(String(row.new_holder ?? caseData.successor ?? ''));
  const [note, setNote] = useState(row.note || '');
  const type = ITEM_TYPES[row.type_snapshot] || ITEM_TYPES.NOTE;
  const Icon = type.icon;
  const chip = ROW_ACTION_STYLES[row.action] || ROW_ACTION_STYLES.PENDING;
  const title = row.title_snapshot || type.label;
  const credential = row.credential_summary;
  const showRotation = row.action === 'REASSIGN' && !!row.needs_rotation;
  const showReveal = canReveal && ROTATION_TYPES.includes(row.type_snapshot) && !!credential;
  const idBase = `row-${row.id}`;

  const actionText =
    row.action === 'REASSIGN'
      ? `Reassign to ${row.new_holder_name || 'the successor'}`
      : row.action === 'RETIRE'
        ? 'Retire'
        : 'Pending';

  return (
    <li className="py-4 px-1">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600 shrink-0" aria-hidden="true">
          <Icon size={18} />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="font-medium text-gray-900 break-words">{title}</p>
              <span className={`${chipClass} ${chip.className}`}>{actionText}</span>
            </div>
            <p className="text-sm text-gray-500">
              {type.label}
              {credential && ` · ${[credential.title, credential.username].filter(Boolean).join(' / ')}`}
            </p>
            <ItemDetails detail={row.item_detail} />
            {!canEdit && row.note && <p className="text-sm text-gray-700 mt-1 break-words">Note: {row.note}</p>}
          </div>

          {canEdit && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`${idBase}-holder`} className="block text-xs font-medium text-gray-700 mb-1">
                  New holder for {title}
                </label>
                <select
                  id={`${idBase}-holder`}
                  value={newHolder}
                  onChange={(e) => setNewHolder(e.target.value)}
                  disabled={busy}
                  className={inputClass}
                >
                  <option value="">Choose a person</option>
                  {holderOptions(staff, caseData, row).map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={`${idBase}-note`} className="block text-xs font-medium text-gray-700 mb-1">
                  Note for {title}
                </label>
                <input
                  id={`${idBase}-note`}
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={busy}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {(canEdit || showRotation || showReveal) && (
            <div className="flex flex-wrap items-center gap-2">
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => onResolve(row, { action: 'REASSIGN', new_holder: newHolder ? Number(newHolder) : null, note })}
                    disabled={busy}
                    aria-label={`Reassign ${title}`}
                    className={primaryButtonClass}
                  >
                    <ArrowRightLeft size={16} aria-hidden="true" /> Reassign
                  </button>
                  <button
                    type="button"
                    onClick={() => onResolve(row, { action: 'RETIRE', note })}
                    disabled={busy}
                    aria-label={`Retire ${title}`}
                    className={`${secondaryButtonClass} disabled:opacity-50`}
                  >
                    <Archive size={16} aria-hidden="true" /> Retire
                  </button>
                </>
              )}
              {showRotation && (
                <label className="inline-flex items-center gap-2 min-h-[44px] px-2 text-sm text-gray-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!row.rotation_confirmed}
                    disabled={!canEdit || busy}
                    onChange={(e) =>
                      onResolve(row, {
                        action: 'REASSIGN',
                        new_holder: row.new_holder,
                        note,
                        rotation_confirmed: e.target.checked,
                      })
                    }
                    className="h-5 w-5 rounded border-gray-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500"
                  />
                  <span>
                    Password rotated<span className="sr-only"> for {title}</span>
                  </span>
                </label>
              )}
              {showReveal && <RevealButton itemId={row.item} caseId={caseData.id} label={title} />}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export default function CaseChecklist({ caseData, staff, canEdit, canReveal, busy, onResolve }) {
  const rows = caseData.rows || [];
  const groups = TYPE_ORDER.map((t) => ({ type: t, rows: rows.filter((r) => r.type_snapshot === t) })).filter(
    (g) => g.rows.length,
  );
  const resolved = rows.filter((r) => r.action !== 'PENDING').length;

  return (
    <section aria-labelledby="checklist-heading" className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sm:p-6 min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h2 id="checklist-heading" className="text-lg font-semibold text-gray-900">Checklist</h2>
        {rows.length > 0 && (
          <p className="text-sm text-gray-500">{resolved} of {rows.length} resolved</p>
        )}
      </div>
      {rows.length === 0 ? (
        <div className="py-10 text-center text-gray-500">
          <ClipboardCheck className="mx-auto h-12 w-12 text-gray-300 mb-3" aria-hidden="true" />
          <p className="font-medium text-gray-800">Nothing on the checklist.</p>
          <p className="text-sm">The leaver held no active register items when the case opened.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(({ type, rows: groupRows }) => (
            <div key={type}>
              <h3 className="text-sm font-semibold text-gray-800 border-b border-gray-100 pb-2">
                {ITEM_TYPES[type].plural} <span className="font-normal text-gray-500">({groupRows.length})</span>
              </h3>
              <ul className="divide-y divide-gray-100">
                {groupRows.map((row) => (
                  <ChecklistRow
                    // Reset local edits after the row is resolved or the successor changes.
                    key={`${row.id}:${row.resolved_at || ''}:${caseData.successor || ''}`}
                    row={row}
                    caseData={caseData}
                    staff={staff}
                    canEdit={canEdit}
                    canReveal={canReveal}
                    busy={busy}
                    onResolve={onResolve}
                  />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
