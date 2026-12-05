import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useChatUnread } from '../context/ChatUnreadContext';
import { usePusher } from '../context/PusherContext';
import { useUserChannel } from './useUserChannel';
import { acquireChatChannel, releaseChatChannel } from '../utils/chatChannelRefs';
import {
  getConversationName,
  getMessagePreview,
  getUserDisplayName,
  playMessageTone,
} from '../utils/chatDisplay';
import {
  getChatNotifySettings,
  isChatMuted,
  muteChatFor,
  useChatNotifySettings,
} from '../utils/chatNotifySettings';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const MAX_THREADS = 4;
export const MAX_MSGS = 30;

function normalize(data) {
  return {
    id: data.id,
    client_id: data.client_id || null,
    text: data.text || null,
    file: data.file || null,
    sender: data.sender || null,
    created_at: data.created_at || new Date().toISOString(),
    reply_to: data.reply_to || null,
    delivered_to: data.delivered_to || [],
    read_by: data.read_by || [],
  };
}

// Insert or update by id / client_id, capped to the newest MAX_MSGS.
export function mergeMessage(list, msg) {
  const idx = list.findIndex(
    (m) => m.id === msg.id || (msg.client_id && m.client_id === msg.client_id)
  );
  const next =
    idx === -1 ? [...list, msg] : list.map((m, i) => (i === idx ? { ...m, ...msg, status: undefined } : m));
  return next.slice(-MAX_MSGS);
}

function addUnique(arr = [], id) {
  return arr.includes(id) ? arr : [...arr, id];
}

