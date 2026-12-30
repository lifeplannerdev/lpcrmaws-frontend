import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { createServer, interview, reply, lostAnswer } from './candidatesTestServer';

const ctx = vi.hoisted(() => ({ api: null, perms: [] }));
vi.mock('../context/ApiContext', () => ({ useApi: () => ctx.api }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 9, company: 'LP' } }) }));
vi.mock('../context/PermissionsContext', () => ({ usePermissions: () => ({ hasPermission: (p) => ctx.perms.includes(p) }) }));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));

import CandidateOpeningsPage from '../Pages/CandidateOpeningsPage';
import MyInterviewsPage from '../Pages/MyInterviewsPage';
import StaffPermissionsModal from '../Components/staffs/StaffPermissionsModal';
import AddStaffPage from '../Pages/AddStaffPage';
import NotificationBell from '../Components/layouts/NotificationBell';

const server = createServer();
const opening = (over = {}) => ({
  id: 5, company: 'LP', title: 'Counsellor', location: 'Kochi', openings: 3, status: 'open',
  owner: null, owner_name: '', candidates: 7, filled: 1, ...over,
});
beforeEach(() => {
  server.reset();
  ctx.api = { authFetch: server.authFetch, apiBaseUrl: '/api' };
  ctx.perms = [];
});
afterEach(() => vi.restoreAllMocks());
const show = (node, entry = '/') => render(<MemoryRouter initialEntries={[entry]}>{node}</MemoryRouter>);

describe('openings', () => {
  const answer = (manage, results = [opening()]) => ({ results, can: { manage } });

  it('shows filled and open places, and no controls without the right', async () => {
    server.routes['GET job-openings/'] = answer(false);
    show(<CandidateOpeningsPage />);
    expect(await screen.findByText('Counsellor')).toBeInTheDocument();
    expect(server.sent('GET', 'job-openings/')[0].query).toEqual({ status: 'open' });
    expect(screen.getByText('1 of 3 filled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add opening|edit|close/i })).toBeNull();
  });

  it('adds an opening', async () => {
    server.routes['GET job-openings/'] = answer(true, []);
    server.routes['POST job-openings/'] = () => reply(opening(), 201);
    show(<CandidateOpeningsPage />);
    expect(await screen.findByText(/no open positions/i)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /add opening/i })[0]);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /^add$/i }));
    expect(within(dialog).getByText(/enter a title/i)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/title/i), { target: { value: 'Trainer' } });
    fireEvent.change(within(dialog).getByLabelText(/places/i), { target: { value: '2' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^add$/i }));
    await waitFor(() => expect(server.sent('POST', 'job-openings/')[0]?.body).toEqual({
      company: 'LP', title: 'Trainer', location: '', openings: 2, owner: null,
    }));
  });

  it('does not add an opening again after a lost answer', async () => {
    server.routes['GET job-openings/'] = answer(true);
    server.routes['POST job-openings/'] = lostAnswer;
    show(<CandidateOpeningsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /add opening/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/title/i), { target: { value: 'Trainer' } });
    fireEvent.click(within(dialog).getByRole('button', { name: /^add$/i }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/check/i);
    expect(within(dialog).queryByRole('button', { name: /^add$/i })).toBeNull();
    fireEvent.submit(dialog.querySelector('form'));
    expect(server.sent('POST', 'job-openings/')).toHaveLength(1);
    expect(server.sent('GET', 'job-openings/')).toHaveLength(2);
    fireEvent.click(within(dialog).getByRole('button', { name: /close and check/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks before dropping a typed opening, and asks the server for owners of its company', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    server.routes['GET job-openings/'] = answer(true);
    server.routes['GET candidate-staff/'] = { results: [{ id: 12, name: 'Flag Person', role: 'HR', company: 'FLAG' }] };
    show(<CandidateOpeningsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /add opening/i }));
    fireEvent.focus(screen.getByLabelText('Owner'));
    expect(await screen.findByRole('button', { name: /flag person/i })).toBeInTheDocument();
    expect(server.sent('GET', 'candidate-staff/')[0].query).toEqual({ company: 'LP' });
    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'Trainer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/title/i)).toHaveValue('Trainer');
  });

  it('closes an opening', async () => {
    server.routes['GET job-openings/'] = answer(true);
    server.routes['PATCH job-openings/5/'] = opening({ status: 'closed' });
    show(<CandidateOpeningsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /close counsellor/i }));
    await waitFor(() => expect(server.sent('PATCH', 'job-openings/5/')[0]?.body).toEqual({ status: 'closed' }));
  });

  it('shows a failed load as an error', async () => {
    server.routes['GET job-openings/'] = () => reply({ detail: 'Down' }, 500);
    show(<CandidateOpeningsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Down');
  });
});

