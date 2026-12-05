import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ChatPage from '../Pages/ChatPage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 1, username: 'alice', full_name: 'Alice One' },
    accessToken: 'test-token',
    refreshAccessToken: vi.fn().mockResolvedValue('test-token'),
  }),
}));

vi.mock('../hooks/useChatChannel', () => ({
  useChatChannel: () => {},
}));

vi.mock('../hooks/useUserChannel', () => ({
  useUserChannel: () => {},
}));

vi.mock('../Components/layouts/Navbar', () => ({
  default: () => <div data-testid="navbar" />,
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: '/chat', state: null }),
}));

const GROUP_CONV = {
  id: 30,
  type: 'GROUP',
  name: 'Media Team',
  participants: [
    { id: 1, username: 'alice', full_name: 'Alice One', role: 'Counselor', is_active: true },
    { id: 2, username: 'santhosh', full_name: 'Santhosh Kumar', role: 'Media', is_active: true },
    { id: 3, username: 'abin_media', full_name: 'Abin Thomas', role: 'Editor', is_active: true },
  ],
  last_message: null,
  unread_count: 2,
  unread_mention_count: 1,
};

const MESSAGES_30 = [
  {
    id: 201,
    client_id: null,
    sender: { id: 2, username: 'santhosh', full_name: 'Santhosh Kumar' },
    text: 'Hey @alice please review @abin_media edit',
    file: null,
    reply_to: null,
    mentions: [
      { id: 1, username: 'alice', full_name: 'Alice One' },
      { id: 3, username: 'abin_media', full_name: 'Abin Thomas' },
    ],
    delivered_to: [],
    read_by: [],
    created_at: '2026-11-30T10:00:00Z',
  },
];

describe('ChatPage @mentions', () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    global.fetch = vi.fn((url) => {
      const u = String(url);
      if (u.includes('/conversations/')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([GROUP_CONV]) });
      }
      if (u.includes('/messages/30/')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(MESSAGES_30) });
      }
      if (u.includes('/employees-list/')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
      }
      if (u.includes('/send/')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              id: 202,
              client_id: 'opt-1',
              sender: { id: 1, username: 'alice', full_name: 'Alice One' },
              text: 'Hello @santhosh',
              file: null,
              reply_to: null,
              mentions: [{ id: 2, username: 'santhosh', full_name: 'Santhosh Kumar' }],
              delivered_to: [],
              read_by: [],
              created_at: '2026-11-30T10:05:00Z',
            }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ status: 'ok' }) });
    });
  });

  it('shows @ badge on conversations with unread mentions and highlights mentions in messages', async () => {
    render(<ChatPage />);

    const mentionBadge = await screen.findByTestId('conv-mention-badge-30');
    expect(mentionBadge).toHaveTextContent('@');

    fireEvent.click(screen.getByText('Media Team'));

    const selfMention = await screen.findByText('@alice');
    expect(selfMention.className).toContain('bg-amber-100');

    const otherMention = screen.getByText('@abin_media');
    expect(otherMention.className).toContain('bg-indigo-50');
  });

  it('opens @mention autocomplete, inserts @username on Enter, and sends mentions payload', async () => {
    render(<ChatPage />);
    await screen.findByText('Media Team');
    fireEvent.click(screen.getByText('Media Team'));

    const input = await screen.findByPlaceholderText('Type a message...');
    fireEvent.change(input, { target: { value: 'Hello @san', selectionStart: 10 } });

    const listbox = await screen.findByRole('listbox', { name: /mention member/i });
    expect(listbox).toHaveTextContent('Santhosh Kumar');
    expect(listbox).not.toHaveTextContent('Alice One');

    fireEvent.keyDown(input, { key: 'Enter' });

    expect(input.value).toBe('Hello @santhosh ');
    expect(screen.queryByRole('listbox', { name: /mention member/i })).not.toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => {
      const sendCall = global.fetch.mock.calls.find(([url]) => String(url).includes('/send/'));
      expect(sendCall).toBeTruthy();
      const formData = sendCall[1].body;
      expect(formData.get('text')).toBe('Hello @santhosh');
      expect(formData.get('mentions')).toBe('[2]');
    });
  });
});
