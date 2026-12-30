// Interview times are always India time, whatever clock the computer uses.
const INDIA = 'Asia/Kolkata';

const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: INDIA, day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true,
});
const inputParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: INDIA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export const formatWhen = (iso) => (iso ? dateTime.format(new Date(iso)) : '');

// "2026-12-31T00:15" from a datetime-local input.
export const indiaInputToIso = (value) => (value ? `${value.slice(0, 16)}:00+05:30` : '');

export function isoToIndiaInput(iso) {
  if (!iso) return '';
  const p = Object.fromEntries(inputParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function whatsappUrl(phone) {
  let digits = String(phone || '').replace(/\D/g, '').replace(/^0+/, '');
  if (digits.length === 10) digits = `91${digits}`;
  return digits.length >= 11 && digits.length <= 15 ? `https://wa.me/${digits}` : null;
}

export const FILE_ACCEPT = '.pdf,.doc,.docx,.jpg,.jpeg,.png';

// The message to show, or '' when the file may be sent.
export function checkFile(file) {
  if (!/\.(pdf|docx?|jpe?g|png)$/i.test(file.name)) return 'Choose a PDF, DOC, DOCX, JPG or PNG file.';
  if (file.size > 10 * 1024 * 1024) return 'Choose a file of at most 10 MB.';
  return '';
}