describe('my interviews', () => {
  const mine = (over) => ({
    ...interview({ can: { edit: false, feedback: true }, ...over }),
    candidate: { id: 1, name: 'Anu Nair', position_applied: 'Counsellor', stage: 'interview', phone: '9876543210', resume_url: 'https://files.example.test/cv.pdf' },
  });

  it('shows the person, the India time and the resume, and saves feedback', async () => {
    server.routes['GET candidate-interviews/mine/'] = { results: [mine()] };
    server.routes['POST candidate-interviews/31/feedback/'] = interview();
    show(<MyInterviewsPage />);
    expect(await screen.findByText('Anu Nair')).toBeInTheDocument();
    expect(screen.getByText(/31 Dec 2026/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /resume/i })).toHaveAttribute('href', 'https://files.example.test/cv.pdf');
    expect(screen.queryByRole('link', { name: 'Anu Nair' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '5' }));
    fireEvent.click(screen.getByRole('button', { name: /save feedback/i }));
    await waitFor(() => expect(server.sent('POST', 'candidate-interviews/31/feedback/')[0]?.body).toEqual({ score: 5, feedback: '' }));
  });

  it('starts from the feedback already given', async () => {
    server.routes['GET candidate-interviews/mine/'] = { results: [mine({ feedback: [{ user: 9, user_name: 'Ivy', score: 2, feedback: 'Shy' }] })] };
    show(<MyInterviewsPage />);
    expect(await screen.findByRole('radio', { name: '2' })).toBeChecked();
    expect(screen.getByLabelText('Feedback')).toHaveValue('Shy');
  });

  it('says so when there are none', async () => {
    server.routes['GET candidate-interviews/mine/'] = { results: [] };
    show(<MyInterviewsPage />);
    expect(await screen.findByText(/no interviews assigned to you/i)).toBeInTheDocument();
  });
});

describe('around the pipeline', () => {
  it('lists every candidate permission in the staff permission editor', () => {
    const all = ['read_tenant', 'read_any', 'create', 'edit_tenant', 'edit_any', 'delete_any', 'interview', 'manage_openings', 'hire']
      .map((p) => `candidates:${p}`);
    const { container } = render(
      <StaffPermissionsModal isOpen onClose={() => {}} staffId={1} currentPermissions={all} onSave={() => {}} authFetch={vi.fn()} apiBaseUrl="/api" />,
    );
    const labels = ['View Candidates (Own Company)', 'View Candidates (All Companies)', 'Add Candidates', 'Edit Candidates (Own Company)',
      'Edit Candidates (All Companies)', 'Delete Candidates Permanently', 'Interview Assigned Candidates', 'Manage Job Openings', 'Hire Candidates'];
    labels.forEach((label) => expect(within(container).getByText(label)).toBeInTheDocument());
  });

  it('opens My interviews from an interview notification', () => {
    const note = { id: 1, type: 'interview', message: 'You interview Asha (report to room 2)', related_id: 31, created_at: '2026-12-30T05:00:00Z' };
    show(
      <Routes>
        <Route path="/" element={<NotificationBell notifications={[note]} unreadCount={0} onClearNotifications={() => {}} onMarkRead={() => {}} />} />
        <Route path="/candidates/my-interviews" element={<p>My interviews page</p>} />
      </Routes>,
    );
    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByText(/You interview Asha/));
    expect(screen.getByText('My interviews page')).toBeInTheDocument();
  });

  it('fills the staff form from the hired candidate', () => {
    show(<AddStaffPage />, { pathname: '/staff/create', state: { prefill: { firstName: 'Anu', email: 'anu@example.test' } } });
    expect(screen.getByDisplayValue('Anu')).toBeInTheDocument();
    expect(screen.getByDisplayValue('anu@example.test')).toBeInTheDocument();
  });
});
