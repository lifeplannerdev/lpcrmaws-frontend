import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const perms = vi.hoisted(() => ({ set: new Set() }));
const api = vi.hoisted(() => ({
  listFloors: vi.fn(),
  listHandovers: vi.fn(),
  listLog: vi.fn(),
  adjustQuantity: vi.fn(),
}));

vi.mock('../hooks/useAssetSpacesApi', () => ({ useAssetSpacesApi: () => api }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ accessToken: 't', refreshAccessToken: vi.fn(), user: { id: 5, company: 'LP' } }),
}));
vi.mock('../context/PermissionsContext', () => ({
  usePermissions: () => ({ hasPermission: (p) => perms.set.has(p) }),
}));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));
vi.mock('../Components/common/CompanySwitcher', () => ({ default: () => <div>Switcher</div> }));

import AssetManagementPage from '../Pages/AssetManagementPage';
import AdjustQuantityDialog from '../Components/assets/AdjustQuantityDialog';

const categories = [
  { id: 1, name: 'Chair', tracking: 'BULK' },
  { id: 2, name: 'Laptops', tracking: 'UNIT' },
];
const assets = [
  { id: 1, name: 'Chairs', quantity: 6, assigned_location: 12, status: 'IN_USE', category: 1, category_details: { name: 'Chair', tracking: 'BULK' } },
  { id: 2, name: 'Monitor', quantity: 1, assigned_location: 12, status: 'IN_USE', category: 2, category_details: { name: 'Laptops', tracking: 'UNIT' } },
];

const rooms = [{ id: 12, name: 'Cabin 1', branch: 1, floor: 3, floor_details: { id: 3, name: 'First floor', level: 1 } }];

let postResponse;

beforeEach(() => {
  perms.set = new Set(['assets:create', 'assets:edit_tenant']);
  Object.values(api).forEach((fn) => fn.mockReset());
  api.listFloors.mockResolvedValue({ results: [] });
  api.listHandovers.mockResolvedValue({ results: [] });
  api.listLog.mockResolvedValue({ results: [] });
  postResponse = { ok: true, status: 201, json: async () => ({ id: 99 }) };
  globalThis.fetch = vi.fn(async (url, options = {}) => {
    const u = String(url);
    if (options.method === 'POST' && u.endsWith('/assets/')) return postResponse;
    let body = [];
    if (u.includes('/asset-categories/')) body = { results: categories };
    else if (u.includes('/locations/summary/')) body = [];
    else if (u.includes('/locations/')) body = { results: rooms };
    else if (u.includes('/hr-branches/')) body = { results: [{ id: 1, name: 'Main' }] };
    else if (u.includes('/assets/')) body = { results: assets };
    return { ok: true, status: 200, json: async () => body };
  });
});

const openCreateForm = async (container) => {
  await screen.findByText('Chairs');
  fireEvent.click(screen.getAllByRole('button', { name: /Add Asset/ })[0]);
  await waitFor(() => expect(container.querySelector('select[name="category"]')).toBeInTheDocument());
  await waitFor(() => expect(container.querySelector('select[name="category"] option[value="1"]')).toBeInTheDocument());
};

const postCall = () => globalThis.fetch.mock.calls.find(([u, o]) => o?.method === 'POST' && String(u).endsWith('/assets/'));

