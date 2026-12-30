import { vi } from 'vitest';

// A stand-in for the server that follows docs/superpowers/plans/2026-12-30-candidates-pipeline.md.
export const reply = (body, status = 200) => ({
  ok: status < 400,
  status,
  text: async () => (body === null ? '' : JSON.stringify(body)),
  json: async () => body,
});

export const candidate = (over = {}) => ({
  id: 1, name: 'Anu Nair', email: 'anu@example.test', phone: '9876543210', company: 'LP',
  position_applied: 'Counsellor', source: 'Referral', stage: 'applied', rejection_reason: '',
  opening: null, opening_title: '', owner: 7, owner_name: 'Hari HR', hired_user: null,
  archived_at: null, created_at: '2026-12-01T05:00:00Z', updated_at: '2026-12-01T05:00:00Z', resume_url: null,
  next_interview: null, status: 'applied', interview_date: null, rating: null, notes: '',
  can: { edit: true, delete: false, hire: false },
  ...over,
});

export const COUNTS = { applied: 3, screening: 2, interview: 1, offer: 0, hired: 4, rejected: 5, withdrawn: 0 };

export const page = (results, over = {}) => ({
  count: results.length, results, stage_counts: COUNTS, can: { create: true, openings: true, read: true }, ...over,
});

export const interview = (over = {}) => ({
  id: 31, at: '2026-12-30T18:45:00Z', mode: 'video', place: 'https://meet.example.test/a', status: 'planned',
  interviewers: [{ id: 9, name: 'Ivy Interviewer' }], feedback: [], can: { edit: true, feedback: false },
  ...over,
});

export const detail = (over = {}) => ({ ...candidate(), interviews: [], events: [], files: [], ...over });

// routes: { 'GET candidates/': body | (call) => body | response | Promise }. The query string is not part of the key.
export function createServer() {
  const calls = [];
  const routes = {};
  const authFetch = vi.fn(async (url, options = {}) => {
    const [path, query = ''] = url.replace('/api/', '').split('?');
    const method = options.method || 'GET';
    const call = {
      method,
      path,
      query: Object.fromEntries(new URLSearchParams(query)),
      body: options.body instanceof FormData ? Object.fromEntries(options.body.entries())
        : options.body ? JSON.parse(options.body) : undefined,
    };
    calls.push(call);
    const route = routes[`${method} ${path}`];
    if (route === undefined) return reply({ detail: `No route for ${method} ${path}` }, 404);
    const answer = typeof route === 'function' ? await route(call) : route;
    return answer && typeof answer.text === 'function' ? answer : reply(answer);
  });
  return {
    authFetch,
    calls,
    routes,
    sent: (method, path) => calls.filter((c) => c.method === method && c.path === path),
    reset() {
      calls.length = 0;
      Object.keys(routes).forEach((k) => delete routes[k]);
      authFetch.mockClear();
    },
  };
}

export const lostAnswer = () => { throw new TypeError('Failed to fetch'); };
