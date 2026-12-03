import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({
  listItems: vi.fn(),
  createItem: vi.fn(),
  updateItem: vi.fn(),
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
    await user.click(screen.getByRole('tab', { name: /Cases/i }));
    expect(screen.getByTestId('cases-placeholder')).toBeInTheDocument();
  });
});
