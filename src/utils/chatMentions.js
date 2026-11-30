export function getMentionTrigger(text = '', cursorPos = 0) {
  if (typeof text !== 'string') return null;
  const safePos = Math.max(0, Math.min(cursorPos, text.length));
  const beforeCursor = text.slice(0, safePos);
  const match = beforeCursor.match(/(?:^|\s)@([^\s@]*)$/);
  if (!match) return null;

  const query = match[1] || '';
  const atIndex = safePos - query.length - 1;
  return {
    query,
    start: atIndex,
    end: safePos,
  };
}

export function insertMentionToken(text = '', trigger, username = '') {
  if (!trigger || !username) {
    return { nextText: text, nextCursorPos: text.length };
  }
  const before = text.slice(0, trigger.start);
  const after = text.slice(trigger.end);
  const needsSpace = after.length === 0 || !/^\s/.test(after);
  const insertion = `@${username}${needsSpace ? ' ' : ''}`;
  const nextText = `${before}${insertion}${after}`;
  return {
    nextText,
    nextCursorPos: before.length + insertion.length,
  };
}

export function segmentTextWithMentions(text = '', mentions = [], participants = []) {
  if (!text) return [];

  const userByUsername = new Map();
  for (const p of participants || []) {
    if (p?.username) userByUsername.set(p.username.toLowerCase(), p);
  }
  for (const m of mentions || []) {
    if (m?.username) userByUsername.set(m.username.toLowerCase(), m);
  }

  if (userByUsername.size === 0) {
    return [{ type: 'text', value: text }];
  }

  const segments = [];
  const regex = /(^|[\s([{"'])@([A-Za-z0-9_.-]+)/g;
  let lastIndex = 0;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const prefix = match[1] || '';
    const username = match[2];
    const atStart = match.index + prefix.length;
    const tokenEnd = atStart + 1 + username.length;
    const matchedUser = userByUsername.get(username.toLowerCase());

    if (!matchedUser) continue;

    if (atStart > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, atStart) });
    }
    segments.push({
      type: 'mention',
      value: text.slice(atStart, tokenEnd),
      user: matchedUser,
    });
    lastIndex = tokenEnd;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ type: 'text', value: text }];
}

export function extractMentionedIdsFromText(text = '', participants = [], currentUserId = null, explicitIds = []) {
  if (!text) return [];
  const lowerText = text.toLowerCase();
  const explicitSet = new Set(explicitIds || []);
  const ids = new Set();

  for (const p of participants || []) {
    if (!p?.id || p.id === currentUserId || p.is_active === false) continue;
    const uname = p.username ? `@${p.username.toLowerCase()}` : null;
    if ((uname && lowerText.includes(uname)) || explicitSet.has(p.id)) {
      if (uname && lowerText.includes(uname)) {
        ids.add(p.id);
      }
    }
  }
  return Array.from(ids);
}
