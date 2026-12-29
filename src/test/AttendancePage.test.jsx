import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AttendancePage from '../Pages/FLAG/AttendancePage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ accessToken: 't', refreshAccessToken: vi.fn() }),
}));
vi.mock('../context/PermissionsContext', () => ({ usePermissions: () => ({}) }));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));

const students = [
  { id: 1, name: 'First Student', joined_date: '2026-06-01' },
  { id: 2, name: 'Second Student', joined_date: '2026-06-01' },
];
let saves;
let saveReply;
const json = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 12, 10, 0)); // Saturday 12 Dec 2026
  saves = [];
  saveReply = { saved: 1, skipped: [] };
  globalThis.fetch = vi.fn((url, options) => {
    if (url.includes('/students/batches/')) return json([{ id: 9, name: 'ATT 1', package_name: 'P' }]);
    if (url.includes('/grade-batches/')) return json([{ id: 20, grade_code: 'B1' }]);
    if (url.includes('/roster/')) return json(students);
    if (url.includes('/bulk_entry/')) {
      saves.push(JSON.parse(options.body));
      return json(saveReply);
    }
    return json([]);
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const open = async () => {
  render(<AttendancePage />);
  await screen.findByRole('option', { name: /ATT 1/ });
  fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: '9' } });
  await screen.findByText('First Student');
};
const save = () => screen.getByRole('button', { name: /save attendance/i });
const saveNext = () => screen.getByRole('button', { name: /save & next day/i });
const dateInput = () => document.querySelector('input[type="date"]');

describe('AttendancePage', () => {
  it('pre-fills nobody and cannot save until someone is marked', async () => {
    await open();

    expect(save().disabled).toBe(true);
    expect(saveNext().disabled).toBe(true);
    expect(screen.getByText(/2 not marked/i)).toBeTruthy();
  });

  it('saves only the students that were marked', async () => {
    await open();

    fireEvent.click(screen.getAllByRole('button', { name: /^absent$/i })[0]);
    fireEvent.click(save());

    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0].records).toEqual([{ student: '1', status: 'absent' }]);
  });

  it('shows who was not saved and stays on the day', async () => {
    saveReply = { saved: 1, skipped: [{ student: 1, name: 'First Student', reason: 'In B2 from 09 Dec 2026.' }] };
    await open();

    fireEvent.click(screen.getByRole('button', { name: /mark all present/i }));
    fireEvent.click(saveNext());

    await screen.findByText(/In B2 from 09 Dec 2026/);
    expect(dateInput().value).toBe('2026-12-12');
  });

  it('moves to Sunday with everyone already marked Off day', async () => {
    await open();

    fireEvent.click(screen.getByRole('button', { name: /mark all present/i }));
    fireEvent.click(saveNext());

    await waitFor(() => expect(dateInput().value).toBe('2026-12-13'));
    await waitFor(() => expect(save().disabled).toBe(false));
    fireEvent.click(save());
    await waitFor(() => expect(saves).toHaveLength(2));
    expect(saves[1].records.map(r => r.status)).toEqual(['offday', 'offday']);
  });

  it('offers only Off day on a Sunday', async () => {
    await open();

    fireEvent.change(dateInput(), { target: { value: '2026-12-13' } });

    await screen.findByText(/sunday is an off day/i);
    await screen.findByText('First Student');
    expect(screen.queryByRole('button', { name: /^present$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /mark all present/i })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^off day$/i })).toHaveLength(2);
  });

  it('can mark a weekday as an off day', async () => {
    await open();

    fireEvent.click(screen.getByRole('button', { name: /mark all off day/i }));
    fireEvent.click(save());

    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0].records.map(r => r.status)).toEqual(['offday', 'offday']);
  });

  it('ignores a slow load of a date that is no longer chosen', async () => {
    await open();
    const answer = globalThis.fetch;
    let release;
    globalThis.fetch = vi.fn((url, options) => (url.includes('/roster/') && url.includes('2026-12-13')
      ? new Promise((resolve) => { release = () => resolve(answer(url, options)); })
      : answer(url, options)));

    fireEvent.change(dateInput(), { target: { value: '2026-12-13' } });
    await waitFor(() => expect(release).toBeTruthy());
    fireEvent.change(dateInput(), { target: { value: '2026-12-14' } });
    await screen.findByText('First Student');
    release();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(screen.getByText(/2 not marked/i)).toBeTruthy();
  });

  it('does not carry marks over to a date that failed to load', async () => {
    await open();
    fireEvent.click(screen.getByRole('button', { name: /mark all present/i }));
    const base = globalThis.fetch.getMockImplementation();
    globalThis.fetch.mockImplementation((url, options) => (
      url.includes('/attendance-sessions/?') ? Promise.reject(new Error('offline')) : base(url, options)
    ));

    fireEvent.change(dateInput(), { target: { value: '2026-12-11' } });

    await screen.findByText(/2 not marked/i);
    expect(save().disabled).toBe(true);
  });
});
