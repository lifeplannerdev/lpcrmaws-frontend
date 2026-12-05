export function getUserDisplayName(u) {
  if (!u) return 'Unknown';
  const full = (u.full_name || `${u.first_name || ''} ${u.last_name || ''}`).trim();
  return full || u.username || 'Unknown';
}

export function getInitials(name = '') {
  return name.split(' ').filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
}

export function getConversationName(conv, currentUser) {
  if (!conv) return 'Chat';
  if (conv.type === 'GROUP') return conv.name || 'Group';
  const other = conv.participants?.find((p) => p.id !== currentUser?.id);
  return getUserDisplayName(other);
}

export function getMessagePreview(msg) {
  if (msg?.text?.trim()) return msg.text.trim();
  if (msg?.file) return '📎 Attachment';
  return 'Message';
}

// sending | failed | sent | delivered | read, as seen by the sender.
export function getAckStatus(msg, myId) {
  if (msg.status === 'sending' || msg.status === 'failed') return msg.status;
  const others = (arr) => (arr || []).filter((id) => id !== myId);
  if (others(msg.read_by).length > 0) return 'read';
  if (others(msg.delivered_to).length > 0) return 'delivered';
  return 'sent';
}

// Short soft two-note blip for incoming chat messages.
export function playMessageTone() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [[880, 0], [1318.5, 0.09]].forEach(([freq, delay]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0, now + delay);
      gain.gain.linearRampToValueAtTime(0.16, now + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.25);
    });
    setTimeout(() => ctx.close?.(), 800);
  } catch {
    // autoplay restrictions
  }
}
