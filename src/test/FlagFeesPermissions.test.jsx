import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import FeesManagementPage from '../Pages/FeesManagementPage';

let granted = [];
let calls = [];
let refusal = null;

vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ accessToken: 'token', refreshAccessToken: vi.fn(), user: { id: 1, company: 'FLAG' } }),
}));
vi.mock('../context/PermissionsContext', () => ({
  usePermissions: () => ({
    hasPermission: (name) => granted.includes(name),
    hasAnyPermission: (resource) => granted.some((name) => name.startsWith(`${resource}:`)),
  }),
}));

const account = {
  id: 7, student: 3, student_name: 'Asha', plan_name: 'A1 Plan', status: 'ACTIVE',
  total_due: '1000.00', total_paid: '0.00', balance_due: '1000.00', overdue_amount: '0.00',
  installments: [{
    id: 70, sequence_number: 1, label: 'First', due_date: '2026-12-10', scheduled_amount: '0.00',
    paid_amount: '0.00', balance_amount: '0.00', status: 'PENDING',
  }],
  payments: [], adjustments: [],
};

const answer = (body, ok = true) => ({ ok, status: ok ? 200 : 400, json: async () => body });

const open = async (...permissions) => {
  granted = permissions;
  render(<FeesManagementPage />);
  await screen.findByRole('button', { name: 'Installments' });
};

describe('FLAG fees page follows the server rules', () => {
  beforeEach(() => {
    calls = [];
    refusal = null;
    globalThis.fetch = vi.fn(async (url, options = {}) => {
      if (options.method) {
        calls.push({ url, method: options.method, body: options.body && JSON.parse(options.body) });
        return refusal ? answer(refusal, false) : answer({});
      }
      if (url.includes('/fees/accounts/')) return answer([account]);
      if (url.includes('pending_only=true')) return answer([{ id: 4, name: 'Binu' }]);
      return answer([]);
    });
  });

  it.each(['flag:fees', 'flag:admin'])('hides Record Payment with only %s, and shows the installments', async (name) => {
    await open(name);
    expect(screen.queryByRole('button', { name: 'Record Payment' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Save Payment/ })).toBeNull();
    expect(screen.getByText('#1 First')).toBeInTheDocument();
  });

  it.each(['fees:manage', 'fees:partial_payment'])('shows Record Payment with %s', async (name) => {
    await open(name);
    expect(screen.getByRole('button', { name: 'Record Payment' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save Payment/ })).toBeEnabled();
  });

  it('offers no way to create an account with only fees:partial_payment', async () => {
    await open('fees:partial_payment');
    expect(screen.queryByRole('button', { name: 'New' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Pending Students/ }));
    expect(screen.getByText('Binu')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create Account/ })).toBeNull();
  });

  it.each(['fees:manage', 'flag:fees', 'flag:admin'])('lets %s create an account', async (name) => {
    await open(name);
    expect(screen.getByRole('button', { name: 'New' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pending Students/ }));
    expect(screen.getByRole('button', { name: /Create Account/ })).toBeInTheDocument();
  });

  it('sends only what changed on an installment, so an old amount cannot block a new date', async () => {
    await open('fees:manage');
    fireEvent.click(screen.getByRole('button', { name: 'Installments' }));
    const row = screen.getByText('#1 First').closest('.rounded-2xl');
    fireEvent.click(row.querySelectorAll('button')[0]);
    fireEvent.change(screen.getByDisplayValue('2026-12-10'), { target: { value: '2027-01-10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0].url).toContain('/fees/accounts/7/installments/70/');
    expect(calls[0].body).toEqual({ due_date: '2027-01-10' });
  });

  it('shows why the server refused a restructure', async () => {
    refusal = { due_day: ['Ensure this value is less than or equal to 31.'] };
    await open('fees:manage');
    fireEvent.click(screen.getByRole('button', { name: 'Restructure' }));
    fireEvent.click(screen.getByRole('button', { name: 'Restructure Plan' }));
    expect(await screen.findByText('Ensure this value is less than or equal to 31.')).toBeInTheDocument();
  });
});
