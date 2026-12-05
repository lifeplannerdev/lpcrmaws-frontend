import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BellOff,
  Check,
  CheckCheck,
  Eye,
  EyeOff,
  ExternalLink,
  Loader2,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  Send,
  Settings,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { useChatUnread } from '../../context/ChatUnreadContext';
import { useChatPopups } from '../../hooks/useChatPopups';
import NotificationSettingsDialog from './NotificationSettingsDialog';
import { openNotificationSettings, resumeChat } from '../../utils/chatNotifySettings';
import {
  getAckStatus,
  getConversationName,
  getInitials,
  getMessagePreview,
  getUserDisplayName,
} from '../../utils/chatDisplay';

// Keyframes are scoped here; the stack also steps above the overdue follow-up card when it shows.
const CSS = `
@keyframes lpChatPop{from{opacity:0;transform:translateY(18px) scale(.96)}to{opacity:1;transform:none}}
@keyframes lpChatMsg{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@keyframes lpChatRing{0%{opacity:.7;transform:scale(1)}100%{opacity:0;transform:scale(1.9)}}
@keyframes lpChatPeek{from{opacity:0;transform:translateX(var(--peek-from,8px)) scale(.95)}to{opacity:1;transform:none}}
.lp-chat-pop{animation:lpChatPop .28s cubic-bezier(.2,.9,.3,1.2) both}
.lp-chat-msg{animation:lpChatMsg .2s ease-out both}
.lp-chat-ring{animation:lpChatRing 1s ease-out 1}
.lp-chat-peek{animation:lpChatPeek .22s ease-out both}
body[data-followup-card] .lp-chat-stack{bottom:19.5rem}
@media (prefers-reduced-motion:reduce){.lp-chat-pop,.lp-chat-msg,.lp-chat-ring,.lp-chat-peek{animation:none}}
`;

const BUBBLE = 56;
const PANEL_W = 336;
const PANEL_H = 440;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

// ─── Ack ticks ────────────────────────────────────────────────────────────────
function AckMark({ status, onRetry }) {
  if (status === 'sending')
    return (
      <span className="inline-flex items-center gap-1 text-[10px] text-indigo-200" aria-label="Sending">
        <Loader2 className="w-3 h-3 animate-spin" /> Sending
      </span>
    );
  if (status === 'failed')
    return (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-200 hover:text-white underline"
      >
        <AlertCircle className="w-3 h-3" /> Failed · Retry
      </button>
    );
  if (status === 'read')
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] text-sky-200" aria-label="Read">
        <CheckCheck className="w-3.5 h-3.5 text-sky-300" /> Read
      </span>
    );
  if (status === 'delivered')
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] text-indigo-200" aria-label="Delivered">
        <CheckCheck className="w-3.5 h-3.5" /> Delivered
      </span>
    );
  return (
    <span className="inline-flex items-center gap-0.5 text-[10px] text-indigo-200" aria-label="Sent">
      <Check className="w-3.5 h-3.5" /> Sent
    </span>
  );
}

