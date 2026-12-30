import React from 'react';
import { isSafeUrl } from '../handover/itemTypes';
import SafeLink from '../handover/SafeLink';
import { INTERVIEW_MODES, INTERVIEW_STATUS } from './stages';
import { formatWhen } from './format';

export default function InterviewFacts({ interview: i }) {
  const isLink = /^https?:\/\//i.test(i.place || '') && isSafeUrl(i.place);
  return (
    <div className="text-sm text-gray-700 space-y-0.5">
      <p className="font-semibold text-gray-900">{formatWhen(i.at)}</p>
      <p className="break-words">
        {INTERVIEW_MODES[i.mode] || i.mode}
        {i.place && <>, {isLink ? <SafeLink href={i.place}>{i.place}</SafeLink> : i.place}</>}
        {i.status !== 'planned' && <span className="font-medium">, {(INTERVIEW_STATUS[i.status] || i.status).toLowerCase()}</span>}
      </p>
      {i.interviewers.length > 0 && <p>With {i.interviewers.map((p) => p.name).join(', ')}</p>}
    </div>
  );
}