export function useChatPopups({ onOpenFullChat } = {}) {
  const { user, accessToken, refreshAccessToken } = useAuth();
  const chatCtx = useChatUnread();
  const { pusher, isReady } = usePusher() || {};

  const [threads, setThreads] = useState({});
  const threadsRef = useRef(threads);
  threadsRef.current = threads;
  const openSeqRef = useRef(0);

  const settings = useChatNotifySettings();
  const openFullRef = useRef(null);

  const getToken = useCallback(
    async () => accessToken || (await refreshAccessToken?.()),
    [accessToken, refreshAccessToken]
  );

  const post = useCallback(
    async (path, body) => {
      try {
        const token = await getToken();
        if (!token) return null;
        return await fetch(`${API_BASE_URL}${path}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify(body),
        });
      } catch {
        return null;
      }
    },
    [getToken]
  );

  const patchThread = useCallback((convId, fn) => {
    setThreads((prev) => (prev[convId] ? { ...prev, [convId]: fn(prev[convId]) } : prev));
  }, []);

  const loadHistory = useCallback(
    async (convId) => {
      try {
        const token = await getToken();
        if (!token) return;
        const res = await fetch(`${API_BASE_URL}/messages/${convId}/`, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          credentials: 'include',
        });
        if (!res.ok) return;
        const data = await res.json();
        const list = (data.results || data).slice(-MAX_MSGS).map(normalize);
        patchThread(convId, (t) => {
          // history first, then anything newer that arrived live while loading
          let merged = list;
          t.msgs.forEach((m) => {
            merged = mergeMessage(merged, m);
          });
          return { ...t, msgs: merged, loaded: true };
        });
      } catch {
        // history is a nicety; live messages still work
      }
    },
    [getToken, patchThread]
  );

  const markRead = useCallback(
    (convId) => {
      patchThread(convId, (t) => ({ ...t, unseen: 0 }));
      chatCtx?.markConversationReadRemote?.(convId);
    },
    [chatCtx, patchThread]
  );

  // ── Incoming realtime messages (private-user-<id> → chat.new_message) ──
  const handleIncoming = useCallback(
    (data) => {
      const convId = data?.conversation_id;
      if (!convId || data.id == null) return;
      const msg = normalize(data);
      const fromMe = data.sender?.id === user?.id;

      // My own message (sent from the chat page / another tab): keep an open thread in sync.
      if (fromMe) {
        patchThread(convId, (t) => ({ ...t, msgs: mergeMessage(t.msgs, msg) }));
        return;
      }

      // Tell the sender it reached this device (real-time "delivered" tick).
      post('/delivered/', { conversation_id: convId });

      // The full chat page already shows this conversation.
      if (chatCtx?.getActiveConvId?.() === convId) return;

      const prefs = getChatNotifySettings();
      const existing = threadsRef.current[convId];
      if (isChatMuted(prefs)) {
        if (existing) patchThread(convId, (t) => ({ ...t, msgs: mergeMessage(t.msgs, msg) }));
        return;
      }

      // Native desktop notification, in addition to the on-page popup.
      // Only the sender is shown unless the user opted in to message text.
      if (
        prefs.desktop &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        try {
          const conv = chatCtx?.conversations?.find((c) => c.id === convId);
          const senderName = getUserDisplayName(data.sender);
          const n = new Notification(
            conv?.type === 'GROUP' ? `${senderName} · ${getConversationName(conv, user)}` : senderName,
            {
              body: prefs.preview ? getMessagePreview(msg) : 'Sent you a new message',
              icon: '/favicon.ico',
              tag: `chat-${convId}`,
              renotify: true,
            }
          );
          n.onclick = () => {
            window.focus();
            n.close();
            openFullRef.current?.(convId);
          };
        } catch {
          // ignore
        }
      }

      if (prefs.sound && (prefs.popups || prefs.desktop)) playMessageTone();
      if (!prefs.popups) return;

      const engaged = !!existing?.engaged;
      setThreads((prev) => {
        const t = prev[convId];
        let next = { ...prev };
        if (!t) {
          if (Object.keys(next).length >= MAX_THREADS) {
            const oldest = Object.values(next).sort((a, b) => a.openedAt - b.openedAt)[0];
            delete next[oldest.convId];
          }
          openSeqRef.current += 1;
          next[convId] = {
            convId,
            msgs: [msg],
            minimized: false,
            revealed: false,
            unseen: 1,
            pulse: 1,
            engaged: false,
            loaded: false,
            openedAt: openSeqRef.current,
            fallbackName: getUserDisplayName(data.sender),
            lastIncoming: msg,
          };
        } else {
          next[convId] = {
            ...t,
            msgs: mergeMessage(t.msgs, msg),
            unseen: engaged ? 0 : t.unseen + 1,
            pulse: t.pulse + 1,
            lastIncoming: msg,
          };
        }
        return next;
      });

      if (!existing) loadHistory(convId);
      if (engaged) chatCtx?.markConversationReadRemote?.(convId);
    },
    [chatCtx, loadHistory, patchThread, post, user]
  );

  useUserChannel({ onChatMessage: handleIncoming });

  // ── Delivery / read acknowledgements for open threads (private-chat-<id>) ──
  const convIdsKey = Object.keys(threads).sort().join(',');
  useEffect(() => {
    if (!isReady || !pusher || !convIdsKey) return undefined;
    const ids = convIdsKey.split(',');
    const cleanups = ids.map((convId) => {
      const channel = acquireChatChannel(pusher, convId);
      const onDelivered = (d) =>
        patchThread(convId, (t) => ({
          ...t,
          msgs: t.msgs.map((m) =>
            (d.message_ids || []).includes(m.id)
              ? { ...m, delivered_to: addUnique(m.delivered_to, d.user_id) }
              : m
          ),
        }));
      const onRead = (d) =>
        patchThread(convId, (t) => ({
          ...t,
          msgs: t.msgs.map((m) =>
            (d.message_ids || []).includes(m.id)
              ? {
                  ...m,
                  delivered_to: addUnique(m.delivered_to, d.user_id),
                  read_by: addUnique(m.read_by, d.user_id),
                }
              : m
          ),
        }));
      const onDeleted = (d) =>
        patchThread(convId, (t) => ({ ...t, msgs: t.msgs.filter((m) => m.id !== d.message_id) }));
      channel.bind('messages-delivered', onDelivered);
      channel.bind('messages-read', onRead);
      channel.bind('message-deleted', onDeleted);
      return () => {
        channel.unbind('messages-delivered', onDelivered);
        channel.unbind('messages-read', onRead);
        channel.unbind('message-deleted', onDeleted);
        releaseChatChannel(pusher, convId);
      };
    });
    return () => cleanups.forEach((fn) => fn());
  }, [isReady, pusher, convIdsKey, patchThread]);

  // ── Actions ──
  const sendReply = useCallback(
    async (convId, rawText) => {
      const text = (rawText || '').trim();
      if (!text || !user?.id) return;
      const clientId = `popup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const optimistic = {
        id: clientId,
        client_id: clientId,
        text,
        file: null,
        sender: { id: user.id, username: user.username, full_name: getUserDisplayName(user) },
        created_at: new Date().toISOString(),
        status: 'sending',
        delivered_to: [],
        read_by: [],
      };
      patchThread(convId, (t) => ({ ...t, msgs: mergeMessage(t.msgs, optimistic), unseen: 0 }));
      try {
        const token = await getToken();
        if (!token) throw new Error('no token');
        const fd = new FormData();
        fd.append('conversation_id', convId);
        fd.append('client_id', clientId);
        fd.append('text', text);
        const res = await fetch(`${API_BASE_URL}/send/`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
          body: fd,
        });
        if (!res.ok) throw new Error('send failed');
        const real = normalize(await res.json());
        patchThread(convId, (t) => ({
          ...t,
          msgs: mergeMessage(t.msgs, { ...real, client_id: real.client_id || clientId }),
        }));
        // Replying means the conversation has been seen.
        chatCtx?.markConversationReadRemote?.(convId);
        chatCtx?.setConversations?.((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, last_message: real } : c))
        );
      } catch {
        patchThread(convId, (t) => ({
          ...t,
          msgs: t.msgs.map((m) => (m.client_id === clientId ? { ...m, status: 'failed' } : m)),
        }));
      }
    },
    [chatCtx, getToken, patchThread, user]
  );

  const retryReply = useCallback(
    (convId, clientId) => {
      const t = threadsRef.current[convId];
      const failed = t?.msgs.find((m) => m.client_id === clientId);
      if (!failed) return;
      patchThread(convId, (th) => ({ ...th, msgs: th.msgs.filter((m) => m.client_id !== clientId) }));
      sendReply(convId, failed.text);
    },
    [patchThread, sendReply]
  );

  const setMinimized = useCallback(
    (convId, minimized) => patchThread(convId, (t) => ({ ...t, minimized })),
    [patchThread]
  );

  // Focusing the reply box means the user is looking at the thread: acknowledge it.
  const setEngaged = useCallback(
    (convId, engaged) => {
      patchThread(convId, (t) => ({ ...t, engaged }));
      if (engaged) markRead(convId);
    },
    [markRead, patchThread]
  );

  const dismiss = useCallback((convId) => {
    setThreads((prev) => {
      if (!prev[convId]) return prev;
      const next = { ...prev };
      delete next[convId];
      return next;
    });
  }, []);

  const openFullChat = useCallback(
    (convId) => {
      markRead(convId);
      dismiss(convId);
      onOpenFullChat?.(convId);
    },
    [dismiss, markRead, onOpenFullChat]
  );

  const muteFor = useCallback((minutes) => {
    muteChatFor(minutes);
    setThreads({});
  }, []);

  // The eye button: reveal (or hide again) the conversation inside the popup.
  const setRevealed = useCallback(
    (convId, revealed) => patchThread(convId, (t) => ({ ...t, revealed, minimized: false })),
    [patchThread]
  );

  openFullRef.current = openFullChat;

  const list = useMemo(
    () => Object.values(threads).sort((a, b) => a.openedAt - b.openedAt),
    [threads]
  );

  return {
    threads: list,
    settings,
    setRevealed,
    sendReply,
    retryReply,
    setMinimized,
    setEngaged,
    dismiss,
    openFullChat,
    muteFor,
  };
}
