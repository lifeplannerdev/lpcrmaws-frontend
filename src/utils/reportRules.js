// The daily report rules the screen follows. The server enforces them.
export const FILL_MESSAGE = 'Fill in the evening report before sending.';
const LEAD_BLOCK = '[Daily Leads Snapshot]';
const AFTER_LEADS = /\r?\n\[Evening Report\]\r?\n?/;

/** India has one fixed offset. */
export const todayIST = (now = new Date()) => new Date(now.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);

export const editableHalves = (report) => ({
  report: report?.can_edit_report ?? report?.report_status !== 'approved',
  agenda: report?.can_edit_agenda ?? report?.agenda_status !== 'approved',
});

export const eveningMissing = ({ hasLeadsAccess, reportOpen, text }) => hasLeadsAccess && reportOpen && !text?.trim();

/** The lead list and the written text of a report that carries leads, else null. */
export function parseLeadReport(raw) {
  if (!raw?.startsWith(LEAD_BLOCK)) return null;
  const rest = raw.slice(LEAD_BLOCK.length);
  const at = AFTER_LEADS.exec(rest);
  return {
    leads: (at ? rest.slice(0, at.index) : rest).trim(),
    text: at ? rest.slice(at.index + at[0].length).trim() : '',
  };
}

export const draftKey = (userId, of) => `report-draft:${userId}:${of}`;

export function readDraft(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
export function saveDraft(key, draft) {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
  } catch { /* a full or blocked store only loses the draft */ }
}
export const dropDraft = (key) => localStorage.removeItem(key);

/** The id of a report for that day holding what was sent; the server trims text. */
export function sameAsSent(reports, date, { text, agenda }) {
  const tidy = (s) => (s ?? '').replace(/\r\n/g, '\n').trim();
  return reports.find((r) => r.report_date === date && tidy(r.report_text) === tidy(text)
    && (!agenda || tidy(r.next_day_agenda) === tidy(agenda)))?.id;
}
