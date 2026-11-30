import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ChatUnreadProvider } from '../context/ChatUnreadContext';
import ChatPage from '../Pages/ChatPage';

const mockRefreshAccessToken = vi.fn().mockResolvedValue('fake-token');
const mockLogout = vi.fn();
const mockUser = { id: 1, username: 'alice', company: 'LP' };

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    accessToken: 'fake-token',
    refreshAccessToken: mockRefreshAccessToken,
    logout: mockLogout,
  }),
}));

vi.mock('../context/PermissionsContext', () => ({
  usePermissions: () => ({
    hasAnyPermission: () => true,
    hasPermission: () => true,
  }),
}));

vi.mock('../context/PusherContext', () => ({
  usePusher: () => ({ pusher: null, isReady: false }),
}));

vi.mock('../hooks/useUserChannel', () => ({
  useUserChannel: vi.fn(),
}));

vi.mock('../hooks/useChatChannel', () => ({
  useChatChannel: vi.fn(),
}));

describe('ChatPage Group Edit, Member Management & Three-Dots Menu', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    global.fetch = vi.fn((url, opts = {}) => {
      if (url.includes('/conversations/') && url.includes('/update/') && opts.method === 'PATCH') {
        const body = JSON.parse(opts.body);
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              id: 50,
              type: 'GROUP',
              name: body.name || 'MEDEIA TEAM',
              created_by: 1,
              participants: [
                { id: 1, username: 'alice', is_active: true },
                { id: 2, username: 'bob', is_active: true },
                ...(body.add_user_ids?.includes(3) ? [{ id: 3, username: 'charlie', is_active: true }] : []),
              ],
            }),
        });
      }
      if (url.includes('/conversations/')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              {
                id: 50,
                type: 'GROUP',
                name: 'MEDEIA TEAM',
                created_by: 1,
                participants: [
                  { id: 1, username: 'alice', is_active: true },
                  { id: 2, username: 'bob', is_active: true },
                ],
                last_message: null,
                unread_count: 0,
              },
            ]),
        });
      }
      if (url.includes('/employees-list/')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              { id: 1, username: 'alice', is_active: true },
              { id: 2, username: 'bob', is_active: true },
              { id: 3, username: 'charlie', is_active: true },
            ]),
        });
      }
      if (url.includes('/messages/') || url.includes('/notifications/') || url.includes('/documents/expiring/')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ status: 'ok' }) });
    });
  });

  it('opens three-dots menu, edits group name, and adds a member', async () => {
    render(
      <MemoryRouter initialEntries={['/chat']}>
        <ChatUnreadProvider>
          <ChatPage />
        </ChatUnreadProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('MEDEIA TEAM')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('MEDEIA TEAM'));

    // Open three-dots menu
    const menuBtn = await screen.findByLabelText('Conversation options');
    fireEvent.click(menuBtn);
    expect(screen.getByRole('menuitem', { name: /Edit Group Name/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Add Members/i })).toBeInTheDocument();

    // Edit group name via menu
    fireEvent.click(screen.getByRole('menuitem', { name: /Edit Group Name/i }));
    const nameInput = screen.getByPlaceholderText('Enter group name...');
    fireEvent.change(nameInput, { target: { value: 'MEDIA PRO' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Name/i }));

    await waitFor(() => {
      expect(screen.getAllByText('MEDIA PRO').length).toBeGreaterThan(0);
    });

    // Add member via three-dots menu
    fireEvent.click(screen.getByLabelText('Conversation options'));
    fireEvent.click(screen.getByRole('menuitem', { name: /Add Members/i }));
    await waitFor(() => {
      expect(screen.getByText('charlie')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('charlie'));
    fireEvent.click(screen.getByRole('button', { name: /Add Selected Members/i }));

    await waitFor(() => {
      expect(screen.getByText('3 members')).toBeInTheDocument();
    });
  });
});
