import React from 'react';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import ChatPopupHost from '../Components/chat/ChatPopupHost';
import { getAckStatus } from '../utils/chatDisplay';
import { mergeMessage } from '../hooks/useChatPopups';
import {
  openNotificationSettings,
  reloadChatNotifySettings,
  setChatNotifySetting,
} from '../utils/chatNotifySettings';

let userCb = {};
let chatHandlers = {};
const markRemote = vi.fn();
const activeConv = { id: null };

const fakeChannel = {
  bind: (evt, fn) => { chatHandlers[evt] = fn; },
  unbind: (evt) => { delete chatHandlers[evt]; },
};
const fakePusher = { subscribe: () => fakeChannel, unsubscribe: vi.fn() };

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 1, username: 'alice' },
    accessToken: 'tok',
    refreshAccessToken: vi.fn().mockResolvedValue('tok'),
  }),
}));
vi.mock('../context/PusherContext', () => ({
  usePusher: () => ({ pusher: fakePusher, isReady: true }),
}));
vi.mock('../hooks/useUserChannel', () => ({
  useUserChannel: (cb = {}) => { userCb = { ...userCb, ...cb }; },
}));
vi.mock('react-hot-toast', () => ({
  default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }),
}));
vi.mock('../context/ChatUnreadContext', () => ({
  useChatUnread: () => ({
    conversations: [
      { id: 30, type: 'GROUP', name: 'MEDIA TEAM', participants: [{ id: 1 }, { id: 2 }, { id: 3 }] },
    ],
    getActiveConvId: () => activeConv.id,
    markConversationReadRemote: markRemote,
    setConversations: vi.fn(),
  }),
}));

const incoming = (over = {}) => ({
  id: 900,
  conversation_id: 30,
  text: 'Good',
  sender: { id: 2, username: 'bob', full_name: 'Bob Stone' },
  created_at: new Date().toISOString(),
  delivered_to: [],
  read_by: [],
  ...over,
});

const renderHost = () =>
  render(
    <MemoryRouter>
      <ChatPopupHost />
    </MemoryRouter>
  );

const deliver = (msg) => act(async () => { userCb.onChatMessage(msg); });
const reveal = async () => {
  fireEvent.click(await screen.findByRole('button', { name: /View and reply to Bob Stone/ }));
};

const notifications = [];
class FakeNotification {
  constructor(title, opts) {
    notifications.push({ title, opts });
  }
  close() {}
}
FakeNotification.permission = 'granted';

const memoryStorage = () => {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
};

beforeEach(() => {
  vi.stubGlobal('localStorage', memoryStorage());
  reloadChatNotifySettings();
  notifications.length = 0;
  vi.stubGlobal('Notification', FakeNotification);
  userCb = {};
  chatHandlers = {};
  markRemote.mockClear();
  activeConv.id = null;
  localStorage.clear();
  globalThis.fetch = vi.fn(async (url, opts = {}) => {
    if (String(url).endsWith('/send/')) {
      const fd = opts.body;
      return {
        ok: true,
        json: async () => ({
          id: 901,
          client_id: fd.get('client_id'),
          conversation_id: 30,
          text: fd.get('text'),
          sender: { id: 1, username: 'alice' },
          created_at: new Date().toISOString(),
          delivered_to: [],
          read_by: [],
        }),
      };
    }
    return { ok: true, json: async () => [] };
  });
});

