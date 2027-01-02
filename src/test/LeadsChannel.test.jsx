import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useLeadsChannel } from '../hooks/useLeadsChannel';

const channels = {};
const makeChannel = () => {
  const handlers = {};
  return {
    bind: (event, fn) => { (handlers[event] ||= new Set()).add(fn); },
    unbind: (event, fn) => { handlers[event]?.delete(fn); },
    emit: (event, data) => handlers[event]?.forEach((fn) => fn(structuredClone(data))),
    count: () => Object.values(handlers).reduce((n, set) => n + set.size, 0),
  };
};
const pusher = {
  subscribe: vi.fn((name) => (channels[name] ||= makeChannel())),
  unsubscribe: vi.fn(),
};
vi.mock('../context/PusherContext', () => ({ usePusher: () => ({ pusher, isReady: true }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 7 } }) }));

const SHARED = 'private-leads-updates';
const OWN = 'private-user-7';
const CASES = [
  ['lead.created', 'onLeadCreated', { lead: { id: 1 } }],
  ['lead.updated', 'onLeadUpdated', { lead: { id: 1 } }],
  ['lead.deleted', 'onLeadDeleted', { lead_id: 1 }],
];

describe('useLeadsChannel', () => {
  beforeEach(() => {
    Object.keys(channels).forEach((k) => delete channels[k]);
    vi.clearAllMocks();
  });

  it.each(CASES)('delivers %s from the own channel', (event, prop, data) => {
    const handler = vi.fn();
    renderHook(() => useLeadsChannel({ [prop]: handler }));
    channels[OWN].emit(event, data);
    expect(handler).toHaveBeenCalledWith(data);
  });

  it.each(CASES)('delivers %s once when it arrives on both channels', (event, prop, data) => {
    const handler = vi.fn();
    renderHook(() => useLeadsChannel({ [prop]: handler }));
    channels[SHARED].emit(event, data);
    channels[OWN].emit(event, data);
    channels[OWN].emit(event, data);
    channels[SHARED].emit(event, data);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('delivers the same event again when one channel repeats it', () => {
    const handler = vi.fn();
    renderHook(() => useLeadsChannel({ onLeadUpdated: handler }));
    channels[SHARED].emit('lead.updated', { lead: { id: 1 } });
    channels[SHARED].emit('lead.updated', { lead: { id: 1 } });
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('leaves the own channel subscribed for other listeners', () => {
    const other = vi.fn();
    pusher.subscribe(OWN).bind('lead.updated', other);
    const { unmount } = renderHook(() => useLeadsChannel({}));
    unmount();
    expect(pusher.unsubscribe).not.toHaveBeenCalledWith(OWN);
    expect(channels[OWN].count()).toBe(1);
    expect(channels[SHARED].count()).toBe(0);
  });
});
