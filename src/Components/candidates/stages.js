export const STAGES = [
  { id: 'applied', label: 'Applied', badge: 'bg-blue-50 text-blue-800 border-blue-200' },
  { id: 'screening', label: 'Screening', badge: 'bg-violet-50 text-violet-800 border-violet-200' },
  { id: 'interview', label: 'Interview', badge: 'bg-amber-50 text-amber-900 border-amber-200' },
  { id: 'offer', label: 'Offer', badge: 'bg-teal-50 text-teal-800 border-teal-200' },
  { id: 'hired', label: 'Hired', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { id: 'rejected', label: 'Rejected', badge: 'bg-red-50 text-red-800 border-red-200' },
  { id: 'withdrawn', label: 'Withdrawn', badge: 'bg-gray-100 text-gray-700 border-gray-200' },
];

export const stageOf = (id) => STAGES.find((s) => s.id === id) || { id, label: id, badge: STAGES[6].badge };

// Hired is only reachable through the hire step, which has its own right.
export const stagesFor = (candidate) => STAGES.filter((s) => s.id !== candidate.stage
  && (s.id === 'hired' ? candidate.can?.hire : candidate.can?.edit));

export const COMPANIES = [
  { id: 'LP', label: 'LP Group' },
  { id: 'FLAG', label: 'FLAG' },
  { id: 'FDS', label: 'FDS' },
];

export const companyLabel = (id) => COMPANIES.find((c) => c.id === id)?.label || id;

export const INTERVIEW_MODES = { in_person: 'In person', phone: 'Phone', video: 'Video' };
export const INTERVIEW_STATUS = { planned: 'Planned', done: 'Done', missed: 'Missed', cancelled: 'Cancelled' };
export const FILE_KINDS = { resume: 'Resume', id: 'ID', certificate: 'Certificate', other: 'Other' };
