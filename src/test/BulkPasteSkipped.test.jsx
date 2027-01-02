import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import BulkPasteModal from '../Components/leads/BulkPasteModal';

vi.mock('react-data-grid', () => ({
  renderTextEditor: () => null,
  DataGrid: ({ rows }) => <ul>{rows.map((r) => <li key={r.id}>{r.name}</li>)}</ul>,
}));

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

async function submit(reply) {
  const onSuccess = vi.fn();
  const onClose = vi.fn();
  const authFetch = vi.fn(async (url) => (url.includes('available-users') ? json([{ id: 9, username: 'anu' }]) : reply));
  render(<BulkPasteModal isOpen onClose={onClose} onSuccess={onSuccess} authFetch={authFetch} />);
  await screen.findByRole('option', { name: /anu/ });
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '9' } });
  fireEvent.paste(screen.getByText(/Save & Assign/).closest('div.fixed').querySelector('[tabindex="0"]'), {
    clipboardData: { getData: () => 'Asha\t9876543210\nBina\t12345678' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save & Assign' }));
  return { onSuccess, onClose };
}

const SKIP = { row: 2, phone: '12345678', reason: 'The phone number must have at least 10 digits.' };

describe('BulkPasteModal skipped rows', () => {
  it('stays open, lists skipped rows with reasons and keeps only those rows', async () => {
    const { onSuccess, onClose } = await submit(json({
      message: 'Successfully processed 1 leads. 1 rows were skipped.', skipped: [SKIP],
    }));
    expect(await screen.findByText(/Successfully processed 1 leads/)).toBeInTheDocument();
    expect(screen.getByText(`Row 1 (12345678): ${SKIP.reason}`)).toBeInTheDocument();
    expect(screen.getByText('Bina')).toBeInTheDocument();
    expect(screen.queryByText('Asha')).not.toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
    // closing now refreshes the leads that were saved
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('lists every reason when nothing was saved', async () => {
    const { onSuccess } = await submit(json({ error: 'No leads were saved.', skipped: [SKIP] }, 400));
    expect(await screen.findByText('No leads were saved.')).toBeInTheDocument();
    expect(screen.getByText(`Row 2 (12345678): ${SKIP.reason}`)).toBeInTheDocument();
    expect(screen.getByText('Asha')).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('closes as before when no row was skipped', async () => {
    const { onSuccess, onClose } = await submit(json({ message: 'ok', skipped: [] }));
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onSuccess).toHaveBeenCalled();
  });

  it('shows why the server refused the person', async () => {
    await submit(json({ detail: 'You do not have permission to perform this action.' }, 403));
    expect(await screen.findByText('You do not have permission to perform this action.')).toBeInTheDocument();
  });
});
