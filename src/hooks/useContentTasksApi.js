import { useMemo } from 'react';
import { useApi } from '../context/ApiContext';

const BASE = 'processing-tasks';
const LOST = 'No answer from the server. It may have been saved, so check before you try again.';

// The server answers { detail } or { field: [messages] }.
const messageFrom = (data, status) => {
  if (typeof data?.detail === 'string') return data.detail;
  const first = data && Object.values(data)[0];
  if (first) return [first].flat()[0];
  return status === 403 ? 'You do not have permission to do this.' : `Request failed (${status})`;
};

export function useContentTasksApi() {
  const { authFetch, apiBaseUrl } = useApi();

  return useMemo(() => {
    const pending = new Map();

    const send = async (method, path, body) => {
      const writing = method !== 'GET';
      const options = { method };
      if (body !== undefined) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(body);
      }
      let res;
      let text;
      try {
        res = await authFetch(`${apiBaseUrl}/${BASE}/${path}`, options);
        text = await res.text();
      } catch (cause) {
        if (!(cause instanceof TypeError)) throw cause;
        throw new Error(writing ? LOST : 'No connection to the server. Check your internet and try again.', { cause });
      } finally {
        // A read that began before this write must not answer a read that comes after it.
        if (writing) pending.clear();
      }
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { /* an HTML error page */ }
      if (!res.ok) throw new Error(messageFrom(data, res.status));
      return data;
    };

    // The same read is never in flight twice.
    const get = (path) => {
      if (!pending.has(path)) {
        const request = send('GET', path).finally(() => {
          if (pending.get(path) === request) pending.delete(path);
        });
        pending.set(path, request);
      }
      return pending.get(path);
    };

    return {
      week: (weekStart) => get(`week/?week_start=${weekStart}`),
      save: (id, values) => send('PATCH', `tasks/${id}/`, values),
      submit: (id, values) => send('POST', `tasks/${id}/submit/`, values),
      approve: (id, remarks) => send('POST', `tasks/${id}/approve/`, { remarks }),
      requestChanges: (id, remarks) => send('POST', `tasks/${id}/request-changes/`, { remarks }),
      add: (values) => send('POST', 'tasks/', values),
      remove: (id) => send('DELETE', `tasks/${id}/`),
      templates: (page = 1) => get(`templates/?page=${page}`),
      addTemplate: (values) => send('POST', 'templates/', values),
      updateTemplate: (id, values) => send('PATCH', `templates/${id}/`, values),
    };
  }, [authFetch, apiBaseUrl]);
}
