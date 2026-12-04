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

// Floors, asset moves, handovers and the activity log (hr/asset_api_views.py).
export function useAssetSpacesApi() {
  const { authFetch, apiBaseUrl } = useApi();

  return useMemo(() => {
    const request = async (path, { method = 'GET', body } = {}) => {
      const options = { method };
      if (body !== undefined) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(body);
      }
      const res = await authFetch(`${apiBaseUrl}${path}`, options);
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
      listFloors: (params) => request(`/floors/${buildQuery(params)}`),
      createFloor: (data) => post('/floors/', data),
      updateFloor: (id, data) => request(`/floors/${id}/`, { method: 'PATCH', body: data }),
      deleteFloor: (id) => request(`/floors/${id}/`, { method: 'DELETE' }),
      moveAsset: (id, data) => post(`/assets/${id}/move/`, data),
      adjustQuantity: (id, data) => post(`/assets/${id}/adjust-quantity/`, data),
      listHandovers: (params) => request(`/asset-handovers/${buildQuery(params)}`),
      startHandover: (data) => post('/asset-handovers/', data),
      acceptHandover: (id) => post(`/asset-handovers/${id}/accept/`),
      rejectHandover: (id, note = '') => post(`/asset-handovers/${id}/reject/`, { note }),
      cancelHandover: (id) => post(`/asset-handovers/${id}/cancel/`),
      listLog: (params) => request(`/asset-log/${buildQuery(params)}`),
    };
  }, [authFetch, apiBaseUrl]);
}
