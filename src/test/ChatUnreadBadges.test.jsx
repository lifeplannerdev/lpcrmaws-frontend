import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ChatUnreadProvider } from '../context/ChatUnreadContext';
import ChatPage from '../Pages/ChatPage';

let userChannelCallbacks = {};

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
  useUserChannel: (callbacks = {}) => {
    // Merge callbacks from both Navbar and ChatUnreadProvider
    userChannelCallbacks = {
      ...userChannelCallbacks,
      ...Object.fromEntries(Object.entries(callbacks).filter(([, v]) => typeof v === 'function')),
    };
  },
}));

vi.mock('../hooks/useChatChannel', () => ({
  useChatChannel: vi.fn(),
}));

const initialConversations = [
  {
    id: 10,
    type: 'DIRECT',
    name: null,
    participants: [
      { id: 1, username: 'alice', is_active: true },
      { id: 2, username: 'bob', is_active: true },
    ],
    last_message: {
      id: 101,
      sender: { id: 2, username: 'bob' },
      text: 'Hey Alice!',
      created_at: new Date().toISOString(),
    },
    unread_count: 3,
    created_by: 2,
  },
  {
    id: 20,
    type: 'DIRECT',
    name: null,
    participants: [
      { id: 1, username: 'alice', is_active: true },
      { id: 3, username: 'charlie', is_active: true },
    ],
    last_message: {
      id: 102,
      sender: { id: 3, username: 'charlie' },
      text: 'Are you free?',
      created_at: new Date().toISOString(),
    },
    unread_count: 0,
    created_by: 3,
  },
];

describe('Realtime Chat Unread Badges', () => {
  beforeEach(() => {
    userChannelCallbacks = {};
    Element.prototype.scrollIntoView = vi.fn();
    global.fetch = vi.fn((url) => {
      if (url.includes('/conversations/')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(initialConversations),
        });
      }
      if (url.includes('/messages/')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes('/employees-list/')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes('/notifications/') || url.includes('/documents/expiring/')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (url.includes('/read/') || url.includes('/delivered/')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve({ status: 'ok' }) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });
  });

  it('shows red navbar badge for number of users messaged and green sidebar badge per conversation in realtime', async () => {
    render(
      <MemoryRouter initialEntries={['/chat']}>
        <ChatUnreadProvider>
          <ChatPage />
        </ChatUnreadProvider>
      </MemoryRouter>
    );

    // Wait for conversations to load: Bob has 3 unread, Charlie has 0 unread -> navbar shows 1 user messaged
    await waitFor(() => {
      expect(screen.getByTestId('navbar-chat-unread-badge')).toHaveTextContent('1');
      expect(screen.getByTestId('conv-unread-badge-10')).toHaveTextContent('3');
    });
    expect(screen.queryByTestId('conv-unread-badge-20')).toBeNull();

    // Realtime incoming message from Charlie (conv 20)
    act(() => {
      userChannelCallbacks.onChatMessage?.({
        id: 103,
        conversation_id: 20,
        sender: { id: 3, username: 'charlie' },
        text: 'Ping!',
        created_at: new Date().toISOString(),
      });
    });

    // Navbar red badge updates from 1 -> 2 users; Charlie's sidebar row gets green badge '1'
    await waitFor(() => {
      expect(screen.getByTestId('navbar-chat-unread-badge')).toHaveTextContent('2');
      expect(screen.getByTestId('conv-unread-badge-20')).toHaveTextContent('1');
    });

    // Clicking Bob's conversation clears Bob's green badge and updates navbar red badge from 2 -> 1
    fireEvent.click(screen.getByText('bob'));

    await waitFor(() => {
      expect(screen.queryByTestId('conv-unread-badge-10')).toBeNull();
      expect(screen.getByTestId('navbar-chat-unread-badge')).toHaveTextContent('1');
    });
  });
});
