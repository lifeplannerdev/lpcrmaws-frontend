import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

const ctx = vi.hoisted(() => ({ fetch: null }));
vi.mock('../context/ApiContext', () => ({ useApi: () => ctx.api }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 7 } }) }));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));

import ContentTasksPage from '../Pages/Processing/ContentTasksPage';

const task = (over = {}) => ({
  id: 1, template: 3, title: 'Poster content (1)', description: 'Write it', content_type: 'POSTER',
  date: '2027-01-04', assignee: 7, assignee_name: 'Anju', status: 'PENDING', topic: '', research_notes: '',
  content: '', links: '', review_remarks: '', reviewed_by_name: '', is_overdue: false, ...over,
});
const week = (over = {}) => ({
  week_start: '2027-01-04', today: '2027-01-04', tasks: [task()], earlier: [],
  can: { manage: false }, people: [], ...over,
});

let answer;
let sent;
beforeEach(() => {
  sent = [];
  answer = week();
  const authFetch = vi.fn(async (url, options) => {
    sent.push({ url, method: options.method, body: options.body && JSON.parse(options.body) });
    const data = options.method === 'GET' ? answer : task({ status: 'SUBMITTED' });
    return { ok: true, status: 200, text: async () => JSON.stringify(data) };
  });
  ctx.api = { authFetch, apiBaseUrl: '/api' };
});

const openTask = async () => {
  render(<ContentTasksPage />);
  fireEvent.click(await screen.findByRole('button', { name: /Poster content \(1\), Anju/ }));
  return screen.getByRole('dialog');
};

describe('Processing weekly tasks', () => {
  it('lets the writer send their content, once there is some', async () => {
    const dialog = await openTask();
    const send = within(dialog).getByRole('button', { name: 'Send for review' });
    expect(send).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Content'), { target: { value: 'Poster copy' } });
    fireEvent.click(send);
    await waitFor(() => expect(sent.find((s) => s.method === 'POST')).toMatchObject({
      url: '/api/processing-tasks/tasks/1/submit/', body: { content: 'Poster copy' },
    }));
  });

  it('gives a writer no planning or review controls', async () => {
    const dialog = await openTask();
    expect(within(dialog).queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(within(dialog).queryByText('Change the plan for this day')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add task' })).toBeNull();
  });

  it('lets a lead approve someone else and flags a writer without access', async () => {
    answer = week({
      tasks: [task({ assignee: 8, status: 'SUBMITTED', content: 'Copy' })],
      can: { manage: true }, people: [{ id: 7, name: 'Lead' }],
    });
    render(<ContentTasksPage />);
    expect(await screen.findByText('Has no access to this page yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Waiting for review/ }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(sent.some((s) => s.url.endsWith('tasks/1/approve/'))).toBe(true));
  });

  it('only links web addresses', async () => {
    answer = week({ tasks: [task({ status: 'APPROVED', links: 'https://example.com\njavascript:alert(1)' })] });
    const dialog = await openTask();
    expect(within(dialog).getAllByRole('link')).toHaveLength(1);
  });
});
