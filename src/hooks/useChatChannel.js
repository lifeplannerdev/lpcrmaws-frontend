import { useEffect, useRef } from 'react';
import { usePusher } from '../context/PusherContext';
import { acquireChatChannel, releaseChatChannel } from '../utils/chatChannelRefs';

// Call this inside your chat page/component
// onNewMessage: (messageData) => void
// onMessagesDelivered: (data) => void
// onMessagesRead: (data) => void
// onMessageDeleted: (data) => void
export const useChatChannel = (conversationId, onNewMessage, onMessagesDelivered, onMessagesRead, onMessageDeleted, onGroupUpdated) => {
  const { pusher, isReady } = usePusher();
  const channelRef = useRef(null);

  const onNewMessageRef = useRef(onNewMessage);
  const onMessagesDeliveredRef = useRef(onMessagesDelivered);
  const onMessagesReadRef = useRef(onMessagesRead);
  const onMessageDeletedRef = useRef(onMessageDeleted);
  const onGroupUpdatedRef = useRef(onGroupUpdated);

  useEffect(() => {
    onNewMessageRef.current = onNewMessage;
    onMessagesDeliveredRef.current = onMessagesDelivered;
    onMessagesReadRef.current = onMessagesRead;
    onMessageDeletedRef.current = onMessageDeleted;
    onGroupUpdatedRef.current = onGroupUpdated;
  });

  useEffect(() => {
    if (!isReady || !pusher || !conversationId) return;

    const channel = acquireChatChannel(pusher, conversationId);
    channelRef.current = channel;

    const handlers = {
      'new-message': (data) => onNewMessageRef.current?.(data),
      'messages-delivered': (data) => onMessagesDeliveredRef.current?.(data),
      'messages-read': (data) => onMessagesReadRef.current?.(data),
      'message-deleted': (data) => onMessageDeletedRef.current?.(data),
      'group-updated': (data) => onGroupUpdatedRef.current?.(data),
    };
    Object.entries(handlers).forEach(([evt, fn]) => channel.bind(evt, fn));

    return () => {
      Object.entries(handlers).forEach(([evt, fn]) => channel.unbind(evt, fn));
      releaseChatChannel(pusher, conversationId);
    };
  }, [isReady, pusher, conversationId]);
};
