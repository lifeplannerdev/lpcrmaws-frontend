import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import toast from 'react-hot-toast';
import LiveCallModal from '../Components/voxbay/LiveCallModal';

const live = {
  calls: [], isModalOpen: true, isMinimized: false, activeCallId: 'c1',
  setActiveCallId: vi.fn(), setIsMinimized: vi.fn(), closeCall: vi.fn(), updateCall: vi.fn(), updateCallFormData: vi.fn(),
};
const authFetch = vi.fn();

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('../context/LiveCallContext', () => ({ useLiveCall: () => live }));
vi.mock('../context/ApiContext', () => {
  const api = { authFetch: (...a) => authFetch(...a), apiBaseUrl: '/api' };
  return { useApi: () => api };
});
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 7, username: 'anu' } }) }));
vi.mock('../context/PermissionsContext', () => ({ usePermissions: () => ({ hasPermission: () => false }) }));
vi.mock('../hooks/useVoxbayCall', () => ({ useVoxbayCall: () => ({ initiateCall: vi.fn() }) }));

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const writes = () => authFetch.mock.calls.filter(([, o]) => o?.method);

const call = (formData) => ({
  id: 'c1', phone: '9876543210', isNewLead: false, leadId: 4, leadName: 'Ravi', status: 'ended', formData,
});

// The lead belongs to a colleague: it cannot be read or edited, only the call outcome saved.
let followUpReply;
beforeEach(() => {
  vi.clearAllMocks();
  followUpReply = json({ id: 1 }, 201);
  authFetch.mockImplementation(async (url, options) => {
    if (url.startsWith('/api/followups/') && options?.method === 'POST') return followUpReply;
    if (url.startsWith('/api/followups/')) return json([]);
    return json({ detail: 'Not found.' }, 404);
  });
});

const save = async (formData) => {
  live.activeCall = call(formData);
  live.calls = [live.activeCall];
  render(<LiveCallModal />);
  fireEvent.click(await screen.findByRole('button', { name: /Save Remarks & Update Status/ }));
};

describe('LiveCallModal on a lead the person cannot see', () => {
  it.each([
    ['a next follow-up', { follow_up_date: '2027-01-09', remarks: 'call back' }, 'pending'],
    ['a completed call', { followup_done: true, followup_status: 'completed', remarks: 'done' }, 'completed'],
  ])('saves %s as a follow-up and does not edit the lead', async (_name, formData, status) => {
    await save(formData);
    await waitFor(() => expect(live.closeCall).toHaveBeenCalledWith('c1'));
    expect(writes()).toHaveLength(1);
    const [url, options] = writes()[0];
    expect(url).toBe('/api/followups/');
    const body = JSON.parse(options.body);
    expect(body).toMatchObject({ lead: 4, call_uuid: 'c1', status });
    expect(body.follow_up_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(body.notes).toContain(formData.remarks);
  });

  it('shows the server refusal and keeps the call open', async () => {
    followUpReply = json({ error: 'Lead not found, or you do not have access to it.' }, 404);
    await save({ follow_up_date: '2027-01-09' });
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Lead not found, or you do not have access to it.'));
    expect(live.closeCall).not.toHaveBeenCalled();
  });
});
