import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({
  listItems: vi.fn(),
  createItem: vi.fn(),
  updateItem: vi.fn(),
  listCases: vi.fn(),
}));
const authFetch = vi.hoisted(() => vi.fn());
const perms = vi.hoisted(() => ({ manage: false }));

vi.mock('../hooks/useHandoverApi', () => ({ useHandoverApi: () => api }));
vi.mock('../context/ApiContext', () => ({
  useApi: () => ({ authFetch, apiBaseUrl: 'http://api.test/api' }),
}));
vi.mock('../context/PermissionsContext', () => ({
  usePermissions: () => ({
    hasPermission: (p) => (p === 'handover:manage' ? perms.manage : false),
  }),
}));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));

import HandoverPage from '../Pages/Handover/HandoverPage';

// @testing-library/user-event is not a dependency; minimal fireEvent-based shim.
const userEvent = {
  setup: () => ({
    click: async (el) => fireEvent.click(el),
    type: async (el, value) => fireEvent.change(el, { target: { value } }),
    selectOptions: async (el, value) => fireEvent.change(el, { target: { value } }),
  }),
};

const json = (body) => ({ ok: true, status: 200, json: async () => body });

const staff = [
  { id: 7, first_name: 'Anu', last_name: 'Nair', username: 'anu', role_names: ['Counsellor'] },
  { id: 8, first_name: 'Ravi', last_name: 'K', username: 'ravi', role_names: [] },
];

const loginItem = {
  id: 1, holder: 7, item_type: 'LOGIN', title: 'Portal login', status: 'ACTIVE',
  credential_summary: { title: 'Uni portal', username: 'anu@uni.test' },
};
const phoneItem = {
  id: 2, holder: 7, item_type: 'PHONE', title: 'Office SIM', status: 'TRANSFERRED',
  phone_number: '+911234567890', phone_kind: 'SIM',
};

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/handover']}>
      <HandoverPage />
    </MemoryRouter>,
  );

const selectAnu = async (user) => {
  await user.click(await screen.findByRole('button', { name: /Anu Nair/ }));
};

