import { useMemo } from 'react';
import { useApi } from '../context/ApiContext';
import { STAGES } from '../Components/candidates/stages';

export const PAGE_SIZE = 50;
export const COLUMN_SIZE = 25;
const LOST = 'No answer from the server. It may have been saved, so check before you try again.';

const buildQuery = (params) => {
  const qs = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') qs.append(key, value);
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
};

const formOf = (values) => {
  const form = new FormData();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null) form.append(key, value);
  });
  return form;
};

const errorFrom = (data, status) => {
  let message = `Request failed (${status})`;
  if (typeof data?.detail === 'string') message = data.detail;
  else if (status === 403) message = 'You do not have permission to do this.';
  const err = new Error(message);
  err.status = status;
  err.data = data;
  return err;
};

// Contract: docs/superpowers/plans/2026-12-30-candidates-pipeline.md
export function useCandidatesApi() {
  const { authFetch, apiBaseUrl } = useApi();

  return useMemo(() => {
    const pending = new Map();

    const send = async (method, path, body) => {
      const options = { method };
      if (body instanceof FormData) options.body = body;
      else if (body !== undefined) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = JSON.stringify(body);
      }
      const writing = method !== 'GET';
      let res;
      let text;
      try {
        res = await authFetch(`${apiBaseUrl}/${path}`, options);
        text = await res.text();
      } catch (cause) {
        if (!(cause instanceof TypeError)) throw cause;
        const err = new Error(writing ? LOST : 'No connection to the server. Check your internet and try again.');
        err.lost = writing;
        throw err;
      } finally {
        // A read that began before this write must not answer a read that comes after it.
        if (writing) pending.clear();
      }
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { /* an HTML error page */ }
      if (!res.ok) {
        const err = errorFrom(data, res.status);
        if (writing && (res.status === 502 || res.status === 504)) {
          err.lost = true;
          err.data = null;
          err.message = LOST;
        }
        throw err;
      }
      return data;
    };

    const get = (path) => {
      if (!pending.has(path)) {
        const request = send('GET', path).finally(() => {
          if (pending.get(path) === request) pending.delete(path);
        });
        pending.set(path, request);
      }
      return pending.get(path);
    };

    const list = (filters) => get(`candidates/${buildQuery({ page: 1, page_size: PAGE_SIZE, ...filters })}`);

    return {
      list,
      board: async (filters) => {
        const answers = await Promise.all(STAGES.map((s) => list({ ...filters, stage: s.id, page: 1, page_size: COLUMN_SIZE })));
        return {
          stage_counts: answers[0].stage_counts,
          can: answers[0].can,
          columns: Object.fromEntries(STAGES.map((s, i) => [s.id, answers[i].results])),
        };
      },
      detail: (id) => get(`candidates/${id}/`),
      create: (values) => send('POST', 'candidates/', formOf(values)),
      update: (id, values) => send('PATCH', `candidates/${id}/`, formOf(values)),
      moveStage: (id, stage, reason) => send('POST', `candidates/${id}/stage/`, reason ? { stage, reason } : { stage }),
      addNote: (id, text) => send('POST', `candidates/${id}/notes/`, { text }),
      archive: (id, archived) => send('POST', `candidates/${id}/archive/`, { archived }),
      remove: (id) => send('DELETE', `candidates/${id}/`),
      uploadFile: (id, file, kind) => send('POST', `candidates/${id}/files/`, formOf({ file, kind })),
      removeFile: (id, fileId) => send('DELETE', `candidates/${id}/files/${fileId}/`),
      addInterview: (id, values) => send('POST', `candidates/${id}/interviews/`, values),
      updateInterview: (id, values) => send('PATCH', `candidate-interviews/${id}/`, values),
      sendFeedback: (id, values) => send('POST', `candidate-interviews/${id}/feedback/`, values),
      myInterviews: () => get('candidate-interviews/mine/'),
      hire: (id, userId) => send('POST', `candidates/${id}/hire/`, { user_id: userId }),
      staff: (search) => get(`candidate-staff/${buildQuery({ search })}`),
      openings: (status) => get(`job-openings/${buildQuery({ status })}`),
      addOpening: (values) => send('POST', 'job-openings/', values),
      updateOpening: (id, values) => send('PATCH', `job-openings/${id}/`, values),
    };
  }, [authFetch, apiBaseUrl]);
}