// ─── Thread (used by the popup card and the bubble panel) ─────────────────────
function ThreadView({
  thread,
  name,
  isGroup,
  myId,
  variant,
  onMute,
  onHide,
  onMinimize,
  onRestore,
  onClose,
  onOpenFull,
  onSend,
  onRetry,
  onEngage,
}) {
  const [draft, setDraft] = useState('');
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const isPanel = variant === 'panel';

  const lastMsg = thread.msgs[thread.msgs.length - 1];
  const lastKey = `${thread.msgs.length}:${lastMsg?.status || ''}`;
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastKey]);

  const submit = () => {
    if (!draft.trim()) return;
    onSend(draft);
    setDraft('');
    inputRef.current?.focus();
  };

  const iconBtn = 'p-1.5 rounded-md hover:bg-white/20 transition-colors text-white';

  return (
    <div
      role="dialog"
      aria-label={`Chat with ${name}`}
      className="bg-white rounded-2xl border border-indigo-200 ring-2 ring-indigo-400/15 shadow-2xl overflow-hidden flex flex-col"
      style={isPanel ? { height: PANEL_H, maxHeight: '80vh' } : undefined}
    >
      <div className="px-3 py-2.5 flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 text-white">
        <div className="relative w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-[11px] font-bold shrink-0">
          {isGroup ? <Users className="w-4 h-4" /> : getInitials(name)}
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-indigo-600" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-tight truncate">{name}</p>
          <p className="text-[10px] uppercase tracking-wider text-indigo-100">
            {thread.unseen > 0 ? `${thread.unseen} new message${thread.unseen > 1 ? 's' : ''}` : 'Live chat'}
          </p>
        </div>
        <button type="button" onClick={openNotificationSettings} className={iconBtn} title="Notification settings">
          <Settings className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={onMute} className={iconBtn} title="Hide chat popups for 1 hour">
          <BellOff className="w-3.5 h-3.5" />
        </button>
        {isPanel ? (
          <>
            <button type="button" onClick={onRestore} className={iconBtn} title="Back to popup card">
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={onMinimize} className={iconBtn} title="Collapse to bubble">
              <Minus className="w-4 h-4" />
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onHide} className={iconBtn} title="Hide the conversation">
              <EyeOff className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={onMinimize} className={iconBtn} title="Turn into a floating bubble">
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
        <button type="button" onClick={onOpenFull} className={iconBtn} title="Open in Chat">
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={onClose} className={iconBtn} title="Dismiss">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-3 py-3 space-y-2 bg-slate-50"
        style={isPanel ? undefined : { maxHeight: 220, minHeight: 72 }}
        aria-live="polite"
      >
        {thread.msgs.map((m) => {
          const mine = m.sender?.id === myId;
          const status = mine ? getAckStatus(m, myId) : null;
          return (
            <div key={m.client_id || m.id} className={`lp-chat-msg flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-[13px] leading-snug break-words ${
                  mine
                    ? 'bg-indigo-600 text-white rounded-br-md'
                    : 'bg-white text-slate-800 border border-slate-200 rounded-bl-md'
                }`}
              >
                {!mine && isGroup && (
                  <p className="text-[10px] font-semibold text-indigo-500 mb-0.5">{getUserDisplayName(m.sender)}</p>
                )}
                <span>{getMessagePreview(m)}</span>
                <div className={`mt-0.5 flex items-center gap-2 text-[10px] ${mine ? 'justify-end' : 'text-slate-400'}`}>
                  <span className={mine ? 'text-indigo-200' : ''}>
                    {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {mine && <AckMark status={status} onRetry={() => onRetry(m.client_id)} />}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <form
        className="p-2 bg-white border-t border-slate-100 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          ref={inputRef}
          autoFocus={isPanel}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => onEngage(true)}
          onBlur={() => onEngage(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && isPanel) onMinimize();
          }}
          placeholder="Reply…"
          aria-label={`Reply to ${name}`}
          className="flex-1 min-w-0 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="w-9 h-9 rounded-full bg-indigo-600 text-white flex items-center justify-center disabled:opacity-40 hover:bg-indigo-700 transition-colors"
          aria-label="Send reply"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}

// ─── Sender-only card: no message text until the user clicks the eye ─────────
function CollapsedCard({ thread, name, isGroup, showPreview, onReveal, onMinimize, onClose, onMute }) {
  const last = thread.lastIncoming || thread.msgs[thread.msgs.length - 1];
  const sender = getUserDisplayName(last?.sender) || name;
  const iconBtn = 'p-1.5 rounded-md hover:bg-white/20 transition-colors text-white';
  const count = thread.unseen || 1;
  return (
    <div
      role="alert"
      aria-label={`New message from ${sender}`}
      className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white rounded-2xl shadow-2xl ring-2 ring-indigo-400/20 px-3 py-2.5 flex items-center gap-2.5"
    >
      <div className="relative w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-[11px] font-bold shrink-0">
        {getInitials(sender) || <MessageCircle className="w-4 h-4" />}
        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-indigo-600" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold leading-tight truncate">{sender}</p>
        <p className="text-[11px] text-indigo-100 truncate">
          {isGroup ? `in ${name} · ` : ''}
          {showPreview && last ? getMessagePreview(last) : `${count} new message${count > 1 ? 's' : ''}`}
        </p>
      </div>
      <button type="button" onClick={onReveal} className="p-2 rounded-lg bg-white/20 hover:bg-white/30 transition-colors" title="View and reply" aria-label={`View and reply to ${sender}`}>
        <Eye className="w-4 h-4" />
      </button>
      <button type="button" onClick={onMute} className={iconBtn} title="Hide chat popups for 1 hour">
        <BellOff className="w-3.5 h-3.5" />
      </button>
      <button type="button" onClick={onMinimize} className={iconBtn} title="Turn into a floating bubble">
        <Minimize2 className="w-3.5 h-3.5" />
      </button>
      <button type="button" onClick={onClose} className={iconBtn} title="Dismiss">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

// ─── Draggable bubble (with peek preview and expandable live panel) ───────────
function DraggableBubble({ thread, index, name, isGroup, showPreview, panelOpen, onToggle, children }) {
  const storageKey = `lp_chat_bubble_pos_${thread.convId}`;
  const [pos, setPos] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) return saved;
    } catch {
      /* default */
    }
    return {
      x: window.innerWidth - BUBBLE - 16,
      y: window.innerHeight - BUBBLE - 24 - index * (BUBBLE + 12),
    };
  });
  const [dragging, setDragging] = useState(false);
  const [peek, setPeek] = useState(null);
  const drag = useRef(null);

  const keepInView = useCallback((p) => ({
    x: clamp(p.x, 8, window.innerWidth - BUBBLE - 8),
    y: clamp(p.y, 8, window.innerHeight - BUBBLE - 8),
  }), []);

  useEffect(() => {
    const onResize = () => setPos((p) => keepInView(p));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [keepInView]);

  // Show the newest incoming message next to a collapsed bubble for a few seconds.
  const lastId = thread.lastIncoming?.id;
  useEffect(() => {
    if (!lastId || panelOpen) {
      setPeek(null);
      return undefined;
    }
    setPeek(thread.lastIncoming);
    const t = setTimeout(() => setPeek(null), 4500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId, panelOpen]);

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
    }
    setPos(keepInView({ x: d.ox + dx, y: d.oy + dy }));
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    drag.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (!d) return;
    if (!d.moved) {
      onToggle();
      return;
    }
    setDragging(false);
    // snap to the nearest side edge, keep vertical position
    setPos((p) => {
      const snapped = keepInView({
        x: p.x + BUBBLE / 2 < window.innerWidth / 2 ? 12 : window.innerWidth - BUBBLE - 12,
        y: p.y,
      });
      localStorage.setItem(storageKey, JSON.stringify(snapped));
      return snapped;
    });
  };

  const onRight = pos.x + BUBBLE / 2 > window.innerWidth / 2;
  const narrow = window.innerWidth < 640;
  const panelTop = pos.y - PANEL_H + BUBBLE < 8;
  const sideStyle = onRight ? { right: BUBBLE + 12 } : { left: BUBBLE + 12 };

  return (
    <div
      className="fixed z-[9992] touch-none select-none"
      style={{
        left: pos.x,
        top: pos.y,
        width: BUBBLE,
        height: BUBBLE,
        transition: dragging ? 'none' : 'left .28s cubic-bezier(.2,.9,.3,1.1), top .28s ease',
      }}
    >
      <button
        type="button"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggle();
          }
        }}
        aria-label={`Chat with ${name}${thread.unseen ? `, ${thread.unseen} unread` : ''}. Drag to move.`}
        aria-expanded={panelOpen}
        className={`relative w-full h-full rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-bold text-sm shadow-xl ring-4 ring-white flex items-center justify-center ${
          dragging ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-105'
        } transition-transform`}
      >
        {thread.pulse > 0 && !panelOpen && (
          <span key={thread.pulse} className="lp-chat-ring absolute inset-0 rounded-full bg-indigo-400" />
        )}
        <span className="relative">{isGroup ? <Users className="w-5 h-5" /> : getInitials(name) || <MessageCircle className="w-5 h-5" />}</span>
        {thread.unseen > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center ring-2 ring-white">
            {thread.unseen > 9 ? '9+' : thread.unseen}
          </span>
        )}
      </button>

      {peek && !panelOpen && !dragging && (
        <div
          className="lp-chat-peek absolute top-1/2 -translate-y-1/2 w-56 max-w-[60vw] pointer-events-none"
          style={{ ...sideStyle, '--peek-from': onRight ? '8px' : '-8px' }}
        >
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 px-3 py-2">
            <p className="text-[11px] font-bold text-indigo-600 truncate">{getUserDisplayName(peek.sender)}</p>
            <p className="text-xs text-slate-700 line-clamp-2 break-words">{showPreview ? getMessagePreview(peek) : 'New message'}</p>
          </div>
        </div>
      )}

      {panelOpen && (
        <div
          className="lp-chat-pop"
          style={
            narrow
              ? { position: 'fixed', left: 8, right: 8, bottom: 8, zIndex: 9993 }
              : { position: 'absolute', width: PANEL_W, ...sideStyle, ...(panelTop ? { top: 0 } : { bottom: 0 }) }
          }
          onPointerDown={(e) => e.stopPropagation()}
        >
          {children}
        </div>
      )}
    </div>
  );
}

