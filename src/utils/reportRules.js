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

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** What was changed or added here, so that reopening never puts old CRM values over newer ones. */
export function leadChanges(fresh, rows) {
  const known = new Map(fresh.map((l) => [l.id, l]));
  return rows.flatMap((row) => {
    const from = known.get(row.id);
    if (!from) return [{ row, keys: null }];
    const keys = Object.keys(row).filter((k) => !same(row[k], from[k]));
    return keys.length ? [{ row, keys }] : [];
  });
}

export function applyLeadChanges(fresh, changes = []) {
  const mine = new Map(changes.map((c) => [c.row.id, c]));
  const merged = fresh.map((lead) => {
    const change = mine.get(lead.id);
    if (!change) return lead;
    mine.delete(lead.id);
    return { ...lead, ...(change.keys ? Object.fromEntries(change.keys.map((k) => [k, change.row[k]])) : change.row) };
  });
  return [...merged, ...[...mine.values()].map((c) => c.row)];
}

const draftKeys = () => Object.keys(localStorage).filter((k) => k.startsWith('report-draft:'));

/** A new report's draft is no use after its day. */
export const purgeDrafts = (today) => draftKeys()
  .filter((k) => /:\d{4}-\d{2}-\d{2}$/.test(k) && !k.endsWith(`:${today}`))
  .forEach(dropDraft);

/** At logout: a shared computer must not keep customer details, but the written text is the user's. */
export function forgetDraftLeads() {
  draftKeys().forEach((key) => {
    const { leadChanges: _changes, unsure: _unsure, report_text: text, ...rest } = readDraft(key) ?? {};
    saveDraft(key, text?.trim().startsWith('[') || text == null ? rest : { ...rest, report_text: text });
  });
}
