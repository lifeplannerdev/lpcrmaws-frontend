import { useSyncExternalStore } from 'react';

// Per-browser notification preferences for chat. Keys kept stable across versions.
const KEYS = {
  popups: 'lp_chat_popups_enabled',
  desktop: 'lp_chat_desktop_enabled',
  sound: 'lp_chat_popups_sound',
  preview: 'lp_chat_show_preview',
  muteUntil: 'lp_chat_popups_mute_until',
};
export const FOLLOWUP_SNOOZE_KEY = 'lp_followups_snooze_until';
export const OPEN_SETTINGS_EVENT = 'lp:open-notification-settings';
export const FOLLOWUP_RESUME_EVENT = 'lp:followups-resume';

const listeners = new Set();
let cache = null;

const flag = (key, fallback) => {
  const v = localStorage.getItem(key);
  return v === null ? fallback : v !== 'false';
};

function read() {
  return {
    popups: flag(KEYS.popups, true),
    desktop: flag(KEYS.desktop, true),
    sound: flag(KEYS.sound, true),
    preview: flag(KEYS.preview, false), // message text hidden unless the user opts in
    muteUntil: Number(localStorage.getItem(KEYS.muteUntil) || 0),
    followupSnoozeUntil: Number(localStorage.getItem(FOLLOWUP_SNOOZE_KEY) || 0),
  };
}

export function getChatNotifySettings() {
  if (!cache) cache = read();
  return cache;
}

function emit() {
  cache = read();
  listeners.forEach((fn) => fn());
}

// Re-read storage (used by tests and when another part of the app edits keys directly).
export const reloadChatNotifySettings = emit;

function subscribe(fn) {
  listeners.add(fn);
  const onStorage = () => emit(); // other tabs
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', onStorage);
  };
}

export function useChatNotifySettings() {
  return useSyncExternalStore(subscribe, getChatNotifySettings, getChatNotifySettings);
}

export function setChatNotifySetting(name, value) {
  if (!(name in KEYS) || name === 'muteUntil') return;
  localStorage.setItem(KEYS[name], String(value));
  emit();
}

export const isChatMuted = (s = getChatNotifySettings(), now = Date.now()) => s.muteUntil > now;
export const isFollowupSnoozed = (s = getChatNotifySettings(), now = Date.now()) =>
  s.followupSnoozeUntil > now;

export function muteChatFor(minutes) {
  localStorage.setItem(KEYS.muteUntil, String(Date.now() + minutes * 60000));
  emit();
}

export function resumeChat() {
  localStorage.removeItem(KEYS.muteUntil);
  emit();
}

export function resumeFollowups() {
  localStorage.removeItem(FOLLOWUP_SNOOZE_KEY);
  emit();
  window.dispatchEvent(new Event(FOLLOWUP_RESUME_EVENT));
}

export const openNotificationSettings = () =>
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));

export const desktopPermission = () =>
  typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;

export async function requestDesktopPermission() {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}
