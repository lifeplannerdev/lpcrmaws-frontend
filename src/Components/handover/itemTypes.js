import {
  KeyRound,
  Mail,
  Phone,
  Laptop,
  ClipboardList,
  FileText,
  Link2,
  StickyNote,
} from 'lucide-react';

// Display order for grouping on the Register tab.
export const TYPE_ORDER = ['LOGIN', 'MAILBOX', 'PHONE', 'DEVICE', 'DUTY', 'FILE', 'LINK', 'NOTE'];

export const ITEM_TYPES = {
  LOGIN: { label: 'Login', plural: 'Logins', icon: KeyRound },
  MAILBOX: { label: 'Mailbox', plural: 'Mailboxes', icon: Mail },
  PHONE: { label: 'Phone number', plural: 'Phone numbers', icon: Phone },
  DEVICE: { label: 'Device', plural: 'Devices', icon: Laptop },
  DUTY: { label: 'Duty', plural: 'Duties', icon: ClipboardList },
  FILE: { label: 'File', plural: 'Files', icon: FileText },
  LINK: { label: 'Link', plural: 'Links', icon: Link2 },
  NOTE: { label: 'Note', plural: 'Notes', icon: StickyNote },
};

export const PHONE_KINDS = [
  { value: 'SIM', label: 'SIM' },
  { value: 'MOBILE', label: 'Mobile' },
  { value: 'LANDLINE', label: 'Landline' },
  { value: 'EXTENSION', label: 'Extension' },
];

// Chips always carry text, so color is never the only signal.
export const STATUS_STYLES = {
  ACTIVE: { label: 'Active', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  TRANSFERRED: { label: 'Transferred', className: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  RETIRED: { label: 'Retired', className: 'bg-gray-100 text-gray-700 border-gray-300' },
};

// Shared control styling so Task 8 forms match.
export const inputClass =
  'w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-400 transition-shadow';
export const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-white hover:bg-gray-50 text-gray-700 text-sm font-medium border border-gray-200 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2';

// Only http(s) URLs (absolute, or relative to this site) may become links; anything else shows as text.
export function isSafeUrl(value) {
  if (!value) return false;
  try {
    const u = new URL(value, window.location.origin);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

// One-line key detail per item type (vault title/username only, never secrets).
export function itemDetail(item) {
  switch (item.item_type) {
    case 'LOGIN':
    case 'MAILBOX': {
      const c = item.credential_summary;
      if (!c) return 'No vault entry linked';
      return [c.title, c.username].filter(Boolean).join(' / ');
    }
    case 'PHONE': {
      const kind = PHONE_KINDS.find((k) => k.value === item.phone_kind)?.label;
      return [item.phone_number, kind].filter(Boolean).join(' - ');
    }
    case 'DEVICE': {
      const a = item.asset_summary;
      if (!a) return 'No asset linked';
      return [a.name, a.serial_number && `S/N ${a.serial_number}`].filter(Boolean).join(' - ');
    }
    case 'LINK':
      return item.url || '';
    case 'FILE':
      return '';
    default:
      return item.details || '';
  }
}
