import { format, isValid, parseISO } from 'date-fns';

// Chips always carry text, so color is never the only signal.
export const CASE_STATUS_STYLES = {
  DRAFT: { label: 'Draft', className: 'bg-gray-100 text-gray-700 border-gray-300' },
  IN_PROGRESS: { label: 'In progress', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  AWAITING_SIGNOFF: { label: 'Awaiting sign-off', className: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  CLOSED: { label: 'Closed', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  CANCELLED: { label: 'Cancelled', className: 'bg-gray-100 text-gray-700 border-gray-300' },
};

export const ROW_ACTION_STYLES = {
  PENDING: { label: 'Pending', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  REASSIGN: { label: 'Reassign', className: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  RETIRE: { label: 'Retire', className: 'bg-gray-100 text-gray-700 border-gray-300' },
};

export const ROTATION_TYPES = ['LOGIN', 'MAILBOX'];
export const REVEALABLE_STATUSES = ['IN_PROGRESS', 'AWAITING_SIGNOFF'];

export const chipClass = 'inline-flex items-center px-2 py-0.5 rounded-full border text-xs font-medium whitespace-nowrap';

const formatWith = (value, pattern) => {
  if (!value) return '';
  const d = parseISO(value);
  return isValid(d) ? format(d, pattern) : '';
};

export const formatDay = (value) => formatWith(value, 'd MMM yyyy');
export const formatDateTime = (value) => formatWith(value, 'd MMM yyyy, HH:mm');
