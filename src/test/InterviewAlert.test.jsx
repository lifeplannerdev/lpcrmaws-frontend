import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

const { bound, channel, auth, push } = vi.hoisted(() => {
  const events = {};
  const line = { bind: (name, fn) => { events[name] = fn; }, unbind: (name) => { delete events[name]; } };
  return {
    bound: events,
    channel: line,
    auth: { user: { id: 9, company: 'LP' }, accessToken: 't', refreshAccessToken: async () => 't', logout: () => {} },
    push: { isReady: true, pusher: { subscribe: () => line } },
  };
});
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../context/PusherContext', () => ({ usePusher: () => push }));
vi.mock('../context/PermissionsContext', () => ({ usePermissions: () => ({ hasPermission: () => false, hasAnyPermission: () => false }) }));
vi.mock('../context/ChatUnreadContext', () => ({ useChatUnread: () => null }));

import Navbar from '../Components/layouts/Navbar';

beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => [] }))));
afterEach(() => vi.unstubAllGlobals());

const open = async () => {
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<Navbar />} />
        <Route path="/candidates/my-interviews" element={<p>My interviews page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  await act(async () => {});
};
const arrive = (data) => act(async () => bound['new-notification']?.(data));

describe('live interview alert', () => {
  it('shows in the bell without a reload and opens My interviews', async () => {
    expect(channel).toBeDefined();
    await open();
    await arrive({ id: 5, type: 'interview', message: 'You are interviewing Asha' });
    fireEvent.click(screen.getAllByText('1')[0].closest('button'));
    fireEvent.click(await screen.findByText('You are interviewing Asha'));
    expect(screen.getByText('My interviews page')).toBeInTheDocument();
  });

  it('leaves the other uses of the same event as they were', async () => {
    await open();
    await arrive({ id: 6, type: 'lead', message: 'Follow-up overdue' });
    expect(screen.queryByText('1')).toBeNull();
  });
});
