import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const api = vi.hoisted(() => ({
  listItems: vi.fn(),
  createItem: vi.fn(),
  updateItem: vi.fn(),
  listCases: vi.fn(),
  getCase: vi.fn(),
  openCase: vi.fn(),
  setSuccessor: vi.fn(),
  resolveRow: vi.fn(),
  addItemToCase: vi.fn(),
  requestSignoff: vi.fn(),
  signOff: vi.fn(),
  closeCase: vi.fn(),
  cancelCase: vi.fn(),
  reveal: vi.fn(),
  listAudit: vi.fn(),
}));
const authFetch = vi.hoisted(() => vi.fn());
const perms = vi.hoisted(() => ({ set: new Set() }));
const auth = vi.hoisted(() => ({ user: { id: 1, is_superuser: false } }));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));

vi.mock('../hooks/useHandoverApi', () => ({ useHandoverApi: () => api }));
vi.mock('../context/ApiContext', () => ({
  useApi: () => ({ authFetch, apiBaseUrl: 'http://api.test/api' }),
}));
vi.mock('../context/PermissionsContext', () => ({
  usePermissions: () => ({ hasPermission: (p) => perms.set.has(p) }),
}));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: auth.user }) }));
vi.mock('react-hot-toast', () => ({ default: toast }));
vi.mock('../Components/layouts/Navbar', () => ({ default: () => <nav>Navbar</nav> }));

import HandoverPage from '../Pages/Handover/HandoverPage';
import HandoverCasePage from '../Pages/Handover/HandoverCasePage';
import RevealButton from '../Components/handover/RevealButton';

const user = {
  click: async (el) => fireEvent.click(el),
  type: async (el, value) => fireEvent.change(el, { target: { value } }),
  selectOptions: async (el, value) => fireEvent.change(el, { target: { value } }),
};

const json = (body) => ({ ok: true, status: 200, json: async () => body });
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};
const httpError = (status, data) =>
  Object.assign(new Error(data?.detail || `Request failed (${status})`), { status, data });

const staff = [
  { id: 7, first_name: 'Anu', last_name: 'Nair', username: 'anu' },
  { id: 8, first_name: 'Ravi', last_name: 'K', username: 'ravi' },
];

const baseCase = {
  id: 5,
  leaver: 7,
  leaver_name: 'Anu Nair',
  successor: 8,
  successor_name: 'Ravi K',
  last_working_day: '2026-12-31',
  reason: 'Resigned',
  notes: '',
  status: 'IN_PROGRESS',
  opened_by: 1,
  opened_by_name: 'HR Admin',
  opened_at: '2026-12-01T10:00:00Z',
  signed_off_by: null,
  signed_off_at: null,
  closed_at: null,
  deactivate_leaver_on_close: false,
  rows: [],
  outstanding_count: 0,
};
const row = (o) => ({
  id: 1, item: 11, title_snapshot: 'Portal login', type_snapshot: 'LOGIN', action: 'PENDING',
  new_holder: null, new_holder_name: null, note: '', rotation_confirmed: false,
  resolved_by: null, resolved_at: null, credential_summary: null, ...o,
});
const awaitingSigned = {
  ...baseCase,
  status: 'AWAITING_SIGNOFF',
  signed_off_by: 8,
  signed_off_at: '2026-12-02T10:00:00Z',
  rows: [row({ id: 1, action: 'RETIRE', resolved_at: '2026-12-01T11:00:00Z' })],
};

const renderCasePage = () =>
  render(
    <MemoryRouter initialEntries={['/handover/cases/5']}>
      <Routes>
        <Route path="/handover/cases/:caseId" element={<HandoverCasePage />} />
      </Routes>
    </MemoryRouter>,
  );

const renderCasesTab = () =>
  render(
    <MemoryRouter initialEntries={['/handover?tab=cases']}>
      <Routes>
        <Route path="/handover" element={<HandoverPage />} />
        <Route path="/handover/cases/:caseId" element={<p>Case page opened</p>} />
      </Routes>
    </MemoryRouter>,
  );

const loadCase = async (data) => {
  api.getCase.mockResolvedValue(data);
  renderCasePage();
  return screen.findByRole('heading', { level: 1, name: /Anu Nair/ });
};

