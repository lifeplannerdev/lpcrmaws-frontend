// Shared staff loading for handover pickers (same /staff/ endpoint and params as StaffPage).
export const personName = (s) =>
  `${s.first_name || ''} ${s.last_name || ''}`.trim() || s.name || s.username || `User ${s.id}`;

export async function fetchActiveStaff(authFetch, apiBaseUrl, { search = '', pageSize = 50 } = {}) {
  const qs = new URLSearchParams({ status: 'active', page_size: String(pageSize) });
  if (search) qs.set('search', search);
  const res = await authFetch(`${apiBaseUrl}/staff/?${qs.toString()}`);
  if (!res.ok) throw new Error('Could not load staff');
  const data = await res.json();
  return Array.isArray(data) ? data : data.results || [];
}
