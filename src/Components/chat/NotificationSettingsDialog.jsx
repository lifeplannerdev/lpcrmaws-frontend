import React, { useEffect, useState } from 'react';
import { BellRing, BellOff, Eye, MonitorSmartphone, Volume2, X, MessageCircle, CalendarClock } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  OPEN_SETTINGS_EVENT,
  desktopPermission,
  isChatMuted,
  isFollowupSnoozed,
  requestDesktopPermission,
  resumeChat,
  resumeFollowups,
  setChatNotifySetting,
  useChatNotifySettings,
} from '../../utils/chatNotifySettings';

const fmt = (ts) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function Row({ icon, title, desc, checked, onChange, disabled }) {
  const Icon = icon;
  return (
    <label className={`flex items-start gap-3 py-3 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <span className="mt-0.5 w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
        <Icon className="w-4 h-4" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold text-slate-800">{title}</span>
        <span className="block text-xs text-slate-500 leading-snug">{desc}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1.5 h-5 w-9 appearance-none rounded-full bg-slate-300 checked:bg-indigo-600 relative transition-colors cursor-pointer before:content-[''] before:absolute before:top-0.5 before:left-0.5 before:h-4 before:w-4 before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-4"
        aria-label={title}
      />
    </label>
  );
}

function PausedBanner({ children, onResume, label }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 mb-2">
      <BellOff className="w-4 h-4 text-amber-600 shrink-0" />
      <p className="flex-1 text-xs text-amber-900">{children}</p>
      <button
        type="button"
        onClick={onResume}
        className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
      >
        {label}
      </button>
    </div>
  );
}

export default function NotificationSettingsDialog() {
  const [open, setOpen] = useState(false);
  const [, tick] = useState(0);
  const s = useChatNotifySettings();

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_SETTINGS_EVENT, show);
    return () => window.removeEventListener(OPEN_SETTINGS_EVENT, show);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;

  const perm = desktopPermission();
  const chatMuted = isChatMuted(s);
  const fuSnoozed = isFollowupSnoozed(s);

  const onDesktopToggle = async (on) => {
    if (on && perm === 'default') {
      const result = await requestDesktopPermission();
      tick((n) => n + 1);
      if (result !== 'granted') {
        toast.error('Desktop notifications were not allowed in the browser');
        return;
      }
    }
    setChatNotifySetting('desktop', on);
  };

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/40 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
    >
      <div role="dialog" aria-label="Notification settings" className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
          <BellRing className="w-5 h-5 text-indigo-600" />
          <h2 className="flex-1 text-base font-bold text-slate-900">Notification settings</h2>
          <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2">
          {chatMuted && (
            <PausedBanner label="Resume now" onResume={resumeChat}>
              Chat notifications are paused until <strong>{fmt(s.muteUntil)}</strong>.
            </PausedBanner>
          )}
          {fuSnoozed && (
            <PausedBanner label="Resume now" onResume={resumeFollowups}>
              Follow-up call alerts are snoozed until <strong>{fmt(s.followupSnoozeUntil)}</strong>.
            </PausedBanner>
          )}

          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-1">Chat messages</p>
          <div className="divide-y divide-slate-100">
            <Row icon={MessageCircle} title="On-page popups" desc="Show a small card with the sender's name when a message arrives." checked={s.popups} onChange={(v) => setChatNotifySetting('popups', v)} />
            <Row
              icon={MonitorSmartphone}
              title="Desktop notifications"
              desc={
                perm === 'denied'
                  ? 'Blocked in your browser. Allow notifications for this site in the address-bar settings.'
                  : perm === 'unsupported'
                    ? 'This browser does not support desktop notifications.'
                    : 'Also notify through your computer, even when this tab is in the background.'
              }
              checked={s.desktop && perm === 'granted'}
              disabled={perm === 'denied' || perm === 'unsupported'}
              onChange={onDesktopToggle}
            />
            <Row icon={Volume2} title="Message tone" desc="Play a soft sound for new messages." checked={s.sound} onChange={(v) => setChatNotifySetting('sound', v)} />
            <Row icon={Eye} title="Show message text in alerts" desc="Off by default: alerts only show who sent the message." checked={s.preview} onChange={(v) => setChatNotifySetting('preview', v)} />
          </div>

          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mt-3 flex items-center gap-1">
            <CalendarClock className="w-3 h-3" /> Follow-up calls
          </p>
          <p className="text-xs text-slate-500 py-2">
            {fuSnoozed ? 'Snoozed — use "Resume now" above to turn alerts back on.' : 'Follow-up alerts are active. Snoozing one from the red card pauses them for 15 minutes; you can always resume here.'}
          </p>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 text-right">
          <button type="button" onClick={() => setOpen(false)} className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
