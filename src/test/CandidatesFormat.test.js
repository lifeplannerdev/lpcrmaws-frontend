import { describe, it, expect } from 'vitest';
import { indiaInputToIso, isoToIndiaInput, formatWhen, whatsappUrl, checkFile } from '../Components/candidates/format';
import { candidatesHome } from '../Components/candidates/access';
import { getFilteredMenu } from '../config/roles';

describe('candidate times', () => {
  it('sends an India clock time with its offset', () => {
    expect(indiaInputToIso('2026-12-31T00:15')).toBe('2026-12-31T00:15:00+05:30');
  });

  it('shows a time just after midnight on the India day, not the UTC day', () => {
    expect(isoToIndiaInput('2026-12-30T18:45:00Z')).toBe('2026-12-31T00:15');
    expect(formatWhen('2026-12-30T18:45:00Z')).toMatch(/31 Dec 2026.*12:15\s?am/i);
  });
});

describe('whatsappUrl', () => {
  it('adds the India code to a ten digit number and keeps other country codes', () => {
    expect(whatsappUrl('98765 43210')).toBe('https://wa.me/919876543210');
    expect(whatsappUrl('098765 43210')).toBe('https://wa.me/919876543210');
    expect(whatsappUrl('+49 1512 3456789')).toBe('https://wa.me/4915123456789');
  });

  it('gives nothing for a number that cannot be real', () => {
    expect(whatsappUrl('12345')).toBeNull();
    expect(whatsappUrl('')).toBeNull();
  });
});

describe('checkFile', () => {
  const file = (name, size) => ({ name, size });
  it('refuses other types and files over 10 MB', () => {
    expect(checkFile(file('cv.PDF', 1000))).toBe('');
    expect(checkFile(file('cv.exe', 1000))).toMatch(/PDF, DOC, DOCX, JPG or PNG/);
    expect(checkFile(file('cv.pdf', 10 * 1024 * 1024 + 1))).toMatch(/10 MB/);
  });
});

describe('where the Candidates menu leads', () => {
  it('sends someone with only the interview permission to their interviews', () => {
    expect(candidatesHome({ candidates: ['interview'] })).toBe('/candidates/my-interviews');
    expect(candidatesHome({ candidates: ['manage_openings'] })).toBe('/candidates/openings');
    expect(candidatesHome({ candidates: ['read_tenant', 'interview'] })).toBe('/candidates');
    expect(candidatesHome({ '*': ['*'] })).toBe('/candidates');
  });

  it('shows an interviewer My Interviews and not the pipeline', () => {
    const perms = { candidates: ['interview'] };
    const has = (p) => { const [r, a] = p.split(':'); return !!perms[r]?.includes(a); };
    const ids = getFilteredMenu((r) => !!perms[r]?.length, has, {}).map((i) => i.id);
    expect(ids).toContain('myInterviews');
    expect(ids).not.toContain('candidates');
  });
});
