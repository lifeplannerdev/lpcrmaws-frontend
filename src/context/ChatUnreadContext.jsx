import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useAuth } from './AuthContext';
import { useUserChannel } from '../hooks/useUserChannel';
import { usePusher } from './PusherContext';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const ChatUnreadContext = createContext(null);

export const ChatUnreadProvider = ({ children }) => {
  const { user, accessToken, refreshAccessToken } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [conversationsError, setConversationsError] = useState(null);
  const activeConvIdRef = useRef(null);
  const conversationsRef = useRef([]);
  conversationsRef.current = conversations;
  const loadedUserIdRef = useRef(null);
  const { isReady: pusherReady } = usePusher() || {};
  const hasBeenReadyRef = useRef(false);

  const getToken = useCallback(async () => {
    return accessToken || await refreshAccessToken();
  }, [accessToken, refreshAccessToken]);

  const loadConversations = useCallback(async (silent = false) => {
    if (!user?.id) return;
    try {
      if (!silent) setLoadingConversations(true);
      const token = await getToken();
      if (!token) return;
      const res = await fetch(`${API_BASE_URL}/conversations/`, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to load conversations');
      const data = await res.json();
      const list = data.results || data;
      setConversations(Array.isArray(list) ? list : []);
      setConversationsError(null);
    } catch {
      if (!silent) setConversationsError('Could not load conversations.');
    } finally {
      if (!silent) setLoadingConversations(false);
    }
  }, [getToken, user?.id]);

  useEffect(() => {
    if (user?.id) {
      if (loadedUserIdRef.current !== user.id) {
        loadedUserIdRef.current = user.id;
        loadConversations();
      }
    } else {
      loadedUserIdRef.current = null;
      setConversations([]);
      setConversationsError(null);
    }
  }, [user?.id, loadConversations]);

  // After a realtime reconnect, events sent while offline are gone: resync from the server.
  useEffect(() => {
    if (!pusherReady) return;
    if (hasBeenReadyRef.current) loadConversations(true);
    hasBeenReadyRef.current = true;
  }, [pusherReady, loadConversations]);

  const getActiveConvId = useCallback(() => activeConvIdRef.current, []);

  const setActiveConvId = useCallback((convId) => {
    activeConvIdRef.current = convId ?? null;
  }, []);

  const markConversationRead = useCallback((convId) => {
    if (!convId) return;
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unread_count: 0, unread_mention_count: 0 } : c))
    );
  }, []);

  // Clears the badge locally and tells the server, so a reload cannot resurrect it.
  const markConversationReadRemote = useCallback(
    async (convId) => {
      if (!convId) return;
      markConversationRead(convId);
      try {
        const token = await getToken();
        if (!token) return;
        await fetch(`${API_BASE_URL}/read/`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ conversation_id: convId }),
        });
      } catch {
        // next conversations reload re-syncs
      }
    },
    [getToken, markConversationRead]
  );

  const handleIncomingUserChatMessage = useCallback(
    (data) => {
      const targetConvId = data?.conversation_id;
      if (!targetConvId) return;

      const exists = conversationsRef.current.some((c) => c.id === targetConvId);
      if (!exists) {
        loadConversations(true);
        return;
      }

      const isFromMe = data.sender?.id === user?.id;
      const isViewingConv = activeConvIdRef.current === targetConvId;
      const isMentioned =
        !isFromMe &&
        Array.isArray(data.mentions) &&
        data.mentions.some((m) => m?.id === user?.id);

      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === targetConvId);
        if (idx === -1) return prev;

        const existing = prev[idx];
        const nextUnread =
          isFromMe || isViewingConv ? 0 : (existing.unread_count || 0) + 1;
        const nextUnreadMentions =
          isFromMe || isViewingConv
            ? 0
            : (existing.unread_mention_count || 0) + (isMentioned ? 1 : 0);

        const updated = {
          ...existing,
          last_message: data,
          unread_count: nextUnread,
          unread_mention_count: nextUnreadMentions,
        };

        // Move updated conversation to top
        return [updated, ...prev.slice(0, idx), ...prev.slice(idx + 1)];
      });
    },
    [user?.id, loadConversations]
  );

  useUserChannel({
    onNewConversation: () => {
      loadConversations(true);
    },
    onChatMessage: handleIncomingUserChatMessage,
    onChatMessagesRead: (data) => {
      if (data?.user_id === user?.id && data?.conversation_id) {
        markConversationRead(data.conversation_id);
      }
    },
    onGroupUpdated: (data) => {
      const convId = data?.conversation_id;
      if (!convId) return;
      if (Array.isArray(data.removed_user_ids) && data.removed_user_ids.includes(user?.id)) {
        setConversations((prev) => prev.filter((c) => c.id !== convId));
        return;
      }
      if (data.conversation) {
        setConversations((prev) => {
          const exists = prev.some((c) => c.id === convId);
          if (!exists) return [data.conversation, ...prev];
          return prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  name: data.conversation.name,
                  participants: data.conversation.participants,
                }
              : c
          );
        });
      }
    },
  });

  const unreadUsersCount = useMemo(
    () => conversations.filter((c) => (c.unread_count || 0) > 0).length,
    [conversations]
  );

  const totalUnreadMessages = useMemo(
    () => conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0),
    [conversations]
  );

  const value = useMemo(
    () => ({
      conversations,
      setConversations,
      loadingConversations,
      conversationsError,
      loadConversations,
      markConversationRead,
      setActiveConvId,
      getActiveConvId,
      markConversationReadRemote,
      unreadUsersCount,
      totalUnreadMessages,
    }),
    [
      conversations,
      loadingConversations,
      conversationsError,
      loadConversations,
      markConversationRead,
      setActiveConvId,
      getActiveConvId,
      markConversationReadRemote,
      unreadUsersCount,
      totalUnreadMessages,
    ]
  );

  return (
    <ChatUnreadContext.Provider value={value}>
      {children}
    </ChatUnreadContext.Provider>
  );
};

export const useChatUnread = () => {
  return useContext(ChatUnreadContext);
};