describe('chat popups', () => {
  it('shows only the sender in the popup, and the eye reveals the conversation', async () => {
    renderHost();
    await deliver(incoming());
    expect(await screen.findByRole('alert', { name: /New message from Bob Stone/ })).toBeTruthy();
    expect(screen.getByText(/in MEDIA TEAM/)).toBeTruthy();
    expect(screen.queryByText('Good')).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();

    await reveal();
    expect(await screen.findByRole('dialog', { name: /MEDIA TEAM/ })).toBeTruthy();
    expect(screen.getByText('Good')).toBeTruthy();

    fireEvent.click(screen.getByTitle('Hide the conversation'));
    expect(screen.queryByText('Good')).toBeNull();
  });

  it('shows message text in the card only when the preview setting is on', async () => {
    setChatNotifySetting('preview', true);
    renderHost();
    await deliver(incoming());
    expect(await screen.findByText(/· Good/)).toBeTruthy();
  });

  it('sends a native desktop notification with the sender only, plus the on-page popup', async () => {
    renderHost();
    await deliver(incoming());
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(notifications).toHaveLength(1);
    expect(notifications[0].title).toBe('Bob Stone · MEDIA TEAM');
    expect(notifications[0].opts.body).not.toContain('Good');
  });

  it('includes message text in the desktop notification only when preview is on', async () => {
    setChatNotifySetting('preview', true);
    renderHost();
    await deliver(incoming());
    expect(notifications[0].opts.body).toBe('Good');
  });

  it('respects the popups and desktop switches independently', async () => {
    setChatNotifySetting('popups', false);
    renderHost();
    await deliver(incoming());
    expect(screen.queryByRole('alert')).toBeNull();
    expect(notifications).toHaveLength(1);

    setChatNotifySetting('popups', true);
    setChatNotifySetting('desktop', false);
    await deliver(incoming({ id: 950 }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(notifications).toHaveLength(1);
  });

  it('does not pop up for my own messages or for the conversation open in Chat', async () => {
    renderHost();
    await deliver(incoming({ sender: { id: 1, username: 'alice' } }));
    expect(screen.queryByRole('dialog')).toBeNull();
    activeConv.id = 30;
    await deliver(incoming({ id: 901 }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('acknowledges delivery to the sender for every incoming message', async () => {
    renderHost();
    await deliver(incoming());
    expect(globalThis.fetch.mock.calls.some(([u]) => String(u).endsWith('/delivered/'))).toBe(true);
  });

  it('replies inline, marks the chat read, and shows sent → delivered → read ticks', async () => {
    renderHost();
    await deliver(incoming());
    await reveal();
    const input = await screen.findByLabelText(/Reply to MEDIA TEAM/);
    fireEvent.change(input, { target: { value: 'On it' } });
    fireEvent.submit(input.closest('form'));

    await waitFor(() => expect(screen.getByText('On it')).toBeTruthy());
    await waitFor(() => expect(screen.getByLabelText('Sent')).toBeTruthy());
    expect(markRemote).toHaveBeenCalledWith(30);

    await act(async () => { chatHandlers['messages-delivered']({ conversation_id: 30, user_id: 2, message_ids: [901] }); });
    expect(screen.getByLabelText('Delivered')).toBeTruthy();
    await act(async () => { chatHandlers['messages-read']({ conversation_id: 30, user_id: 2, message_ids: [901] }); });
    expect(screen.getByLabelText('Read')).toBeTruthy();
  });

  it('marks the conversation read when the reply box is focused, not on arrival', async () => {
    renderHost();
    await deliver(incoming());
    expect(markRemote).not.toHaveBeenCalled();
    await reveal();
    expect(markRemote).not.toHaveBeenCalled();
    fireEvent.focus(await screen.findByLabelText(/Reply to MEDIA TEAM/));
    expect(markRemote).toHaveBeenCalledWith(30);
  });

  it('turns into a bubble with an unread count, keeps receiving, and expands to a live panel', async () => {
    renderHost();
    await deliver(incoming());
    fireEvent.click(await screen.findByTitle('Turn into a floating bubble'));
    expect(screen.queryByText('Good')).toBeNull(); // bubble never leaks message text

    const bubble = await screen.findByRole('button', { name: /Chat with MEDIA TEAM, 1 unread/ });
    expect(screen.queryByRole('dialog')).toBeNull();

    await deliver(incoming({ id: 902, text: 'Second one' }));
    expect(await screen.findByRole('button', { name: /2 unread/ })).toBeTruthy();

    fireEvent.pointerDown(bubble, { pointerId: 1, clientX: 10, clientY: 10, button: 0 });
    fireEvent.pointerUp(bubble, { pointerId: 1, clientX: 10, clientY: 10 });
    expect(await screen.findByRole('dialog', { name: /MEDIA TEAM/ })).toBeTruthy();
    expect(screen.getByText('Second one')).toBeTruthy();
  });

  it('drags the bubble without opening it and remembers where it was dropped', async () => {
    renderHost();
    await deliver(incoming());
    fireEvent.click(await screen.findByTitle('Turn into a floating bubble'));
    const bubble = await screen.findByRole('button', { name: /Chat with MEDIA TEAM/ });

    fireEvent.pointerDown(bubble, { pointerId: 1, clientX: 900, clientY: 600, button: 0 });
    fireEvent.pointerMove(bubble, { pointerId: 1, clientX: 100, clientY: 300 });
    fireEvent.pointerUp(bubble, { pointerId: 1, clientX: 100, clientY: 300 });

    expect(screen.queryByRole('dialog')).toBeNull();
    const saved = JSON.parse(localStorage.getItem('lp_chat_bubble_pos_30'));
    expect(saved.x).toBe(12); // snapped to the left edge
  });

  it('hides popups for an hour when muted', async () => {
    renderHost();
    await deliver(incoming());
    fireEvent.click(await screen.findByTitle('Hide chat popups for 1 hour'));
    expect(screen.queryByRole('alert')).toBeNull();
    await deliver(incoming({ id: 903 }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(notifications).toHaveLength(1); // only the first, before muting
  });

  it('lets the user undo an accidental mute from the settings dialog', async () => {
    renderHost();
    await deliver(incoming());
    fireEvent.click(await screen.findByTitle('Hide chat popups for 1 hour'));
    act(() => openNotificationSettings());
    expect(await screen.findByText(/Chat notifications are paused until/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Resume now' }));
    expect(screen.queryByText(/Chat notifications are paused/)).toBeNull();
    expect(localStorage.getItem('lp_chat_popups_mute_until')).toBeNull();

    await deliver(incoming({ id: 960 }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });

  it('can resume snoozed follow-up call alerts from the settings dialog', async () => {
    localStorage.setItem('lp_followups_snooze_until', String(Date.now() + 15 * 60000));
    reloadChatNotifySettings();
    const resumed = vi.fn();
    window.addEventListener('lp:followups-resume', resumed);
    renderHost();
    act(() => openNotificationSettings());
    expect(await screen.findByText(/Follow-up call alerts are snoozed until/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resume now' }));
    expect(localStorage.getItem('lp_followups_snooze_until')).toBeNull();
    expect(resumed).toHaveBeenCalledTimes(1);
    window.removeEventListener('lp:followups-resume', resumed);
  });
});

describe('chat popup helpers', () => {
  it('derives sender-side ack status ignoring my own id', () => {
    expect(getAckStatus({ status: 'sending' }, 1)).toBe('sending');
    expect(getAckStatus({ delivered_to: [], read_by: [] }, 1)).toBe('sent');
    expect(getAckStatus({ delivered_to: [1], read_by: [1] }, 1)).toBe('sent');
    expect(getAckStatus({ delivered_to: [2], read_by: [] }, 1)).toBe('delivered');
    expect(getAckStatus({ delivered_to: [2], read_by: [2] }, 1)).toBe('read');
  });

  it('merges by id or client_id without duplicating', () => {
    let list = mergeMessage([], { id: 'c1', client_id: 'c1', status: 'sending' });
    list = mergeMessage(list, { id: 5, client_id: 'c1' });
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe(5);
    expect(list[0].status).toBeUndefined();
    list = mergeMessage(list, { id: 5, client_id: null });
    expect(list).toHaveLength(1);
  });
});
