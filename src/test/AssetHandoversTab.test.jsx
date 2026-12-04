import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const api = vi.hoisted(() => ({
  listHandovers: vi.fn(),
  acceptHandover: vi.fn(),
  rejectHandover: vi.fn(),
  cancelHandover: vi.fn(),
}));
vi.mock('../hooks/useAssetSpacesApi', () => ({ useAssetSpacesApi: () => api }));

import HandoversTab from '../Components/assets/HandoversTab';

const pending = (over = {}) => ({
  id: 1, asset: 9, asset_name: 'Dell Monitor', status: 'PENDING', quantity: 1,
  from_holder_name: 'Meera Das', to_holder: 5, to_holder_name: 'Anu Nair',
  initiated_by: 8, initiated_by_name: 'Meera Das', fallback: 'NONE',
  created_at: '2026-12-01T10:00:00Z', expires_at: '2026-12-04T10:00:00Z', ...over,
});

describe('HandoversTab', () => {
  beforeEach(() => {
    Object.values(api).forEach((fn) => fn.mockReset());
  });

  it('lets the recipient accept or reject but not cancel', async () => {
    api.listHandovers.mockResolvedValue({ results: [pending()] });
    render(<HandoversTab company="LP" currentUserId={5} canAct={false} />);
    expect(await screen.findByText('Dell Monitor')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Accept' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel handover/i })).not.toBeInTheDocument();
    expect(api.listHandovers).toHaveBeenCalledWith({ company: 'LP', status: 'PENDING' });
  });

  it('lets the initiator cancel and reloads afterwards', async () => {
    const onChanged = vi.fn();
    api.listHandovers.mockResolvedValueOnce({ results: [pending()] }).mockResolvedValueOnce({ results: [] });
    api.cancelHandover.mockResolvedValue({});
    render(<HandoversTab company="LP" currentUserId={8} canAct={false} onChanged={onChanged} />);
    expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /cancel handover/i }));
    await waitFor(() => expect(api.cancelHandover).toHaveBeenCalledWith(1));
    expect(await screen.findByText(/no pending handovers/i)).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalled();
  });

  it('shows a load error with retry and an action error', async () => {
    api.listHandovers.mockRejectedValueOnce(new Error('Request failed (500)'));
    render(<HandoversTab company="LP" currentUserId={5} canAct />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Request failed (500)');
    api.listHandovers.mockResolvedValueOnce({ results: [pending()] });
    fireEvent.click(screen.getByRole('button', { name: /try again/i }));
    api.acceptHandover.mockRejectedValue(new Error('Only the recipient can accept this handover.'));
    fireEvent.click(await screen.findByRole('button', { name: 'Accept' }));
    expect(await screen.findByText(/only the recipient can accept/i)).toBeInTheDocument();
  });

  it('filters by status', async () => {
    api.listHandovers.mockResolvedValue({ results: [] });
    render(<HandoversTab company="LP" currentUserId={5} canAct />);
    await screen.findByText(/no pending handovers/i);
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'COMPLETED' } });
    await waitFor(() => expect(api.listHandovers).toHaveBeenLastCalledWith({ company: 'LP', status: 'COMPLETED' }));
  });
});
