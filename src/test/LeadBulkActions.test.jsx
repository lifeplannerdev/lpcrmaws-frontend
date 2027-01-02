import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import toast from 'react-hot-toast';
import LeadCommandCentre from '../Pages/LeadCommandCentre';

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn() },
}));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => null }));
vi.mock('../context/AuthContext', () => {
  const auth = { accessToken: 't', refreshAccessToken: async () => 't', loading: false, user: { id: 1 } };
  return { useAuth: () => auth };
});
vi.mock('../context/PermissionsContext', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
  Can: ({ children }) => children,
}));

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, blob: async () => new Blob() });
const LEAD = { id: 5, name: 'Meera', phone: '9876543210', status: 'ENQUIRY', priority: 'MEDIUM' };
const REFUSAL = 'Nothing was changed: 7 leads match now, not 3. Check the list and try again.';

let listUrls;
let posts;
let refuse;

beforeEach(() => {
  listUrls = [];
  posts = [];
  refuse = false;
  vi.clearAllMocks();
  vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
    if (options.method === 'POST') {
      posts.push({ url, body: JSON.parse(options.body) });
      return refuse ? json({ error: REFUSAL, matching_count: 7 }, 409) : json({ message: 'ok' });
    }
    if (/\/leads\/\?/.test(url) && url.includes('page_size=50')) {
      listUrls.push(url);
      return json({ count: 3, results: { leads: [LEAD] } });
    }
    if (url.includes('available-users')) return json([{ id: 9, first_name: 'Anu', username: 'anu' }]);
    return json({});
  }));
});
afterEach(() => vi.unstubAllGlobals());

async function filterAndSelectAll() {
  render(<MemoryRouter><LeadCommandCentre /></MemoryRouter>);
  await screen.findByText('Meera');
  fireEvent.change(screen.getByPlaceholderText(/Search by name, phone/), { target: { value: 'mee' } });
  fireEvent.click(screen.getByLabelText('Overdue Only'));
  fireEvent.click(screen.getByLabelText('Has Pending Follow-up'));
  await waitFor(() => expect(listUrls.at(-1)).toMatch(/search=mee/));
  await screen.findByText('Meera');
  // tick one lead, then extend the selection to every matching lead
  fireEvent.click(screen.getAllByRole('checkbox').at(-1));
  fireEvent.click(screen.getByText(/Select all 3 leads matching/));
}

async function transfer() {
  fireEvent.click(screen.getByRole('button', { name: /Transfer Leads/ }));
  fireEvent.click(await screen.findByText('Anu'));
  for (let i = 0; i < 3; i += 1) fireEvent.click(screen.getAllByRole('button', { name: 'Next →' }).at(-1));
  fireEvent.click(screen.getByRole('button', { name: /Confirm Transfer/ }));
}

const closeAll = () => {
  fireEvent.click(screen.getByRole('button', { name: /Close Selected Leads/ }));
  fireEvent.click(screen.getByRole('button', { name: /Confirm & Close/ }));
};

const listParams = () => {
  const params = Object.fromEntries(new URL(listUrls.at(-1), 'http://x').searchParams);
  delete params.page;
  delete params.page_size;
  delete params.include_all;
  return params;
};

describe('Lead Command Centre: all matching leads', () => {
  it('transfers with the confirmed number and exactly the list filters', async () => {
    await filterAndSelectAll();
    const shown = listParams();
    await transfer();
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].url).toMatch(/bulk-assign/);
    expect(posts[0].body.lead_ids).toBe('all_matching');
    expect(posts[0].body.expected_count).toBe(3);
    expect(posts[0].body.filters).toEqual(shown);
    expect(shown).toMatchObject({ search: 'mee', overdue: 'true', has_pending_followup: 'true' });
  });

  it('closes with the confirmed number and exactly the list filters', async () => {
    await filterAndSelectAll();
    const shown = listParams();
    closeAll();
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].url).toMatch(/bulk-close/);
    expect(posts[0].body).toMatchObject({ lead_ids: 'all_matching', expected_count: 3, filters: shown });
  });

  it.each([['transfer', transfer], ['close', closeAll]])(
    'on a refused %s shows the message, drops the selection and reloads the list',
    async (_name, act) => {
      await filterAndSelectAll();
      refuse = true;
      const loads = listUrls.length;
      await act();
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith(REFUSAL, expect.anything()));
      await waitFor(() => expect(listUrls.length).toBeGreaterThan(loads));
      expect(screen.queryByText(/leads selected/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Confirm/ })).not.toBeInTheDocument();
    },
  );
});
