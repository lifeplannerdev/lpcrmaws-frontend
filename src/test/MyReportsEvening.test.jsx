import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import MyReportsPage from '../Pages/MyReportsPage';
import { todayIST } from '../utils/reportRules';

let mockLeads = true;
const user = { id: 1, username: 'asha', role_names: ['ADM_EXEC'] };
vi.mock('../context/AuthContext', () => {
  const auth = { accessToken: 't', refreshAccessToken: async () => 't', user: { id: 1, username: 'asha', role_names: ['ADM_EXEC'] } };
  return { useAuth: () => auth };
});
vi.mock('../context/PermissionsContext', () => ({ usePermissions: () => ({ hasAnyPermission: () => mockLeads }) }));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => null }));
vi.mock('../Components/common/CompanySwitcher', () => ({ default: () => null }));
vi.mock('../Components/leads/SpreadsheetView', () => ({ default: ({ leads, onLeadsChange }) => (<div>
  {leads.map((l) => <p key={l.id}>{`${l.name} ${l.status ?? ''}`.trim()}</p>)}
  <button type="button" onClick={() => onLeadsChange(leads.map((l) => (l.id === 6 ? { ...l, status: 'HOT' } : l)))}>mark</button>
</div>) }));

let reports = [];
let dayLeads = [];
let send;
const posts = () => global.fetch.mock.calls.filter(([, o]) => o?.method === 'POST' || o?.method === 'PATCH');
const json = (body, ok = true, status = 200) => Promise.resolve({ ok, status, json: async () => body });

beforeEach(() => {
  localStorage.clear();
  mockLeads = true;
  reports = [];
  dayLeads = [{ id: 5, name: 'Ravi' }];
  send = () => json({ id: 42 }, true, 201);
  global.fetch = vi.fn((url, options) => {
    if (options?.method) return send();
    if (url.includes('next-day-agenda')) return json({});
    if (url.includes('/leads/')) return json({ results: dayLeads });
    return json({ results: reports });
  });
});
afterEach(cleanup);

const open = async () => {
  render(<MyReportsPage />);
  fireEvent.click(await screen.findByRole('button', { name: /new report/i }));
};
const box = () => screen.getByLabelText(/^Evening report/i);
const submit = () => screen.getByRole('button', { name: /submit report/i });
const ready = () => waitFor(() => expect(submit()).not.toBeDisabled());
const type = (el, value) => fireEvent.change(el, { target: { value } });
const old = (over) => ({
  id: 9, name: 'r', report_date: '2026-12-01', report_heading: 'H', report_text: '[Daily Leads Snapshot]\n[]\n\n[Evening Report]\nx',
  next_day_agenda: 'plan', status: 'pending', report_status: 'pending', agenda_status: 'pending', attachments: [], ...over,
});