describe('asset form quantity', () => {
  it('shows a Quantity input for bulk categories only and sends it on create', async () => {
    const { container } = render(<AssetManagementPage />);
    await openCreateForm(container);
    const category = container.querySelector('select[name="category"]');
    expect(screen.queryByLabelText(/^Quantity/)).not.toBeInTheDocument();

    fireEvent.change(category, { target: { value: '2' } });
    expect(screen.queryByLabelText(/^Quantity/)).not.toBeInTheDocument();

    fireEvent.change(category, { target: { value: '1' } });
    const qty = screen.getByLabelText(/^Quantity/);
    expect(qty).toHaveAttribute('min', '1');
    fireEvent.change(container.querySelector('input[name="name"]'), { target: { value: 'Stools' } });
    fireEvent.change(qty, { target: { value: '0' } });
    fireEvent.click(screen.getAllByRole('button', { name: /^Add Asset$/ }).at(-1));
    expect(await screen.findByText(/whole number, 1 or more/i)).toBeInTheDocument();
    expect(postCall()).toBeUndefined();

    fireEvent.change(qty, { target: { value: '4' } });
    fireEvent.click(screen.getAllByRole('button', { name: /^Add Asset$/ }).at(-1));
    await waitFor(() => expect(postCall()).toBeDefined());
    expect(postCall()[1].body.get('quantity')).toBe('4');
  });

  it('does not send quantity for unit categories', async () => {
    const { container } = render(<AssetManagementPage />);
    await openCreateForm(container);
    fireEvent.change(container.querySelector('select[name="category"]'), { target: { value: '2' } });
    fireEvent.change(container.querySelector('input[name="name"]'), { target: { value: 'Lap' } });
    fireEvent.click(screen.getAllByRole('button', { name: /^Add Asset$/ }).at(-1));
    await waitFor(() => expect(postCall()).toBeDefined());
    expect(postCall()[1].body.has('quantity')).toBe(false);
  });

  it('shows the API error detail, or the first field error, when saving fails', async () => {
    const { container } = render(<AssetManagementPage />);
    await openCreateForm(container);
    fireEvent.change(container.querySelector('select[name="category"]'), { target: { value: '2' } });
    fireEvent.change(container.querySelector('input[name="name"]'), { target: { value: 'Lap' } });
    postResponse = { ok: false, status: 400, json: async () => ({ detail: 'Serial number already exists.' }) };
    fireEvent.click(screen.getAllByRole('button', { name: /^Add Asset$/ }).at(-1));
    expect(await screen.findByText('Serial number already exists.')).toBeInTheDocument();

    postResponse = { ok: false, status: 400, json: async () => ({ serial_number: ['Duplicate serial.'] }) };
    fireEvent.click(screen.getAllByRole('button', { name: /^Add Asset$/ }).at(-1));
    expect(await screen.findByText('serial_number: Duplicate serial.')).toBeInTheDocument();
  });

  it('offers Adjust quantity on bulk assets only, to users who can move assets', async () => {
    render(<AssetManagementPage />);
    await screen.findByText('Chairs');
    fireEvent.click(screen.getByRole('button', { name: /Space Management/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Cabin 1/ }));
    const adjust = await screen.findByRole('button', { name: 'Adjust quantity of Chairs' });
    expect(screen.queryByRole('button', { name: 'Adjust quantity of Monitor' })).not.toBeInTheDocument();
    fireEvent.click(adjust);
    expect(await screen.findByLabelText(/new quantity/i)).toHaveValue(6);
  });

  it('hides Adjust quantity without move permission', async () => {
    perms.set = new Set(['assets:create']);
    render(<AssetManagementPage />);
    await screen.findByText('Chairs');
    fireEvent.click(screen.getByRole('button', { name: /Space Management/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Cabin 1/ }));
    await screen.findByText('Chairs');
    expect(screen.queryByRole('button', { name: /Adjust quantity/ })).not.toBeInTheDocument();
  });
});

describe('AdjustQuantityDialog', () => {
  const asset = assets[0];

  it('requires a reason and a changed quantity, then calls adjustQuantity', async () => {
    const onDone = vi.fn();
    render(<AdjustQuantityDialog asset={asset} onDone={onDone} onClose={vi.fn()} />);
    expect(screen.getByLabelText(/new quantity/i)).toHaveValue(6);
    fireEvent.change(screen.getByLabelText(/new quantity/i), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: /save quantity/i }));
    expect(await screen.findByText(/reason is required/i)).toBeInTheDocument();
    expect(api.adjustQuantity).not.toHaveBeenCalled();

    api.adjustQuantity.mockResolvedValue({ id: 1, quantity: 9 });
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: ' recount ' } });
    fireEvent.click(screen.getByRole('button', { name: /save quantity/i }));
    await waitFor(() => expect(api.adjustQuantity).toHaveBeenCalledWith(1, { quantity: 9, reason: 'recount' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('rejects an unchanged or negative quantity', async () => {
    render(<AdjustQuantityDialog asset={asset} onDone={vi.fn()} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: /save quantity/i }));
    expect(await screen.findByText(/already the current quantity/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/new quantity/i), { target: { value: '-2' } });
    fireEvent.click(screen.getByRole('button', { name: /save quantity/i }));
    expect(await screen.findByText(/whole number, 0 or more/i)).toBeInTheDocument();
    expect(api.adjustQuantity).not.toHaveBeenCalled();
  });

  it('shows the backend error and stays open', async () => {
    api.adjustQuantity.mockRejectedValue(new Error('Only bulk-tracked assets have an adjustable quantity.'));
    render(<AdjustQuantityDialog asset={asset} onDone={vi.fn()} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/new quantity/i), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: /save quantity/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('adjustable quantity');
  });
});
