import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import ReceiptStudioModal from '../Components/fees/ReceiptStudioModal';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1 } }),
}));

const getToken = async () => 'token';
const none = [];
const receipt = {
  id: 9, company: 'FLAG', status: 'ISSUED', document_type: 'RECEIPT', receipt_number: 'FLAG/26-27/0009',
  recipient_name: 'Asha', subtotal_amount: '1000.00', discount_amount: '0.00', taxable_amount: '1000.00',
  total_amount: '1000.00', total_tax_amount: '0.00', tax_mode: 'NONE', cgst_rate: '0.00', sgst_rate: '0.00',
  igst_rate: '0.00', line_items: [], notes: '', version: 1,
};
let saved;

const open = async (changes = {}) => {
  saved = null;
  const row = { ...receipt, ...changes };
  globalThis.fetch = vi.fn(async (url, options = {}) => {
    if (options.method === 'PATCH') saved = JSON.parse(options.body);
    return { ok: true, json: async () => (url.includes(`/fees/receipts/${row.id}/`) ? row : []) };
  });
  render(
    <ReceiptStudioModal isOpen onClose={() => {}} getToken={getToken} company={row.company}
      initialReceipt={row} accounts={none} students={none} />
  );
  await screen.findByPlaceholderText('Student or Sponsor Name');
};
const tab = (name) => fireEvent.click(screen.getByRole('button', { name }));
const nameBox = () => screen.getByPlaceholderText('Student or Sponsor Name');
const field = (label) => screen.getByText(label).parentElement.querySelector('input, select');
const save = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Update Receipt' }));
  await waitFor(() => expect(saved).not.toBeNull());
};

describe('Receipt Studio on an issued receipt', () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(['ISSUED', 'REFUNDED'])('locks the amount and recipient of a FLAG receipt that is %s', async (status) => {
    await open({ status });
    expect(nameBox()).toHaveAttribute('readonly');
    expect(field('Document Type')).toBeDisabled();
    expect(screen.getByTestId('link-fee-account-select')).toBeDisabled();
    expect(screen.getByText(/Void it and issue a new one/)).toBeInTheDocument();

    tab(/Line Items & GST/);
    expect(field('Line Total (₹)')).toBeDisabled();
    expect(field('Tax Mode')).toBeDisabled();
    expect(field('Discount / Concession (₹)')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Add Row/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Auto-Calculated Totals/ })).toBeNull();

    tab(/Payment & Ledger/);
    expect(field('This Receipt Amount (₹)')).toHaveAttribute('readonly');
  });

  it('still saves notes, without sending the locked fields', async () => {
    await open();
    tab(/Visibility Toggles/);
    fireEvent.change(screen.getByPlaceholderText(/Optional remarks/), { target: { value: 'Paid in person' } });
    await save();
    expect(saved.notes).toBe('Paid in person');
    for (const name of ['line_items', 'total_amount', 'subtotal_amount', 'gst_rate', 'tax_mode', 'recipient_name', 'document_type']) {
      expect(saved).not.toHaveProperty(name);
    }
  });

  it.each([
    ['a FLAG draft', { status: 'DRAFT' }],
    ['a FLAG proforma', { document_type: 'PROFORMA' }],
    ['an FDS receipt', { company: 'FDS' }],
    ['an LP receipt', { company: 'LP' }],
  ])('leaves %s as it was', async (_, changes) => {
    await open(changes);
    expect(nameBox()).not.toHaveAttribute('readonly');
    tab(/Line Items & GST/);
    expect(field('Line Total (₹)')).toBeEnabled();
    expect(screen.getByRole('button', { name: /Add Row/ })).toBeInTheDocument();
    await save();
    expect(saved).toMatchObject({ recipient_name: 'Asha', total_amount: '1000.00' });
  });

  it('locks a proforma that has a payment', async () => {
    await open({ document_type: 'PROFORMA', payment: 5 });
    expect(nameBox()).toHaveAttribute('readonly');
  });

  it('does not lock a proforma while its type is only changed on screen', async () => {
    await open({ document_type: 'PROFORMA' });
    fireEvent.change(field('Document Type'), { target: { value: 'RECEIPT' } });
    expect(nameBox()).not.toHaveAttribute('readonly');
  });
});
