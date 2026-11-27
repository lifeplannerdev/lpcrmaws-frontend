import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import EditStudentModal from '../Pages/FLAG/EditStudentModal';

const mockRefreshAccessToken = vi.fn().mockResolvedValue('test-token');

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    accessToken: 'test-token',
    refreshAccessToken: mockRefreshAccessToken,
  }),
}));

describe('EditStudentModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('allows marking a student as exited even when no academic batch is assigned', async () => {
    const mockOnSuccess = vi.fn();
    const mockOnClose = vi.fn();
    const student = {
      id: 42,
      name: 'Indraj A',
      phone: '',
      email: '',
      campus: 1,
      academic_package: 2,
      batch: null,
      grade_batch_id: null,
      status: 'active',
      joined_date: '2026-06-08',
    };

    const fetchMock = vi.fn(async (url, options = {}) => {
      if (url.includes('/students/batches/')) {
        return { ok: true, json: async () => [{ id: 10, name: 'Batch A', grade_batches: [] }] };
      }
      if (url.includes('/students/campuses/')) {
        return { ok: true, json: async () => [{ id: 1, name: 'FLAG Kochi' }] };
      }
      if (url.includes('/students/packages/')) {
        return { ok: true, json: async () => [{ id: 2, name: 'A1 to B2 Package' }] };
      }
      if (url.includes('/students/students/42/') && options.method === 'PATCH') {
        const body = JSON.parse(options.body);
        return { ok: true, json: async () => ({ ...student, ...body }) };
      }
      return { ok: false, json: async () => ({}) };
    });

    global.fetch = fetchMock;

    render(
      <EditStudentModal
        student={student}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save changes/i })).toBeTruthy();
    });

    const batchSelect = screen.getByDisplayValue('No Batch Assigned');
    expect(batchSelect.hasAttribute('required')).toBe(false);

    const statusSelect = screen.getByDisplayValue('Active');
    fireEvent.change(statusSelect, { target: { name: 'status', value: 'exited' } });

    const endDateInput = screen.getByLabelText(/actual end date/i);
    expect(endDateInput).toBeRequired();

    // Submitting without actual end date should show validation error and not PATCH
    fireEvent.submit(endDateInput.closest('form'));
    expect(
      screen.getByText(/please enter the actual end date when marking a student as exited/i)
    ).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.find(
        ([url, opts]) => url.includes('/students/students/42/') && opts?.method === 'PATCH'
      )
    ).toBeUndefined();

    fireEvent.change(endDateInput, { target: { name: 'end_date', value: '2026-11-20' } });

    const saveButton = screen.getByRole('button', { name: /save changes/i });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledTimes(1);
    });

    const patchCall = fetchMock.mock.calls.find(
      ([url, opts]) => url.includes('/students/students/42/') && opts?.method === 'PATCH'
    );
    expect(patchCall).toBeTruthy();
    const sentPayload = JSON.parse(patchCall[1].body);
    expect(sentPayload.batch).toBeNull();
    expect(sentPayload.status).toBe('exited');
    expect(sentPayload.end_date).toBe('2026-11-20');
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('supports setting and clearing optional per-student end_date for active students', async () => {
    const mockOnSuccess = vi.fn();
    const mockOnClose = vi.fn();
    const student = {
      id: 43,
      name: 'Akshaya R S',
      phone: '9061432689',
      email: 'ammuakshaya65@gmail.com',
      campus: 1,
      academic_package: 2,
      batch: 10,
      grade_batch_id: null,
      status: 'active',
      joined_date: '2026-09-16',
      end_date: '2026-11-30',
    };

    const fetchMock = vi.fn(async (url, options = {}) => {
      if (url.includes('/students/batches/')) {
        return {
          ok: true,
          json: async () => [{ id: 10, name: 'KOT P', end_date: '2026-12-15', grade_batches: [] }],
        };
      }
      if (url.includes('/students/campuses/')) {
        return { ok: true, json: async () => [{ id: 1, name: 'FLAG Kottayam' }] };
      }
      if (url.includes('/students/packages/')) {
        return { ok: true, json: async () => [{ id: 2, name: 'B2 Preparation Package' }] };
      }
      if (url.includes('/students/students/43/') && options.method === 'PATCH') {
        const body = JSON.parse(options.body);
        return { ok: true, json: async () => ({ ...student, ...body }) };
      }
      return { ok: false, json: async () => ({}) };
    });

    global.fetch = fetchMock;

    render(
      <EditStudentModal
        student={student}
        isOpen={true}
        onClose={mockOnClose}
        onSuccess={mockOnSuccess}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /save changes/i })).toBeTruthy();
    });

    const endDateInput = screen.getByLabelText(/student end date/i);
    expect(endDateInput).not.toBeRequired();
    expect(endDateInput.value).toBe('2026-11-30');

    fireEvent.change(endDateInput, { target: { name: 'end_date', value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalledTimes(1);
    });

    const patchCall = fetchMock.mock.calls.find(
      ([url, opts]) => url.includes('/students/students/43/') && opts?.method === 'PATCH'
    );
    expect(patchCall).toBeTruthy();
    const sentPayload = JSON.parse(patchCall[1].body);
    expect(sentPayload.status).toBe('active');
    expect(sentPayload.end_date).toBeNull();
  });
});
