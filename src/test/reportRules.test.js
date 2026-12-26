import { describe, it, expect, beforeEach } from 'vitest';
import {
  todayIST, editableHalves, eveningMissing, parseLeadReport, draftKey, readDraft, saveDraft, dropDraft, sameAsSent, purgeDrafts, forgetDraftLeads,
} from '../utils/reportRules';

describe('report rules', () => {
  beforeEach(() => localStorage.clear());

  it('dates reports by India time', () => {
    expect(todayIST(new Date('2026-12-24T20:00:00Z'))).toBe('2026-12-25');
  });
  it('follows the server on which halves are open, else what is not approved', () => {
    expect(editableHalves({ can_edit_report: false, can_edit_agenda: true, report_status: 'pending' }))
      .toEqual({ report: false, agenda: true });
    expect(editableHalves({ report_status: 'approved', agenda_status: 'pending' })).toEqual({ report: false, agenda: true });
    expect(editableHalves(null)).toEqual({ report: true, agenda: true });
  });
  it('asks lead users for the box only while the evening half is open', () => {
    expect(eveningMissing({ hasLeadsAccess: true, reportOpen: true, text: '  ' })).toBe(true);
    expect(eveningMissing({ hasLeadsAccess: true, reportOpen: false, text: '' })).toBe(false);
    expect(eveningMissing({ hasLeadsAccess: false, reportOpen: true, text: '' })).toBe(false);
  });
  it('reads a lead report, brackets in the text included', () => {
    expect(parseLeadReport('[Daily Leads Snapshot]\r\n[{"id":1}]\r\n\r\n[Evening Report]\r\ndid [3]'))
      .toEqual({ leads: '[{"id":1}]', text: 'did [3]' });
    expect(parseLeadReport('plain')).toBeNull();
  });
  it('keeps a draft until it is dropped', () => {
    const key = draftKey(7, '2026-12-25');
    saveDraft(key, { extraReportText: 'x' });
    expect(readDraft(key)).toEqual({ extraReportText: 'x' });
    dropDraft(key);
    expect(readDraft(key)).toBeNull();
  });
  it('recognises a report that did arrive, whatever the server trimmed', () => {
    const reports = [{ id: 9, report_date: '2026-12-25', report_text: 'once', next_day_agenda: 'kept' }];
    expect(sameAsSent(reports, '2026-12-25', { text: 'once \r\n' })).toBe(9);
    expect(sameAsSent(reports, '2026-12-25', { text: 'once', agenda: 'other' })).toBeUndefined();
  });
  it('drops yesterday\'s unsent drafts, and lead data at logout but not the text', () => {
    saveDraft(draftKey(7, '2026-12-24'), { extraReportText: 'old' });
    saveDraft(draftKey(7, '2026-12-25'), { extraReportText: 'mine', leadChanges: [{ row: { phone: '1' } }], report_text: '[{"id":1}]', unsure: { text: 't' } });
    purgeDrafts('2026-12-25');
    expect(readDraft(draftKey(7, '2026-12-24'))).toBeNull();
    forgetDraftLeads();
    expect(readDraft(draftKey(7, '2026-12-25'))).toEqual({ extraReportText: 'mine' });
  });
});
