// Reference-counted subscriptions to `private-chat-<id>` so several consumers
// (ChatPage, the floating chat popups) can share one Pusher channel without one
// of them unsubscribing or unbinding the other's handlers.
const counts = new Map();

export function acquireChatChannel(pusher, conversationId) {
  const name = `private-chat-${conversationId}`;
  counts.set(name, (counts.get(name) || 0) + 1);
  return pusher.subscribe(name);
}

export function releaseChatChannel(pusher, conversationId) {
  const name = `private-chat-${conversationId}`;
  const next = (counts.get(name) || 1) - 1;
  if (next <= 0) {
    counts.delete(name);
    pusher.unsubscribe(name);
  } else {
    counts.set(name, next);
  }
}
