import { describe, it, expect } from 'vitest';
import { getFilteredMenu, getCategorizedMenu } from '../config/roles';

const menuFor = (granted) => {
  const hasPermission = (p) => granted.includes(p);
  const hasAnyPermission = () => false;
  return getFilteredMenu(hasAnyPermission, hasPermission, { role_names: [] });
};

describe('Handover navigation entry', () => {
  it('is included for a user with only handover:view_own', () => {
    expect(menuFor(['handover:view_own']).some((i) => i.id === 'handover')).toBe(true);
  });

  it('is excluded when none of the handover permissions are granted', () => {
    expect(menuFor(['leads:read_any']).some((i) => i.id === 'handover')).toBe(false);
  });

  it('is included for handover:manage', () => {
    expect(menuFor(['handover:manage']).some((i) => i.id === 'handover')).toBe(true);
  });

  it('appears under the hr category in the categorized menu', () => {
    const allowed = menuFor(['handover:view_all']);
    const { categories } = getCategorizedMenu(allowed, { company: 'LP' });
    const hr = categories.find((c) => c.id === 'hr');
    expect(hr.items.some((i) => i.id === 'handover' && i.path === '/handover')).toBe(true);
  });
});
