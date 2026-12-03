import { useMemo } from 'react';
import { useApi } from '../context/ApiContext';

const buildQuery = (params) => {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') qs.append(key, value);
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
};

const errorMessage = (data, status) => {
  if (data && typeof data === 'object') {
    if (typeof data.detail === 'string') return data.detail;
    for (const [field, value] of Object.entries(data)) {
      const msg = Array.isArray(value) ? value[0] : value;
      if (typeof msg === 'string') return `${field}: ${msg}`;
    }
  }
  return `Request failed (${status})`;
};

export function useHandoverApi() {
  const { authFetch, apiBaseUrl } = useApi();

  return useMemo(() => {
    const base = `${apiBaseUrl}/api/handover`;

    const request = async (path, { method = 'GET', body } = {}) => {
      const options = { method };
      if (body instanceof FormData) {
        options.body = body;
      } else if (body !== undefined) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(body);
      }
      const res = await authFetch(`${base}${path}`, options);
      const text = await res.text();
      let data = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = null;
        }
      }
      if (!res.ok) {
        const err = new Error(errorMessage(data, res.status));
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    };

    const post = (path, body = {}) => request(path, { method: 'POST', body });

    return {
      listItems: (params) => request(`/items/${buildQuery(params)}`),
      createItem: (data) => post('/items/', data),
      updateItem: (id, data) => request(`/items/${id}/`, { method: 'PATCH', body: data }),
      listCases: (params) => request(`/cases/${buildQuery(params)}`),
      getCase: (id) => request(`/cases/${id}/`),
      openCase: (data) => post('/cases/', data),
      setSuccessor: (id, userId) => post(`/cases/${id}/successor/`, { successor: userId }),
      resolveRow: (caseId, rowId, data) => post(`/cases/${caseId}/items/${rowId}/resolve/`, data),
      addItemToCase: (caseId, data) => post(`/cases/${caseId}/add-item/`, data),
      requestSignoff: (id) => post(`/cases/${id}/request-signoff/`),
      signOff: (id) => post(`/cases/${id}/signoff/`),
      closeCase: (id, { confirmDeactivate } = {}) =>
        post(`/cases/${id}/close/`, { confirm_deactivate: !!confirmDeactivate }),
      cancelCase: (id) => post(`/cases/${id}/cancel/`),
      reveal: (itemId, caseId) => post(`/items/${itemId}/reveal/`, { case: caseId }),
      listAudit: (params) => request(`/audit/${buildQuery(params)}`),
    };
  }, [authFetch, apiBaseUrl]);
}