describe('My reports: the evening box', () => {
  it('holds a lead user back until the box is filled', async () => {
    await open();
    expect(submit()).toBeDisabled();
    expect(screen.getByText('Fill in the evening report before sending.')).toBeInTheDocument();
    type(box(), 'did calls');
    await ready();
  });
  it('sends the lead list with the text, dated in India', async () => {
    dayLeads = [];
    await open();
    type(box(), 'did calls');
    await ready();
    fireEvent.click(submit());
    await waitFor(() => expect(posts()).toHaveLength(1));
    const body = posts()[0][1].body;
    expect(body.get('report_text')).toBe('[Daily Leads Snapshot]\n[]\n\n[Evening Report]\ndid calls');
    expect(body.get('report_date')).toBe(todayIST());
  });
  it('shows the server message', async () => {
    send = () => json({ detail: 'This report can no longer be edited.' }, false, 403);
    await open();
    type(box(), 'x');
    await ready();
    fireEvent.click(submit());
    expect(await screen.findByText('This report can no longer be edited.')).toBeInTheDocument();
  });
  it('offers no Edit for a closed report', async () => {
    reports = [old({ can_edit_report: false, can_edit_agenda: false })];
    render(<MyReportsPage />);
    await screen.findByRole('button', { name: /view details|/i }).catch(() => {});
    await waitFor(() => expect(screen.getByTitle('View details')).toBeInTheDocument());
    expect(screen.queryByTitle('Edit report')).toBeNull();
  });
  it('sends only the rejected half of an old report', async () => {
    reports = [old({ status: 'rejected', agenda_status: 'rejected', can_edit_report: false, can_edit_agenda: true })];
    render(<MyReportsPage />);
    fireEvent.click(await screen.findByTitle('Edit report'));
    expect(screen.queryByLabelText(/^Evening report/i)).toBeNull();
    type(screen.getByLabelText(/^Agenda details/i), 'new plan');
    fireEvent.click(screen.getByRole('button', { name: /update report/i }));
    await waitFor(() => expect(posts()).toHaveLength(1));
    const body = posts()[0][1].body;
    expect(body.get('next_day_agenda')).toBe('new plan');
    expect(body.has('report_text')).toBe(false);
  });
  it('keeps what was typed after closing, with the leads added since, and forgets it once sent', async () => {
    await open();
    await screen.findByText('Ravi');
    type(box(), 'half written');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    dayLeads = [...dayLeads, { id: 6, name: 'Sana' }];
    fireEvent.click(screen.getByRole('button', { name: /new report/i }));
    expect(box()).toHaveValue('half written');
    expect(await screen.findByText('Sana')).toBeInTheDocument();
    await ready();
    fireEvent.click(submit());
    await waitFor(() => expect(Object.keys(localStorage)).toHaveLength(0));
  });
  it('does not post again when the first send had arrived', async () => {
    send = () => Promise.reject(new TypeError('network'));
    const base = global.fetch.getMockImplementation();
    let online = false;
    global.fetch.mockImplementation((url, o) => (!o?.method && url.includes('/reports/my/') && !online
      ? Promise.reject(new TypeError('offline')) : base(url, o)));
    dayLeads = [];
    await open();
    type(box(), 'once');
    await ready();
    fireEvent.click(submit());
    await screen.findByText(/network/i);
    online = true;
    await ready();
    reports = [old({ id: 42, report_date: todayIST(), report_text: '[Daily Leads Snapshot]\n[]\n\n[Evening Report]\nonce' })];
    fireEvent.click(submit());
    await waitFor(() => expect(screen.queryByRole('button', { name: /submit report/i })).toBeNull());
    expect(posts()).toHaveLength(1);
  });
  it('shows today\'s lead statuses in a kept draft, keeping only what was changed here', async () => {
    dayLeads = [{ id: 5, name: 'Ravi', status: 'NEW' }, { id: 6, name: 'Sana', status: 'NEW' }];
    await open();
    await screen.findByText('Ravi NEW');
    type(box(), 'x');
    fireEvent.click(screen.getByRole('button', { name: 'mark' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    dayLeads = [{ id: 5, name: 'Ravi', status: 'ENROLLED' }, { id: 6, name: 'Sana', status: 'NEW' }];
    fireEvent.click(screen.getByRole('button', { name: /new report/i }));
    expect(await screen.findByText('Ravi ENROLLED')).toBeInTheDocument();
    expect(screen.getByText('Sana HOT')).toBeInTheDocument();
  });
  it('holds the send back until the leads are loaded', async () => {
    const base = global.fetch.getMockImplementation();
    let down = true;
    global.fetch.mockImplementation((url, o) => (url.includes('/leads/') && down ? json({}, false, 500) : base(url, o)));
    await open();
    type(box(), 'x');
    const retry = await screen.findByRole('button', { name: /load leads again/i });
    expect(submit()).toBeDisabled();
    down = false;
    fireEvent.click(retry);
    await waitFor(() => expect(submit()).not.toBeDisabled());
  });
  it('dates a report sent just after midnight in India as the new day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-25T19:00:00Z'));
    try {
      dayLeads = [];
      await open();
      type(box(), 'x');
      await waitFor(() => expect(submit()).not.toBeDisabled());
      fireEvent.click(submit());
      await waitFor(() => expect(posts()).toHaveLength(1));
      expect(posts()[0][1].body.get('report_date')).toBe('2026-12-26');
    } finally {
      vi.useRealTimers();
    }
  });
  it('keeps the other half when a reviewer closed one while editing', async () => {
    const mine = old({ report_date: todayIST(), can_edit_report: true, can_edit_agenda: true });
    reports = [mine];
    const base = global.fetch.getMockImplementation();
    global.fetch.mockImplementation((url, o) => (!o?.method && url.endsWith('/reports/9/')
      ? json({ ...mine, can_edit_report: false, report_status: 'approved' }) : base(url, o)));
    render(<MyReportsPage />);
    fireEvent.click(await screen.findByTitle('Edit report'));
    type(screen.getByLabelText(/^Agenda details/i), 'new plan');
    fireEvent.click(screen.getByRole('button', { name: /update report/i }));
    expect(await screen.findByText(/since you opened this/i)).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /update report/i }));
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0][1].body.get('next_day_agenda')).toBe('new plan');
    expect(posts()[0][1].body.has('report_text')).toBe(false);
  });
  it('offers unsent changes made before the report changed elsewhere', async () => {
    reports = [old({ report_date: todayIST(), updated_at: 'a' })];
    render(<MyReportsPage />);
    fireEvent.click(await screen.findByTitle('Edit report'));
    type(screen.getByLabelText(/^Agenda details/i), 'mine');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    cleanup();
    reports = [old({ report_date: todayIST(), updated_at: 'b' })];
    render(<MyReportsPage />);
    fireEvent.click(await screen.findByTitle('Edit report'));
    expect(screen.getByLabelText(/^Agenda details/i)).toHaveValue('plan');
    fireEvent.click(screen.getByRole('button', { name: /restore my unsent changes/i }));
    expect(screen.getByLabelText(/^Agenda details/i)).toHaveValue('mine');
  });
});
