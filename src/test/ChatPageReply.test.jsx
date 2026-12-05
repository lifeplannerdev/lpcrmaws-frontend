import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import ChatPage from '../Pages/ChatPage';

let capturedOnMessageDeleted = null;

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 1, username: 'alice' },
    accessToken: 'test-token',
    refreshAccessToken: vi.fn().mockResolvedValue('test-token'),
  }),
}));

vi.mock('../hooks/useChatChannel', () => ({
  useChatChannel: (_convId, _onNew, _onDelivered, _onRead, onDeleted) => {
    capturedOnMessageDeleted = onDeleted;
  },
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

const CONVERSATIONS = [
  {
    id: 10,
    type: 'DIRECT',
    name: null,
    participants: [
      { id: 1, username: 'alice', role: 'Counselor', is_active: true },
      { id: 2, username: 'bob', role: 'Admin', is_active: true },
    ],
    last_message: null,
  },
  {
    id: 20,
    type: 'DIRECT',
    name: null,
    participants: [
      { id: 1, username: 'alice', role: 'Counselor', is_active: true },
      { id: 3, username: 'charlie', role: 'Trainer', is_active: true },
    ],
    last_message: null,
  },
];

const INITIAL_MESSAGES_10 = [
  {
    id: 101,
    client_id: null,
    sender: { id: 2, username: 'bob' },
    text: 'Have you opened the mail?',
    file: null,
    reply_to: null,
    delivered_to: [],
    read_by: [],
    created_at: '2026-05-18T10:00:00Z',
  },
  {
    id: 102,
    client_id: null,
    sender: { id: 1, username: 'alice' },
    text: 'Not yet, checking now.',
    file: null,
    reply_to: {
      id: 101,
      sender: { id: 2, username: 'bob' },
      text: 'Have you opened the mail?',
      file: null,
      created_at: '2026-05-18T10:00:00Z',
    },
    delivered_to: [2],
    read_by: [2],
    created_at: '2026-05-18T10:05:00Z',
  },
];

describe('ChatPage reply to specific message', () => {
  let sendPayloads;

  beforeEach(() => {
    capturedOnMessageDeleted = null;
    sendPayloads = [];
    Element.prototype.scrollIntoView = vi.fn();

    global.fetch = vi.fn(async (url, options = {}) => {
      const target = String(url);
      if (target.includes('/conversations/')) {
        return { ok: true, json: async () => CONVERSATIONS };
      }
      if (target.includes('/employees-list/')) {
        return { ok: true, json: async () => [] };
      }
      if (target.includes('/messages/10/')) {
        return { ok: true, json: async () => INITIAL_MESSAGES_10 };
      }
      if (target.includes('/messages/20/')) {
        return { ok: true, json: async () => [] };
      }
      if (target.includes('/read/') || target.includes('/delivered/')) {
        return { ok: true, json: async () => ({ status: 'ok' }) };
      }
      if (target.includes('/send/')) {
        sendPayloads.push(options.body);
        return {
          ok: true,
          json: async () => ({
            id: 103,
            client_id: options.body.get('client_id'),
            sender: { id: 1, username: 'alice' },
            text: options.body.get('text'),
            file: null,
            reply_to: {
              id: Number(options.body.get('reply_to')),
              sender: { id: 2, username: 'bob' },
              text: 'Have you opened the mail?',
              file: null,
              created_at: '2026-05-18T10:00:00Z',
            },
            delivered_to: [],
            read_by: [],
            created_at: '2026-05-18T10:10:00Z',
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });
  });

  async function openConversationBob() {
    render(<ChatPage />);
    const bobConv = await screen.findByText('bob');
    fireEvent.click(bobConv);
    await screen.findAllByText('Have you opened the mail?');
  }

  it('shows reply preview banner and focuses input when Reply is clicked on incoming or outgoing message', async () => {
    await openConversationBob();

    const replyButtons = screen.getAllByRole('button', { name: 'Reply to message' });
    expect(replyButtons.length).toBe(2);

    // Reply to incoming message (bob)
    fireEvent.click(replyButtons[0]);
    expect(screen.getByText('Replying to bob')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Type a message...')).toHaveFocus();

    // Reply to outgoing message (alice)
    fireEvent.click(replyButtons[1]);
    expect(screen.getByText('Replying to yourself')).toBeInTheDocument();
  });

  it('dismisses reply preview banner via cancel button or Escape key', async () => {
    await openConversationBob();

    const replyButtons = screen.getAllByRole('button', { name: 'Reply to message' });
    fireEvent.click(replyButtons[0]);
    expect(screen.getByText('Replying to bob')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel reply' }));
    expect(screen.queryByText('Replying to bob')).not.toBeInTheDocument();

    fireEvent.click(replyButtons[0]);
    expect(screen.getByText('Replying to bob')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByPlaceholderText('Type a message...'), { key: 'Escape' });
    expect(screen.queryByText('Replying to bob')).not.toBeInTheDocument();
  });

  it('appends reply_to to POST /send/ FormData and renders quoted preview in sent bubble', async () => {
    await openConversationBob();

    const replyButtons = screen.getAllByRole('button', { name: 'Reply to message' });
    fireEvent.click(replyButtons[0]);

    const input = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(input, { target: { value: 'Yes, just opened it!' } });
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: false });

    await waitFor(() => {
      expect(sendPayloads.length).toBe(1);
    });
    expect(sendPayloads[0].get('reply_to')).toBe('101');
    expect(sendPayloads[0].get('text')).toBe('Yes, just opened it!');

    await waitFor(() => {
      const sentRow = document.querySelector('[data-message-id="103"]');
      expect(sentRow).not.toBeNull();
      expect(sentRow.textContent).toContain('Have you opened the mail?');
      expect(sentRow.textContent).toContain('Yes, just opened it!');
    });
    expect(screen.queryByText('Replying to bob')).not.toBeInTheDocument();
  });

  it('scrolls to and highlights original message when quoted preview is clicked', async () => {
    await openConversationBob();

    const originalRow = document.querySelector('[data-message-id="101"]');
    const scrollSpy = vi.spyOn(originalRow, 'scrollIntoView');

    const quoteButton = screen.getByText('Have you opened the mail?', { selector: 'span' }).closest('button');
    fireEvent.click(quoteButton);

    expect(scrollSpy).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    const bubble = originalRow.querySelector('.ring-2');
    expect(bubble).not.toBeNull();
  });

  it('clears active reply banner when switching conversations', async () => {
    await openConversationBob();

    const replyButtons = screen.getAllByRole('button', { name: 'Reply to message' });
    fireEvent.click(replyButtons[0]);
    expect(screen.getByText('Replying to bob')).toBeInTheDocument();

    fireEvent.click(screen.getByText('charlie'));
    await waitFor(() => {
      expect(screen.queryByText('Replying to bob')).not.toBeInTheDocument();
    });
  });

  it('removes deleted message, clears quoted preview on replies, and clears replyingTo via Pusher onMessageDeleted', async () => {
    await openConversationBob();

    const replyButtons = screen.getAllByRole('button', { name: 'Reply to message' });
    fireEvent.click(replyButtons[0]);
    expect(screen.getByText('Replying to bob')).toBeInTheDocument();

    expect(typeof capturedOnMessageDeleted).toBe('function');
    act(() => {
      capturedOnMessageDeleted({ conversation_id: 10, message_id: 101 });
    });

    await waitFor(() => {
      expect(document.querySelector('[data-message-id="101"]')).toBeNull();
      expect(screen.queryByText('Replying to bob')).not.toBeInTheDocument();
      expect(screen.getByText('Not yet, checking now.')).toBeInTheDocument();
      expect(screen.queryByText('Have you opened the mail?')).not.toBeInTheDocument();
    });
  });
});
