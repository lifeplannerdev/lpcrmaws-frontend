import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SettingsPage from '../Pages/FLAG/SettingsPage';
import BatchesPage from '../Pages/FLAG/BatchesPage';

vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ accessToken: 'token', refreshAccessToken: vi.fn(), user: { id: 1, is_superuser: true, role_names: [] } }),
}));
vi.mock('../context/PermissionsContext', () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}));

const rows = {
  grades: { id: 1, name: 'Grade A1', code: 'A1' },
  campuses: { id: 2, name: 'FLAG Kochi', code: 'KOC' },
  packages: { id: 3, name: 'A1 to B2' },
  batches: { id: 4, name: 'CHN 1', status: 'active', student_count: 0 },
};
let refusal;

describe('A refused FLAG delete shows the reason from the server', () => {
  beforeEach(() => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    globalThis.fetch = vi.fn(async (url, options = {}) => {
      if (options.method === 'DELETE') return refusal;
      const kind = Object.keys(rows).find((name) => url.includes(`/students/${name}/`));
      return { ok: true, json: async () => [rows[kind]] };
    });
  });
  afterEach(() => vi.restoreAllMocks());

  const deleteSetting = async (tab, name) => {
    render(<SettingsPage />);
    fireEvent.click(await screen.findByRole('button', { name: tab }));
    const card = (await screen.findByText(name)).closest('.border');
    const buttons = card.querySelectorAll('button');
    fireEvent.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(window.alert).toHaveBeenCalled());
    return window.alert.mock.calls[0][0];
  };

  it.each([
    ['Grades', rows.grades.name], ['Campuses', rows.campuses.name], ['Academic Packages', rows.packages.name],
  ])('%s', async (tab, name) => {
    const detail = 'This cannot be deleted because it is in use.';
    refusal = { ok: false, status: 400, json: async () => ({ detail }) };
    expect(await deleteSetting(tab, name)).toBe(detail);
    expect(screen.getByText(name)).toBeInTheDocument();
  });

  it('falls back to a plain message when the answer has none', async () => {
    refusal = { ok: false, status: 502, json: async () => { throw new Error('not json'); } };
    expect(await deleteSetting('Grades', rows.grades.name)).toBe('Failed to delete.');
  });

  it('keeps a batch the server refuses to delete', async () => {
    const detail = 'This batch has saved records (exams) that deleting would erase. Set its status to Closed instead.';
    refusal = { ok: false, status: 400, json: async () => ({ detail }) };
    render(<MemoryRouter><BatchesPage /></MemoryRouter>);
    await screen.findByText('CHN 1');
    fireEvent.click(screen.getByTitle(/delete/i));
    await waitFor(() => expect(window.alert).toHaveBeenCalledWith(detail));
    expect(screen.getByText('CHN 1')).toBeInTheDocument();
  });
});
