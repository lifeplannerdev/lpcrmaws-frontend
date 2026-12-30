import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import { StageBadge, panelClass, focusRing } from './parts';
import { companyLabel } from './stages';
import { formatWhen } from './format';

const Row = React.memo(function Row({ candidate: c, from }) {
  return (
    <li className="relative p-4 grid gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_auto] sm:items-center hover:bg-gray-50 transition-colors">
      <div className="min-w-0">
        <Link
          to={`/candidates/${c.id}`}
          state={{ from }}
          className={`font-semibold text-gray-900 break-words rounded after:absolute after:inset-0 ${focusRing}`}
        >
          {c.name}
        </Link>
        <p className="text-sm text-gray-600 break-words">{[c.opening_title || c.position_applied, companyLabel(c.company)].filter(Boolean).join(', ')}</p>
      </div>
      <div className="min-w-0 text-sm text-gray-600">
        <p className="break-words">{c.phone || c.email}</p>
        {c.next_interview ? (
          <p className="flex items-center gap-1.5 text-gray-800">
            <CalendarClock size={14} className="text-indigo-600 shrink-0" aria-hidden="true" />
            <span><span className="sr-only">Next interview </span>{formatWhen(c.next_interview.at)}</span>
          </p>
        ) : c.owner_name && <p className="truncate">Owner: {c.owner_name}</p>}
      </div>
      <div className="flex items-center gap-2 sm:w-28 sm:justify-end">
        {c.archived_at && <span className="text-xs text-gray-600">Archived</span>}
        <StageBadge stage={c.stage} />
      </div>
    </li>
  );
});

export default function CandidateList({ candidates, from, busy }) {
  return (
    <ul aria-busy={busy} className={`${panelClass} divide-y divide-gray-100 overflow-hidden transition-opacity ${busy ? 'opacity-60' : ''}`}>
      {candidates.map((c) => <Row key={c.id} candidate={c} from={from} />)}
    </ul>
  );
}
