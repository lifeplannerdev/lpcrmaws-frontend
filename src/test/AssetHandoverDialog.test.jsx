import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const api = vi.hoisted(() => ({
  startHandover: vi.fn(),
  moveAsset: vi.fn(),
}));
vi.mock('../hooks/useAssetSpacesApi', () => ({ useAssetSpacesApi: () => api }));

import HandoverDialog from '../Components/assets/HandoverDialog';
import MoveDialog from '../Components/assets/MoveDialog';

const employees = [
  { id: 5, first_name: 'Anu', last_name: 'Nair', username: 'anu' },
  { id: 6, first_name: 'Ravi', last_name: 'Kumar', username: 'ravi' },
];

const unitAsset = {
  id: 9,
  name: 'Dell Monitor',
  quantity: 1,
  serial_number: 'SN1',
  category_details: { name: 'Monitors', tracking: 'UNIT' },
  assigned_location: 12,
  assigned_location_details: {
    id: 12,
    name: 'Cabin 1',
    assigned_to_details: { id: 8, first_name: 'Meera', last_name: 'Das', username: 'meera' },
  },
};

const noManagerAsset = {
  ...unitAsset,
  assigned_location_details: { id: 12, name: 'Cabin 1', assigned_to_details: null },
};

const bulkAsset = {
  ...unitAsset,
  id: 10,
  name: 'Chairs',
  quantity: 6,
  serial_number: '',
  category_details: { name: 'Furniture', tracking: 'BULK' },
};

const renderDialog = (asset, extra = {}) =>
  render(
    <HandoverDialog asset={asset} employees={employees} locations={[]} onDone={vi.fn()} onClose={vi.fn()} {...extra} />,
  );

describe('HandoverDialog', () => {
  beforeEach(() => {
    api.startHandover.mockReset();
    api.moveAsset.mockReset();
  });

  it('test_dialog_requires_reason_when_no_recipient', async () => {
    renderDialog(unitAsset);
    fireEvent.click(screen.getByRole('button', { name: /hand over/i }));
    expect(await screen.findByText(/choose why there is no recipient/i)).toBeInTheDocument();
    expect(api.startHandover).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'EMPLOYEE_LEFT' } });
    api.startHandover.mockResolvedValue({ id: 1, status: 'COMPLETED', fallback: 'SPACE_MANAGER' });
    fireEvent.click(screen.getByRole('button', { name: /hand over/i }));
    await waitFor(() => expect(api.startHandover).toHaveBeenCalledTimes(1));
    expect(api.startHandover.mock.calls[0][0]).toMatchObject({
      asset: 9,
      quantity: 1,
      no_recipient_reason: 'EMPLOYEE_LEFT',
    });
    expect(api.startHandover.mock.calls[0][0].to_holder).toBeUndefined();
    expect(await screen.findByText(/moved to meera das/i)).toBeInTheDocument();
  });

  it('test_dialog_sends_recipient_and_reports_waiting', async () => {
    renderDialog(unitAsset);
    fireEvent.change(screen.getByLabelText(/recipient/i), { target: { value: '5' } });
    expect(screen.queryByLabelText(/^reason/i)).not.toBeInTheDocument();
    api.startHandover.mockResolvedValue({ id: 2, status: 'PENDING', fallback: 'NONE', to_holder: 5 });
    fireEvent.click(screen.getByRole('button', { name: /hand over/i }));
    await waitFor(() => expect(api.startHandover).toHaveBeenCalled());
    expect(api.startHandover.mock.calls[0][0]).toMatchObject({ asset: 9, quantity: 1, to_holder: 5 });
    expect(await screen.findByText(/waiting for anu nair to accept/i)).toBeInTheDocument();
  });

  it('test_dialog_shows_fallback_line_with_manager_name', () => {
    renderDialog(unitAsset);
    expect(screen.getByText('Will go to Meera Das or the unassigned pool')).toBeInTheDocument();
  });

  it('shows the pool-only line when the room has no manager', () => {
    renderDialog(noManagerAsset);
    expect(screen.getByText('Will go to the unassigned pool')).toBeInTheDocument();
  });

  it('test_dialog_hides_person_picker_for_bulk', async () => {
    renderDialog(bulkAsset);
    expect(screen.queryByLabelText(/recipient/i)).not.toBeInTheDocument();
    expect(screen.getByText(/whole line \(6\)/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'SPARE' } });
    api.startHandover.mockResolvedValue({ id: 3, status: 'COMPLETED', fallback: 'POOL' });
    fireEvent.click(screen.getByRole('button', { name: /hand over/i }));
    await waitFor(() => expect(api.startHandover).toHaveBeenCalled());
    expect(api.startHandover.mock.calls[0][0]).toMatchObject({ asset: 10, quantity: 6, no_recipient_reason: 'SPARE' });
    expect(await screen.findByText(/moved to the unassigned pool/i)).toBeInTheDocument();
  });

  it('shows the backend error and keeps the dialog open', async () => {
    renderDialog(unitAsset);
    fireEvent.change(screen.getByLabelText(/^reason/i), { target: { value: 'OTHER' } });
    api.startHandover.mockRejectedValue(new Error('This asset already has a pending handover.'));
    fireEvent.click(screen.getByRole('button', { name: /hand over/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already has a pending handover');
  });
});

describe('MoveDialog', () => {
  const locations = [
    { id: 12, name: 'Cabin 1', branch: 1, branch_details: { name: 'Main' }, floor: 2, floor_details: { id: 2, name: 'First', level: 1 } },
    { id: 13, name: 'Store', branch: 1, branch_details: { name: 'Main' }, floor: null },
  ];

  beforeEach(() => {
    api.moveAsset.mockReset();
  });

  it('test_move_dialog_blocks_quantity_above_available', async () => {
    const onDone = vi.fn();
    render(<MoveDialog asset={bulkAsset} locations={locations} onDone={onDone} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/target room/i), { target: { value: '13' } });
    const qty = screen.getByLabelText(/quantity/i);
    fireEvent.change(qty, { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: /^move$/i }));
    expect(await screen.findByText(/between 1 and 6/i)).toBeInTheDocument();
    expect(api.moveAsset).not.toHaveBeenCalled();

    fireEvent.change(qty, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: /^move$/i }));
    expect(await screen.findByText(/between 1 and 6/i)).toBeInTheDocument();
    expect(api.moveAsset).not.toHaveBeenCalled();

    fireEvent.change(qty, { target: { value: '4' } });
    api.moveAsset.mockResolvedValue({ id: 10 });
    fireEvent.click(screen.getByRole('button', { name: /^move$/i }));
    await waitFor(() => expect(api.moveAsset).toHaveBeenCalledWith(10, { to_location: 13, quantity: 4, reason: '' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it('hides quantity for unit assets, groups rooms by floor and shows backend errors', async () => {
    render(<MoveDialog asset={{ ...unitAsset, assigned_location: 99 }} locations={locations} onDone={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByLabelText(/quantity/i)).not.toBeInTheDocument();
    const labels = Array.from(document.querySelectorAll('optgroup')).map((g) => g.label);
    expect(labels).toEqual(['Main · First', 'Main · No floor']);
    fireEvent.change(screen.getByLabelText(/target room/i), { target: { value: '13' } });
    api.moveAsset.mockRejectedValue(new Error('Room not found.'));
    fireEvent.click(screen.getByRole('button', { name: /^move$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Room not found.');
  });
});