describe('Handover Register tab', () => {
  beforeEach(() => {
    perms.manage = false;
    Object.values(api).forEach((fn) => fn.mockReset());
    authFetch.mockReset();
    authFetch.mockImplementation(async (url) => {
      if (url.includes('/staff/')) return json({ count: 2, next: null, results: staff });
      if (url.includes('/credentials/')) return json({ results: [{ id: 3, title: 'Uni portal', username: 'anu@uni.test' }] });
      if (url.includes('/assets/')) return json({ results: [] });
      return json({});
    });
  });

  it('renders empty state when person has no items', async () => {
    api.listItems.mockResolvedValue({ count: 0, next: null, results: [] });
    const user = userEvent.setup();
    renderPage();
    await selectAnu(user);
    expect(await screen.findByText(/No handover items recorded/i)).toBeInTheDocument();
    expect(api.listItems).toHaveBeenCalledWith({ holder: 7 });
  });

  it('groups items by type', async () => {
    api.listItems.mockResolvedValue({ count: 2, next: null, results: [loginItem, phoneItem] });
    const user = userEvent.setup();
    renderPage();
    await selectAnu(user);
    expect(await screen.findByRole('heading', { name: /Logins/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Phone numbers/ })).toBeInTheDocument();
    expect(screen.getByText('Uni portal', { exact: false })).toBeInTheDocument();
    expect(screen.getByText('Transferred')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('hides Add item without manage', async () => {
    api.listItems.mockResolvedValue({ count: 1, next: null, results: [loginItem] });
    const user = userEvent.setup();
    renderPage();
    await selectAnu(user);
    await screen.findByText('Portal login');
    expect(screen.queryByRole('button', { name: /Add item/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit Portal login/i })).not.toBeInTheDocument();
  });

  it('shows Add item with manage and submits a PHONE item', async () => {
    perms.manage = true;
    api.listItems.mockResolvedValue({ count: 0, next: null, results: [] });
    api.createItem.mockResolvedValue({ id: 9 });
    const user = userEvent.setup();
    renderPage();
    await selectAnu(user);
    await user.click(await screen.findByRole('button', { name: /Add item/i }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/Item type/i), 'PHONE');
    await user.type(within(dialog).getByLabelText(/Title/i), 'Office SIM');
    await user.type(within(dialog).getByLabelText(/Phone number/i), '+911234567890');
    await user.selectOptions(within(dialog).getByLabelText(/Phone kind/i), 'SIM');
    await user.click(within(dialog).getByRole('button', { name: /Save item/i }));
    await waitFor(() => expect(api.createItem).toHaveBeenCalledTimes(1));
    expect(api.createItem).toHaveBeenCalledWith(
      expect.objectContaining({
        holder: 7,
        item_type: 'PHONE',
        title: 'Office SIM',
        phone_number: '+911234567890',
        phone_kind: 'SIM',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows server validation error inline', async () => {
    perms.manage = true;
    api.listItems.mockResolvedValue({ count: 0, next: null, results: [] });
    const err = Object.assign(new Error('bad'), {
      status: 400,
      data: { phone_number: ['This field is required.'] },
    });
    api.createItem.mockRejectedValue(err);
    const user = userEvent.setup();
    renderPage();
    await selectAnu(user);
    await user.click(await screen.findByRole('button', { name: /Add item/i }));
    const dialog = await screen.findByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText(/Item type/i), 'PHONE');
    await user.type(within(dialog).getByLabelText(/Title/i), 'Office SIM');
    await user.click(within(dialog).getByRole('button', { name: /Save item/i }));
    const msg = await within(dialog).findByText('This field is required.');
    expect(msg).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Phone number/i)).toHaveAccessibleDescription(
      'This field is required.',
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shows loading and error states', async () => {
    let reject;
    api.listItems.mockReturnValueOnce(new Promise((_, r) => { reject = r; }));
    const user = userEvent.setup();
    renderPage();
    await selectAnu(user);
    expect(await screen.findByRole('status')).toHaveTextContent(/Loading items/i);
    reject(Object.assign(new Error('boom'), { status: 500, data: null }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not load items/i);
    api.listItems.mockResolvedValueOnce({ count: 0, next: null, results: [] });
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(await screen.findByText(/No handover items recorded/i)).toBeInTheDocument();
  });

  it('shows Load more only when next is set and appends the next page', async () => {
    api.listItems.mockResolvedValueOnce({ count: 2, next: 'http://x?page=2', results: [loginItem] });
    const user = userEvent.setup();
    renderPage();
    await selectAnu(user);
    await screen.findByText('Portal login');
    api.listItems.mockResolvedValueOnce({ count: 2, next: null, results: [phoneItem] });
    await user.click(screen.getByRole('button', { name: /Load more/i }));
    expect(await screen.findByText('Office SIM')).toBeInTheDocument();
    expect(api.listItems).toHaveBeenLastCalledWith({ holder: 7, page: 2 });
    expect(screen.queryByRole('button', { name: /Load more/i })).not.toBeInTheDocument();
    expect(screen.getByText('Portal login')).toBeInTheDocument();
  });

  it('keeps the Cases tab reachable via the tab switch', async () => {
    api.listItems.mockResolvedValue({ count: 0, next: null, results: [] });
    const user = userEvent.setup();
    renderPage();
    api.listCases.mockResolvedValue({ count: 0, next: null, results: [] });
    await user.click(screen.getByRole('tab', { name: /Cases/i }));
    expect(await screen.findByRole('heading', { name: /Handover cases/i })).toBeInTheDocument();
    expect(api.listCases).toHaveBeenCalledWith({});
  });
  describe('stale responses and error surfacing', () => {
    const deferred = () => {
      let resolve, reject;
      const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
      return { promise, resolve, reject };
    };
    const raviItem = { id: 20, holder: 8, item_type: 'DEVICE', title: 'Ravi laptop', status: 'ACTIVE' };

    it('ignores a slow response for a previously selected person', async () => {
      const a = deferred();
      api.listItems.mockImplementation(({ holder }) =>
        holder === 7 ? a.promise : Promise.resolve({ count: 1, next: null, results: [raviItem] }),
      );
      const user = userEvent.setup();
      renderPage();
      await selectAnu(user);
      await user.click(await screen.findByRole('button', { name: /Ravi K/ }));
      expect(await screen.findByText('Ravi laptop')).toBeInTheDocument();
      a.resolve({ count: 3, next: null, results: [loginItem, phoneItem] });
      await Promise.resolve();
      await new Promise((r) => setTimeout(r, 20));
      expect(screen.queryByText('Portal login')).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Ravi K' })).toBeInTheDocument();
      expect(screen.getByText('1 item')).toBeInTheDocument();
    });

    it('does not append a slow Load more page to a different person', async () => {
      const more = deferred();
      api.listItems.mockImplementation(({ holder, page }) => {
        if (holder === 7 && page === 2) return more.promise;
        if (holder === 7) return Promise.resolve({ count: 2, next: 'x', results: [loginItem] });
        return Promise.resolve({ count: 1, next: null, results: [raviItem] });
      });
      const user = userEvent.setup();
      renderPage();
      await selectAnu(user);
      await user.click(await screen.findByRole('button', { name: /Load more/i }));
      await user.click(screen.getByRole('button', { name: /Ravi K/ }));
      expect(await screen.findByText('Ravi laptop')).toBeInTheDocument();
      more.resolve({ count: 2, next: null, results: [phoneItem] });
      await new Promise((r) => setTimeout(r, 20));
      expect(screen.queryByText('Office SIM')).not.toBeInTheDocument();
      expect(screen.getByText('Ravi laptop')).toBeInTheDocument();
    });

    it('does not let an earlier people search overwrite the latest one', async () => {
      const first = deferred();
      const second = deferred();
      authFetch.mockImplementation(async (url) => {
        if (url.includes('search=a&') || url.endsWith('search=a')) return first.promise;
        if (url.includes('search=ab')) return second.promise;
        if (url.includes('/staff/')) return json({ count: 2, next: null, results: staff });
        return json({});
      });
      const user = userEvent.setup();
      renderPage();
      await screen.findByRole('button', { name: /Anu Nair/ });
      const box = screen.getByLabelText(/Search people/i);
      await user.type(box, 'a');
      await waitFor(() => expect(authFetch.mock.calls.some(([u]) => u.includes('search=a'))).toBe(true));
      await user.type(box, 'ab');
      await waitFor(() => expect(authFetch.mock.calls.some(([u]) => u.includes('search=ab'))).toBe(true));
      second.resolve(json({ count: 1, next: null, results: [{ id: 9, first_name: 'Latest', last_name: 'Person' }] }));
      expect(await screen.findByRole('button', { name: /Latest Person/ })).toBeInTheDocument();
      first.resolve(json({ count: 1, next: null, results: [{ id: 10, first_name: 'Stale', last_name: 'Person' }] }));
      await new Promise((r) => setTimeout(r, 20));
      expect(screen.queryByRole('button', { name: /Stale Person/ })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Latest Person/ })).toBeInTheDocument();
    });

    it('shows server errors for fields the form does not render in the alert', async () => {
      perms.manage = true;
      api.listItems.mockResolvedValue({ count: 0, next: null, results: [] });
      api.createItem.mockRejectedValue(
        Object.assign(new Error('bad'), { status: 400, data: { holder: ['Not found.'] } }),
      );
      const user = userEvent.setup();
      renderPage();
      await selectAnu(user);
      await user.click(await screen.findByRole('button', { name: /Add item/i }));
      const dialog = await screen.findByRole('dialog');
      await user.type(within(dialog).getByLabelText(/Title/i), 'Anything');
      await user.click(within(dialog).getByRole('button', { name: /Save item/i }));
      const alert = await within(dialog).findByRole('alert');
      expect(alert).toHaveTextContent('holder: Not found.');
    });

    it('keeps loaded groups and shows an inline error when Load more fails', async () => {
      api.listItems.mockResolvedValueOnce({ count: 2, next: 'x', results: [loginItem] });
      const user = userEvent.setup();
      renderPage();
      await selectAnu(user);
      await screen.findByText('Portal login');
      api.listItems.mockRejectedValueOnce(new Error('boom'));
      await user.click(screen.getByRole('button', { name: /Load more/i }));
      expect(await screen.findByRole('alert')).toHaveTextContent(/Could not load more items/i);
      expect(screen.getByText('Portal login')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Load more/i })).toBeInTheDocument();
    });

    it('hints when the people list is capped at 50', async () => {
      const many = Array.from({ length: 50 }, (_, i) => ({ id: 100 + i, first_name: `P${i}`, last_name: 'X' }));
      authFetch.mockImplementation(async () => json({ count: 80, next: 'x', results: many }));
      renderPage();
      expect(await screen.findByText(/Showing first 50, search to narrow/i)).toBeInTheDocument();
    });

    it('does not close the modal on Escape or backdrop while saving', async () => {
      perms.manage = true;
      api.listItems.mockResolvedValue({ count: 0, next: null, results: [] });
      const save = deferred();
      api.createItem.mockReturnValue(save.promise);
      const user = userEvent.setup();
      renderPage();
      await selectAnu(user);
      await user.click(await screen.findByRole('button', { name: /Add item/i }));
      const dialog = await screen.findByRole('dialog');
      await user.type(within(dialog).getByLabelText(/Title/i), 'Anything');
      await user.click(within(dialog).getByRole('button', { name: /Save item/i }));
      await waitFor(() => expect(api.createItem).toHaveBeenCalled());
      fireEvent.keyDown(document, { key: 'Escape' });
      fireEvent.mouseDown(dialog.parentElement);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      save.resolve({ id: 1 });
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });
});