// ─── Host ─────────────────────────────────────────────────────────────────────
export default function ChatPopupHost() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const chatCtx = useChatUnread();
  const [openPanelId, setOpenPanelId] = useState(null);

  const popups = useChatPopups({
    onOpenFullChat: (convId) => navigate('/chat', { state: { openConvId: convId } }),
  });

  const conversations = chatCtx?.conversations || [];
  const describe = (t) => {
    const conv = conversations.find((c) => c.id === t.convId);
    return {
      name: conv ? getConversationName(conv, user) : t.fallbackName || 'Chat',
      isGroup: conv?.type === 'GROUP',
    };
  };

  // A dismissed or muted thread must not leave a stale open panel.
  const activePanelId = popups.threads.some((t) => t.convId === openPanelId) ? openPanelId : null;

  const common = (t) => ({
    thread: t,
    ...describe(t),
    myId: user?.id,
    showPreview: popups.settings.preview,
    onMute: () => {
      popups.muteFor(60);
      toast(
        (t) => (
          <span className="flex items-center gap-3 text-sm">
            Chat alerts paused for 1 hour
            <button
              type="button"
              className="font-semibold text-indigo-600 underline"
              onClick={() => {
                resumeChat();
                toast.dismiss(t.id);
              }}
            >
              Undo
            </button>
          </span>
        ),
        { duration: 8000 }
      );
    },
    onClose: () => popups.dismiss(t.convId),
    onOpenFull: () => popups.openFullChat(t.convId),
    onSend: (text) => popups.sendReply(t.convId, text),
    onRetry: (clientId) => popups.retryReply(t.convId, clientId),
    onEngage: (v) => popups.setEngaged(t.convId, v),
  });

  if (!user?.id || popups.threads.length === 0) {
    return (
      <>
        <style>{CSS}</style>
        <NotificationSettingsDialog />
      </>
    );
  }

  const cards = popups.threads.filter((t) => !t.minimized);
  const bubbles = popups.threads.filter((t) => t.minimized);

  return (
    <>
      <style>{CSS}</style>

      {cards.length > 0 && (
        <div className="lp-chat-stack fixed right-5 bottom-5 z-[9991] flex flex-col gap-3 items-end pointer-events-none w-[min(92vw,22rem)]">
          {cards.map((t) => (
            <div key={t.convId} className="lp-chat-pop pointer-events-auto w-full">
              {t.revealed ? (
                <ThreadView
                  {...common(t)}
                  variant="card"
                  onHide={() => popups.setRevealed(t.convId, false)}
                  onMinimize={() => {
                    popups.setMinimized(t.convId, true);
                    setOpenPanelId(null);
                  }}
                />
              ) : (
                <CollapsedCard
                  {...common(t)}
                  onReveal={() => popups.setRevealed(t.convId, true)}
                  onMinimize={() => {
                    popups.setMinimized(t.convId, true);
                    setOpenPanelId(null);
                  }}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {bubbles.map((t, i) => (
        <DraggableBubble
          key={t.convId}
          thread={t}
          index={i}
          {...describe(t)}
          showPreview={popups.settings.preview}
          panelOpen={activePanelId === t.convId}
          onToggle={() => setOpenPanelId((cur) => (cur === t.convId ? null : t.convId))}
        >
          <ThreadView
            {...common(t)}
            variant="panel"
            onMinimize={() => setOpenPanelId(null)}
            onRestore={() => {
              setOpenPanelId(null);
              popups.setRevealed(t.convId, true);
            }}
          />
        </DraggableBubble>
      ))}
      <NotificationSettingsDialog />
    </>
  );
}
