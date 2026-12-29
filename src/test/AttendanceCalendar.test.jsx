import React from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import AttendanceCalendar from '../Components/students/AttendanceCalendar';

const record = (id, date, status, level = 'B1') => ({
  id, session_date: date, status, batch_name: 'CHN 1', grade_code: level,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 16, 10, 0)); // Wednesday 16 Dec 2026
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const show = (records, props = {}) =>
  render(<AttendanceCalendar records={records} joinedDate="2026-11-27" {...props} />);
const day = (name) => screen.getByLabelText(new RegExp(`^${name}:`));

describe('AttendanceCalendar', () => {
  it('opens on the current month and shows status, batch and level on a marked day', () => {
    show([record(1, '2026-12-14', 'present', 'B2')]);

    expect(screen.getByRole('heading', { name: 'December 2026' })).toBeTruthy();
    expect(day('14 December').getAttribute('aria-label')).toBe('14 December: Present, CHN 1 B2');
  });

  it('flags working days with nothing marked, but not today, Sundays or days before joining', () => {
    show([record(1, '2026-12-14', 'present')]);

    expect(day('15 December').getAttribute('aria-label')).toBe('15 December: Not marked');
    expect(day('13 December').getAttribute('aria-label')).toBe('13 December: Off day');
    expect(day('16 December').getAttribute('aria-label')).toBe('16 December: No entry due');
    fireEvent.click(screen.getByRole('button', { name: /^Nov 2026/ }));
    expect(day('26 November').getAttribute('aria-label')).toBe('26 November: No entry due');
  });

  it('counts unmarked days on each month so they can be found', () => {
    show([record(1, '2026-12-14', 'present')]);

    // 27, 28 and 30 November; 29 is a Sunday.
    expect(screen.getByRole('button', { name: 'Nov 2026, 3 not marked' })).toBeTruthy();
  });

  it('shows both entries when a day was marked twice', () => {
    show([record(1, '2026-12-14', 'present', 'B1'), record(2, '2026-12-14', 'absent', 'B2')]);

    expect(day('14 December').getAttribute('aria-label'))
      .toBe('14 December: Marked twice. Present, CHN 1 B1; Absent, CHN 1 B2');
  });

  it('expects nothing after the student left', () => {
    show([], { endDate: '2026-12-02' });

    expect(day('2 December').getAttribute('aria-label')).toBe('2 December: Not marked');
    expect(day('3 December').getAttribute('aria-label')).toBe('3 December: No entry due');
  });
});