describe('Handover cases', () => {
  beforeEach(() => {
    perms.set = new Set();
    auth.user = { id: 1, is_superuser: false };
    Object.values(api).forEach((fn) => fn.mockReset());
    toast.mockReset();
    toast.success.mockReset();
    toast.error.mockReset();
    authFetch.mockReset();
    authFetch.mockImplementation(async (url) => {
      if (url.includes('/staff/')) return json({ count: 2, next: null, results: staff });
      return json({});
    });
    api.listAudit.mockResolvedValue({ count: 0, next: null, results: [] });
  });

  describe('Cases tab', () => {
    it('hides Start handover without manage', async () => {
      api.listCases.mockResolvedValue({ count: 0, next: null, results: [] });
      renderCasesTab();
      expect(await screen.findByText(/No handover cases/i)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Start handover/i })).not.toBeInTheDocument();
    });

    it('lists cases with status text and outstanding counts, linking to the case', async () => {
      api.listCases.mockResolvedValue({
        count: 1, next: null, results: [{ ...baseCase, outstanding_count: 3 }],
      });
      renderCasesTab();
      const link = await screen.findByRole('link', { name: /Anu Nair/ });
      expect(link).toHaveAttribute('href', '/handover/cases/5');
      expect(within(link).getByText('In progress')).toBeInTheDocument();
      expect(within(link).getByText(/3 outstanding/)).toBeInTheDocument();
      expect(within(link).getByText(/Ravi K/)).toBeInTheDocument();
    });

    it('sends the status filter', async () => {
      api.listCases.mockResolvedValue({ count: 0, next: null, results: [] });
      renderCasesTab();
      await screen.findByText(/No handover cases/i);
      await user.click(screen.getByRole('button', { name: 'Awaiting sign-off' }));
      await waitFor(() => expect(api.listCases).toHaveBeenLastCalledWith({ status: 'AWAITING_SIGNOFF' }));
    });

    it('does not let an earlier filter response overwrite the latest one', async () => {
      const all = deferred();
      const closed = deferred();
      api.listCases.mockImplementation((params) => (params.status === 'CLOSED' ? closed.promise : all.promise));
      renderCasesTab();
      await waitFor(() => expect(api.listCases).toHaveBeenCalledWith({}));
      await user.click(screen.getByRole('button', { name: 'Closed' }));
      await waitFor(() => expect(api.listCases).toHaveBeenCalledWith({ status: 'CLOSED' }));
      await act(async () => {
        closed.resolve({ count: 1, next: null, results: [{ ...baseCase, id: 9, leaver_name: 'Latest Leaver', status: 'CLOSED' }] });
      });
      expect(await screen.findByRole('link', { name: /Latest Leaver/ })).toBeInTheDocument();
      await act(async () => {
        all.resolve({ count: 1, next: null, results: [{ ...baseCase, id: 10, leaver_name: 'Stale Leaver' }] });
      });
      await new Promise((r) => setTimeout(r, 20));
      expect(screen.queryByRole('link', { name: /Stale Leaver/ })).not.toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Latest Leaver/ })).toBeInTheDocument();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('start case modal defaults deactivate off and posts the exact payload', async () => {
      perms.set = new Set(['handover:manage']);
      api.listCases.mockResolvedValue({ count: 0, next: null, results: [] });
      api.openCase.mockResolvedValue({ ...baseCase, id: 42 });
      renderCasesTab();
      await user.click(await screen.findByRole('button', { name: /Start handover/i }));
      const dialog = await screen.findByRole('dialog');
      const deactivate = within(dialog).getByLabelText(/Deactivate leaver's account when the case is closed/i);
      expect(deactivate).not.toBeChecked();
      await within(await within(dialog).findByLabelText(/^Leaver/i)).findByRole('option', { name: 'Anu Nair' });
      await user.selectOptions(within(dialog).getByLabelText(/^Leaver/i), '7');
      await user.selectOptions(within(dialog).getByLabelText(/^Successor/i), '8');
      await user.type(within(dialog).getByLabelText(/Last working day/i), '2026-12-31');
      await user.type(within(dialog).getByLabelText(/Reason/i), 'Resigned');
      await user.type(within(dialog).getByLabelText(/Notes/i), 'Laptop with IT');
      await user.click(within(dialog).getByRole('button', { name: /Open case/i }));
      await waitFor(() => expect(api.openCase).toHaveBeenCalledTimes(1));
      expect(api.openCase).toHaveBeenCalledWith({
        leaver: 7,
        successor: 8,
        last_working_day: '2026-12-31',
        reason: 'Resigned',
        notes: 'Laptop with IT',
        deactivate_leaver_on_close: false,
      });
      expect(await screen.findByText('Case page opened')).toBeInTheDocument();
    });

    it('start case modal clears the successor when the leaver is set to the same person', async () => {
      perms.set = new Set(['handover:manage']);
      api.listCases.mockResolvedValue({ count: 0, next: null, results: [] });
      renderCasesTab();
      await user.click(await screen.findByRole('button', { name: /Start handover/i }));
      const dialog = await screen.findByRole('dialog');
      await within(await within(dialog).findByLabelText(/^Leaver/i)).findByRole('option', { name: 'Anu Nair' });
      await user.selectOptions(within(dialog).getByLabelText(/^Successor/i), '8');
      expect(within(dialog).getByLabelText(/^Successor/i)).toHaveValue('8');
      await user.selectOptions(within(dialog).getByLabelText(/^Leaver/i), '8');
      expect(within(dialog).getByLabelText(/^Successor/i)).toHaveValue('');
      api.openCase.mockResolvedValue({ ...baseCase, id: 43 });
      await user.click(within(dialog).getByRole('button', { name: /Open case/i }));
      await waitFor(() => expect(api.openCase).toHaveBeenCalledWith(expect.objectContaining({ leaver: 8, successor: null })));
    });

    it('start case modal shows server field errors inline and unknown fields in the alert', async () => {
      perms.set = new Set(['handover:manage']);
      api.listCases.mockResolvedValue({ count: 0, next: null, results: [] });
      api.openCase.mockRejectedValue(
        httpError(400, { last_working_day: ['Date has wrong format.'], company: ['Not allowed.'] }),
      );
      renderCasesTab();
      await user.click(await screen.findByRole('button', { name: /Start handover/i }));
      const dialog = await screen.findByRole('dialog');
      await within(await within(dialog).findByLabelText(/^Leaver/i)).findByRole('option', { name: 'Anu Nair' });
      await user.selectOptions(within(dialog).getByLabelText(/^Leaver/i), '7');
      await user.click(within(dialog).getByRole('button', { name: /Open case/i }));
      expect(await within(dialog).findByText('Date has wrong format.')).toBeInTheDocument();
      expect(within(dialog).getByLabelText(/Last working day/i)).toHaveAccessibleDescription('Date has wrong format.');
      expect(within(dialog).getByText('company: Not allowed.')).toBeInTheDocument();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
  });

  describe('Case workspace', () => {
    it('lets a successor with no handover permissions open the case route and sign off', async () => {
      perms.set = new Set();
      auth.user = { id: 8, is_superuser: false };
      await loadCase({
        ...awaitingSigned, signed_off_by: null, signed_off_at: null,
        rows: [row({ id: 1, action: 'REASSIGN', needs_rotation: true, rotation_confirmed: true, new_holder: 8, resolved_at: 'x' })],
      });
      expect(api.getCase).toHaveBeenCalledWith(5);
      expect(screen.getByRole('button', { name: /^Sign off/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Cancel case/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Close case/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Reassign/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: /Activity/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: /Materials/i })).not.toBeInTheDocument();
    });

    it('shows a not found state on 404', async () => {
      api.getCase.mockRejectedValue(httpError(404, { detail: 'Not found.' }));
      renderCasePage();
      expect(await screen.findByText(/not found or you do not have access/i)).toBeInTheDocument();
    });

    it('checklist disables Request sign-off while rows are pending', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase({ ...baseCase, rows: [row({ id: 1 }), row({ id: 2, title_snapshot: 'Office SIM', type_snapshot: 'PHONE' })], outstanding_count: 2 });
      expect(screen.getByRole('button', { name: /Request sign-off/i })).toBeDisabled();
      expect(screen.getByText(/2 items pending/i)).toBeInTheDocument();
    });

    it('requests sign-off when every row is resolved and reloads the case', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase({ ...baseCase, rows: [row({ id: 1, action: 'RETIRE', resolved_at: 'x' })] });
      api.requestSignoff.mockResolvedValue({});
      const button = screen.getByRole('button', { name: /Request sign-off/i });
      expect(button).toBeEnabled();
      await user.click(button);
      await waitFor(() => expect(api.requestSignoff).toHaveBeenCalledWith(5));
      await waitFor(() => expect(api.getCase).toHaveBeenCalledTimes(2));
    });

    it('rotation checkbox follows needs_rotation on REASSIGN rows only', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase({
        ...baseCase,
        rows: [
          row({ id: 1, title_snapshot: 'Portal login', action: 'REASSIGN', needs_rotation: true, new_holder: 8, new_holder_name: 'Ravi K', resolved_at: 'x' }),
          row({ id: 2, title_snapshot: 'CRM login', action: 'PENDING', needs_rotation: true }),
          row({ id: 3, title_snapshot: 'Office SIM', type_snapshot: 'PHONE', action: 'REASSIGN', needs_rotation: false, new_holder: 8, resolved_at: 'x' }),
          row({ id: 4, title_snapshot: 'Sales inbox', type_snapshot: 'MAILBOX', action: 'RETIRE', needs_rotation: true, resolved_at: 'x' }),
          row({
            id: 5, title_snapshot: 'Vault note', type_snapshot: 'NOTE', action: 'REASSIGN', needs_rotation: true, new_holder: 8, resolved_at: 'x',
            credential_summary: { title: 'Shared vault', username: 'ops' },
          }),
        ],
      });
      // LOGIN without a credential, and a NOTE with a linked credential, both need rotation.
      expect(screen.getByLabelText(/Password rotated for Portal login/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Password rotated for Vault note/i)).toBeInTheDocument();
      expect(screen.queryByLabelText(/Password rotated for CRM login/i)).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/Password rotated for Office SIM/i)).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/Password rotated for Sales inbox/i)).not.toBeInTheDocument();
      expect(screen.getAllByRole('checkbox')).toHaveLength(2);

      api.resolveRow.mockResolvedValue({});
      await user.click(screen.getByLabelText(/Password rotated for Portal login/i));
      await waitFor(() =>
        expect(api.resolveRow).toHaveBeenCalledWith(5, 1, {
          action: 'REASSIGN', new_holder: 8, note: '', rotation_confirmed: true,
        }),
      );
    });

    it('ticking Password rotated sends the local unsaved note', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase({
        ...baseCase,
        rows: [row({ id: 1, action: 'REASSIGN', needs_rotation: true, new_holder: 8, note: 'old note', resolved_at: 'x' })],
      });
      await user.type(screen.getByLabelText(/Note for Portal login/i), 'Rotated on Monday');
      api.resolveRow.mockResolvedValue({});
      await user.click(screen.getByLabelText(/Password rotated for Portal login/i));
      await waitFor(() =>
        expect(api.resolveRow).toHaveBeenCalledWith(5, 1, {
          action: 'REASSIGN', new_holder: 8, note: 'Rotated on Monday', rotation_confirmed: true,
        }),
      );
    });

    it('shows item details with safe links only', async () => {
      await loadCase({
        ...baseCase,
        rows: [
          row({
            id: 1, title_snapshot: 'Course wiki', type_snapshot: 'LINK',
            item_detail: { item_type: 'LINK', details: 'Main course wiki', url: 'https://wiki.test/course' },
          }),
          row({
            id: 2, title_snapshot: 'Fee sheet', type_snapshot: 'FILE',
            item_detail: { item_type: 'FILE', details: '', file_url: 'https://files.test/fees.xlsx' },
          }),
          row({
            id: 3, title_snapshot: 'Bad link', type_snapshot: 'LINK',
            item_detail: { item_type: 'LINK', details: '', url: 'javascript:alert(1)' },
          }),
          row({
            id: 4, title_snapshot: 'Office SIM', type_snapshot: 'PHONE',
            item_detail: { item_type: 'PHONE', details: '', phone_number: '+911234567890', phone_kind: 'SIM', voxbay_ref: 'VX-9' },
          }),
          row({
            id: 5, title_snapshot: 'Work laptop', type_snapshot: 'DEVICE',
            item_detail: { item_type: 'DEVICE', details: '', asset_summary: { name: 'ThinkPad', serial_number: 'SN123' } },
          }),
        ],
      });
      expect(screen.getByText('Main course wiki')).toBeInTheDocument();
      const wiki = screen.getByRole('link', { name: 'https://wiki.test/course' });
      expect(wiki).toHaveAttribute('href', 'https://wiki.test/course');
      expect(wiki).toHaveAttribute('target', '_blank');
      expect(wiki).toHaveAttribute('rel', 'noopener noreferrer');
      const file = screen.getByRole('link', { name: /Download file/i });
      expect(file).toHaveAttribute('href', 'https://files.test/fees.xlsx');
      expect(file).toHaveAttribute('rel', 'noopener noreferrer');
      expect(screen.getByText('javascript:alert(1)')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /javascript/i })).not.toBeInTheDocument();
      expect(screen.getByText(/\+911234567890/)).toHaveTextContent('+911234567890 - SIM - Voxbay ref VX-9');
      expect(screen.getByText(/ThinkPad/)).toHaveTextContent('ThinkPad - S/N SN123');
    });

    it('Reassign defaults the new holder to the case successor', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase({ ...baseCase, rows: [row({ id: 2, title_snapshot: 'CRM login' })] });
      expect(await screen.findByLabelText(/New holder for CRM login/i)).toHaveValue('8');
      api.resolveRow.mockResolvedValue({});
      await user.click(screen.getByRole('button', { name: /Reassign CRM login/i }));
      await waitFor(() =>
        expect(api.resolveRow).toHaveBeenCalledWith(5, 2, { action: 'REASSIGN', new_holder: 8, note: '' }),
      );
    });

    it('adds material to the case through addItemToCase, not createItem', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase(baseCase);
      api.addItemToCase.mockResolvedValue({});
      await user.click(screen.getByRole('button', { name: /Add file \/ link \/ note to this case/i }));
      const dialog = await screen.findByRole('dialog', { name: /Add to this case/i });
      await user.selectOptions(within(dialog).getByLabelText(/Item type/i), 'NOTE');
      await user.type(within(dialog).getByLabelText(/Title/i), 'Wiki notes');
      await user.click(within(dialog).getByRole('button', { name: /Save item/i }));
      await waitFor(() =>
        expect(api.addItemToCase).toHaveBeenCalledWith(5, { item_type: 'NOTE', title: 'Wiki notes', details: '' }),
      );
      expect(api.createItem).not.toHaveBeenCalled();
      await waitFor(() => expect(api.getCase).toHaveBeenCalledTimes(2));
    });

    it('disables the item form Cancel button while saving', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase(baseCase);
      const save = deferred();
      api.addItemToCase.mockReturnValue(save.promise);
      await user.click(screen.getByRole('button', { name: /Add file \/ link \/ note to this case/i }));
      const dialog = await screen.findByRole('dialog', { name: /Add to this case/i });
      await user.selectOptions(within(dialog).getByLabelText(/Item type/i), 'NOTE');
      await user.type(within(dialog).getByLabelText(/Title/i), 'Wiki notes');
      await user.click(within(dialog).getByRole('button', { name: /Save item/i }));
      await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled());
      await act(async () => { save.resolve({}); });
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('cancel dialog says the register stays with the leaver', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase(baseCase);
      await user.click(screen.getByRole('button', { name: /^Cancel case/i }));
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent('The case is cancelled and every register item stays with Anu Nair.');
      expect(dialog).not.toHaveTextContent(/discarded/i);
    });

    it('clears the page action error after a successful cancel', async () => {
      perms.set = new Set(['handover:manage', 'handover:signoff']);
      await loadCase({ ...awaitingSigned, signed_off_by: null, signed_off_at: null });
      api.signOff.mockRejectedValue(httpError(409, { detail: 'Sign-off failed here.' }));
      await user.click(screen.getByRole('button', { name: /^Sign off/i }));
      expect(await screen.findByText('Sign-off failed here.')).toBeInTheDocument();
      api.cancelCase.mockResolvedValue({});
      await user.click(screen.getByRole('button', { name: /^Cancel case/i }));
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: /^Cancel case/i }));
      await waitFor(() => expect(api.cancelCase).toHaveBeenCalledWith(5));
      await waitFor(() => expect(screen.queryByText('Sign-off failed here.')).not.toBeInTheDocument());
    });

    it('hides row actions without manage', async () => {
      await loadCase({ ...baseCase, rows: [row({ id: 2, title_snapshot: 'CRM login' })] });
      expect(screen.queryByRole('button', { name: /Reassign CRM login/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Request sign-off/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Cancel case/i })).not.toBeInTheDocument();
    });

    it('Close confirm names the leaver when deactivation is on and needs the explicit confirm', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase({ ...awaitingSigned, deactivate_leaver_on_close: true });
      api.closeCase.mockResolvedValue({ ...awaitingSigned, status: 'CLOSED', leaver_deactivated: true });
      await user.click(screen.getByRole('button', { name: /^Close case/i }));
      const dialog = await screen.findByRole('dialog');
      expect(dialog).toHaveTextContent("This will also deactivate Anu Nair's account");
      const confirm = within(dialog).getByLabelText(/Yes, deactivate Anu Nair's account/i);
      expect(confirm).not.toBeChecked();
      await user.click(confirm);
      await user.click(within(dialog).getByRole('button', { name: /^Close case/i }));
      await waitFor(() => expect(api.closeCase).toHaveBeenCalledWith(5, { confirmDeactivate: true }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(toast).not.toHaveBeenCalled();
    });

    it('Close without ticking the deactivate confirm sends false and notes deactivation was skipped', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase({ ...awaitingSigned, deactivate_leaver_on_close: true });
      api.closeCase.mockResolvedValue({ ...awaitingSigned, status: 'CLOSED', leaver_deactivated: false });
      await user.click(screen.getByRole('button', { name: /^Close case/i }));
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: /^Close case/i }));
      await waitFor(() => expect(api.closeCase).toHaveBeenCalledWith(5, { confirmDeactivate: false }));
      await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.stringMatching(/deactivation .*skipped/i)));
    });

    it('Close confirm does not mention deactivation when the flag is off', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase(awaitingSigned);
      api.closeCase.mockResolvedValue({ ...awaitingSigned, status: 'CLOSED', leaver_deactivated: false });
      await user.click(screen.getByRole('button', { name: /^Close case/i }));
      const dialog = await screen.findByRole('dialog');
      expect(dialog).not.toHaveTextContent(/deactivate/i);
      expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: /^Close case/i }));
      await waitFor(() => expect(api.closeCase).toHaveBeenCalledWith(5, { confirmDeactivate: false }));
      expect(toast).not.toHaveBeenCalled();
    });

    it('409 from close shows the server message and keeps the case on screen', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase(awaitingSigned);
      api.closeCase.mockRejectedValue(httpError(409, { detail: 'Case has unresolved rows or unconfirmed rotations.' }));
      await user.click(screen.getByRole('button', { name: /^Close case/i }));
      const dialog = await screen.findByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: /^Close case/i }));
      expect(await within(dialog).findByRole('alert')).toHaveTextContent('Case has unresolved rows or unconfirmed rotations.');
      expect(screen.getByRole('heading', { level: 1, name: /Anu Nair/ })).toBeInTheDocument();
      expect(api.getCase).toHaveBeenCalledTimes(1);
    });

    it('RevealButton hidden without reveal permission', async () => {
      perms.set = new Set(['handover:manage']);
      await loadCase({ ...baseCase, rows: [row({ id: 1, credential_summary: { title: 'Uni portal', username: 'anu' } })] });
      expect(screen.getByText('Portal login')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Reveal password/i })).not.toBeInTheDocument();
    });

    it('RevealButton hidden for non-participants and shown to the opener', async () => {
      perms.set = new Set(['handover:reveal_secrets', 'handover:view_all']);
      auth.user = { id: 99, is_superuser: false };
      const data = { ...baseCase, rows: [row({ id: 1, credential_summary: { title: 'Uni portal', username: 'anu' } })] };
      api.getCase.mockResolvedValue(data);
      const first = renderCasePage();
      await screen.findByRole('heading', { level: 1, name: /Anu Nair/ });
      expect(screen.queryByRole('button', { name: /Reveal password/i })).not.toBeInTheDocument();
      first.unmount();

      auth.user = { id: 1, is_superuser: false };
      renderCasePage();
      expect(await screen.findByRole('button', { name: /Reveal password for Portal login/i })).toBeInTheDocument();
    });

    it('audit panel hidden without manage/view_all', async () => {
      perms.set = new Set(['handover:view_own']);
      await loadCase(baseCase);
      expect(screen.queryByRole('heading', { name: /Activity/i })).not.toBeInTheDocument();
      expect(api.listAudit).not.toHaveBeenCalled();
    });

    it('audit panel lists entries for managers', async () => {
      perms.set = new Set(['handover:view_all']);
      api.listAudit.mockResolvedValue({
        count: 1, next: null,
        results: [{ id: 1, action: 'REVEAL_SECRET', user: 1, user_name: 'HR Admin', case: 5, item: 11, created_at: '2026-12-02T10:00:00Z' }],
      });
      await loadCase(baseCase);
      expect(await screen.findByRole('heading', { name: /Activity/i })).toBeInTheDocument();
      expect(await screen.findByText('Revealed a password')).toBeInTheDocument();
      expect(api.listAudit).toHaveBeenCalledWith({ case: 5 });
    });

    it('Sign off button visible to the successor without any handover permission', async () => {
      auth.user = { id: 8, is_superuser: false };
      await loadCase({ ...awaitingSigned, signed_off_by: null, signed_off_at: null });
      api.signOff.mockResolvedValue({});
      await user.click(screen.getByRole('button', { name: /^Sign off/i }));
      await waitFor(() => expect(api.signOff).toHaveBeenCalledWith(5));
    });

    it('Sign off button hidden to an unrelated user', async () => {
      auth.user = { id: 50, is_superuser: false };
      await loadCase({ ...awaitingSigned, signed_off_by: null, signed_off_at: null });
      expect(screen.queryByRole('button', { name: /^Sign off/i })).not.toBeInTheDocument();
    });
  });

  describe('RevealButton', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('revealed password is cleared after 15s', async () => {
      vi.useFakeTimers();
      api.reveal.mockResolvedValue({ password: 'secret-pw' });
      render(<RevealButton itemId={11} caseId={5} label="Portal login" />);
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Reveal password for Portal login/i }));
      });
      expect(api.reveal).toHaveBeenCalledWith(11, 5);
      expect(screen.getByDisplayValue('secret-pw')).toHaveAttribute('autocomplete', 'off');
      act(() => { vi.advanceTimersByTime(14000); });
      expect(screen.getByDisplayValue('secret-pw')).toBeInTheDocument();
      act(() => { vi.advanceTimersByTime(1000); });
      expect(screen.queryByDisplayValue('secret-pw')).not.toBeInTheDocument();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('clears the timer on unmount', async () => {
      vi.useFakeTimers();
      api.reveal.mockResolvedValue({ password: 'secret-pw' });
      const { unmount } = render(<RevealButton itemId={11} caseId={5} label="Portal login" />);
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Reveal password/i }));
      });
      expect(vi.getTimerCount()).toBeGreaterThan(0);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });

    it('Hide now clears the password immediately', async () => {
      vi.useFakeTimers();
      api.reveal.mockResolvedValue({ password: 'secret-pw' });
      render(<RevealButton itemId={11} caseId={5} label="Portal login" />);
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Reveal password/i }));
      });
      fireEvent.click(screen.getByRole('button', { name: /Hide now/i }));
      expect(screen.queryByDisplayValue('secret-pw')).not.toBeInTheDocument();
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
