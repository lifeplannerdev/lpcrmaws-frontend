import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const api = vi.hoisted(() => ({ listLog: vi.fn() }));
vi.mock('../hooks/useAssetSpacesApi', () => ({ useAssetSpacesApi: () => api }));

import ActivityLogTab from '../Components/assets/ActivityLogTab';

const rows = [
  {
    id: 1, asset_label: 'Dell Monitor', action: 'MOVED', quantity: 1, actor_name: 'Meera Das',
    from_location_name: 'Cabin 1', to_location_name: 'Store', reason: 'Layout change',
    created_at: '2026-12-01T10:00:00Z',
  },
  {
    id: 2, asset_label: 'Chairs', action: 'QTY_CHANGED', quantity: 3, actor_name: 'Anu Nair',
    from_location_name: null, to_location_name: null, reason: 'Recount',
    created_at: '2026-12-02T10:00:00Z',
  },
];

describe('ActivityLogTab', () => {
  beforeEach(() => {
    api.listLog.mockReset();
  });

  it('test_log_tab_renders_rows_and_filters_by_action', async () => {
    api.listLog.mockResolvedValue({ results: rows, next: null });
    render(<ActivityLogTab company="LP" />);
    expect(screen.getByText(/loading activity/i)).toBeInTheDocument();
    expect(await screen.findByText('Dell Monitor')).toBeInTheDocument();
    expect(screen.getByText('Chairs')).toBeInTheDocument();
    expect(screen.getByText('Meera Das')).toBeInTheDocument();
    expect(screen.getByText('Layout change')).toBeInTheDocument();
    expect(screen.getByText('Quantity changed', { selector: 'td *, td' })).toBeInTheDocument();
    expect(api.listLog.mock.calls[0][0]).toMatchObject({ company: 'LP' });

    api.listLog.mockResolvedValue({ results: [rows[0]], next: null });
    fireEvent.change(screen.getByLabelText(/^action/i), { target: { value: 'MOVED' } });
    await waitFor(() => expect(api.listLog).toHaveBeenLastCalledWith(expect.objectContaining({ action: 'MOVED', company: 'LP' })));
    await waitFor(() => expect(screen.queryByText('Chairs')).not.toBeInTheDocument());
  });

  it('passes date range and context ids to the API', async () => {
    api.listLog.mockResolvedValue({ results: [], next: null });
    render(<ActivityLogTab company="FLAG" assetId={9} locationId={12} />);
    await waitFor(() => expect(api.listLog).toHaveBeenCalled());
    expect(api.listLog.mock.calls[0][0]).toMatchObject({ asset: 9, location: 12, company: 'FLAG' });
    fireEvent.change(screen.getByLabelText(/from/i), { target: { value: '2026-12-01' } });
    await waitFor(() => expect(api.listLog).toHaveBeenLastCalledWith(expect.objectContaining({ date_from: '2026-12-01' })));
  });

  it('shows empty and error states with retry', async () => {
    api.listLog.mockResolvedValueOnce({ results: [], next: null });
    render(<ActivityLogTab company="LP" />);
    expect(await screen.findByText(/no activity matches/i)).toBeInTheDocument();

    api.listLog.mockRejectedValueOnce(new Error('Request failed (500)'));
    fireEvent.change(screen.getByLabelText(/^action/i), { target: { value: 'MOVED' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed (500)');
    api.listLog.mockResolvedValueOnce({ results: rows, next: null });
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('Dell Monitor')).toBeInTheDocument();
  });
});
