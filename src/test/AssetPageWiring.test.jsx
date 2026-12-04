import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const perms = vi.hoisted(() => ({ set: new Set() }));
const api = vi.hoisted(() => ({
  listFloors: vi.fn(),
  listHandovers: vi.fn(),
  listLog: vi.fn(),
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

const assets = [
  { id: 1, name: 'Chairs', quantity: 6, status: 'IN_USE', assigned_location: 12, category_details: { name: 'Furniture', tracking: 'BULK' } },
  { id: 2, name: 'Monitor', quantity: 1, status: 'NEEDS_VERIFICATION', assigned_location: 12, category_details: { name: 'Monitors' } },
];
const rooms = [{ id: 12, name: 'Cabin 1', branch: 1, floor: 3, floor_details: { id: 3, name: 'First floor', level: 1 } }];

beforeEach(() => {
  perms.set = new Set();
  api.listFloors.mockResolvedValue({ results: [{ id: 3, branch: 1, name: 'First floor', level: 1 }] });
  api.listHandovers.mockResolvedValue({ results: [] });
  api.listLog.mockResolvedValue({ results: [] });
  globalThis.fetch = vi.fn(async (url) => {
    const u = String(url);
    let body = [];
    if (u.includes('/assets/')) body = { results: assets };
    else if (u.includes('/locations/summary/')) body = [];
    else if (u.includes('/locations/')) body = { results: rooms };
    else if (u.includes('/hr-branches/')) body = { results: [{ id: 1, name: 'Main' }] };
    return { ok: true, status: 200, json: async () => body };
  });
});

describe('AssetManagementPage wiring', () => {
  it('shows quantity and status chips and the quick filters in the list', async () => {
    render(<AssetManagementPage />);
    expect(await screen.findByText('Chairs')).toBeInTheDocument();
    expect(screen.getByText('Qty 6')).toBeInTheDocument();
    expect(screen.getByText('Needs verification', { selector: 'span' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unassigned pool' }));
    await waitFor(() =>
      expect(globalThis.fetch.mock.calls.some(([u]) => String(u).includes('/assets/?') && String(u).includes('pool=true'))).toBe(true),
    );
  });

  it('hides Handovers and Activity Log tabs without permission', async () => {
    render(<AssetManagementPage />);
    await screen.findByText('Chairs');
    expect(screen.queryByRole('button', { name: 'Handovers' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Activity Log' })).not.toBeInTheDocument();
  });

  it('shows the Handovers tab when the user has pending handovers of their own', async () => {
    api.listHandovers.mockResolvedValue({ results: [{ id: 1, status: 'PENDING', to_holder: 5 }] });
    render(<AssetManagementPage />);
    expect(await screen.findByRole('button', { name: 'Handovers' })).toBeInTheDocument();
  });

  it('shows both tabs with permissions, plus floor groups, totals and row actions', async () => {
    perms.set = new Set(['assets:handover', 'assets:view_log', 'assets:edit_any', 'assets:create']);
    render(<AssetManagementPage />);
    await screen.findByText('Chairs');
    expect(screen.getByRole('button', { name: 'Handovers' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Activity Log' }));
    await waitFor(() => expect(api.listLog).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /Space Management/ }));
    const ff = await screen.findAllByText('First floor');
    expect(ff.length).toBeGreaterThan(0); // tree heading (+ breadcrumb once the first room auto-selects)
    expect(screen.getAllByRole('button', { name: /Add Floor/ }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Cabin 1/ }));
    expect(await screen.findByRole('button', { name: 'Move Chairs' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hand over Monitor' })).toBeInTheDocument();
    expect(screen.getByText('7', { selector: 'span.text-xl' })).toBeInTheDocument();
  });
});
