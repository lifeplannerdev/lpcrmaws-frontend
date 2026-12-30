// Rights that open the pipeline; `candidates:interview` alone does not.
export const PIPELINE_PERMISSIONS = [
  'candidates:read_tenant', 'candidates:read_any', 'candidates:create', 'candidates:edit_tenant',
  'candidates:edit_any', 'candidates:delete_any', 'candidates:hire',
];

export function candidatesHome(permissions = {}) {
  const own = permissions.candidates || [];
  if (permissions['*']?.includes('*') || own.includes('*')) return '/candidates';
  if (PIPELINE_PERMISSIONS.some((p) => own.includes(p.split(':')[1]))) return '/candidates';
  if (own.includes('manage_openings')) return '/candidates/openings';
  return '/candidates/my-interviews';
}

export const canRead = (hasPermission) =>
  hasPermission('candidates:read_tenant') || hasPermission('candidates:read_any');

// Who the server lets into My interviews and gives feedback rights when assigned.
export const canInterview = (hasPermission) =>
  canRead(hasPermission) || ['interview', 'edit_tenant', 'edit_any'].some((p) => hasPermission(`candidates:${p}`));

export const seesAllCompanies = (hasPermission) =>
  hasPermission('candidates:read_any') || hasPermission('candidates:edit_any');
