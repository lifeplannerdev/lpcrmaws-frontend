export const MANAGE = 'processing:weekly_tasks_admin';
export const MEMBER = 'processing:weekly_tasks_member';

export const CONTENT_TYPES = [
  { value: 'POSTER', label: 'Poster content' },
  { value: 'REEL_PODCAST', label: 'Reel and podcast deep content' },
  { value: 'OTHER', label: 'Other' },
];

export const STATUS = {
  PENDING: { label: 'To write', cell: 'border-gray-200 bg-white', text: 'text-gray-600' },
  SUBMITTED: { label: 'Waiting for review', cell: 'border-amber-300 bg-amber-50', text: 'text-amber-800' },
  CHANGES: { label: 'Changes requested', cell: 'border-red-300 bg-red-50', text: 'text-red-800' },
  APPROVED: { label: 'Approved', cell: 'border-emerald-300 bg-emerald-50', text: 'text-emerald-800' },
};

export const isEditable = (task) => task.status === 'PENDING' || task.status === 'CHANGES';

// The plan as the server takes it, from the values held by the form.
export const toPlan = (v) => ({
  title: v.title.trim(),
  description: v.description,
  content_type: v.content_type,
  assignee: v.assignee ? Number(v.assignee) : null,
});
