import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const authFetch = vi.fn();
vi.mock('../context/ApiContext', () => ({
  useApi: () => ({ authFetch, apiBaseUrl: 'http://api.test/api' }),
}));

import { useAssetSpacesApi } from '../hooks/useAssetSpacesApi';

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => (body === undefined ? '' : JSON.stringify(body)),
});

const call = (n = 0) => {
  const [url, opts] = authFetch.mock.calls[n];
  return { url, opts, body: opts.body ? JSON.parse(opts.body) : undefined };
};

describe('useAssetSpacesApi', () => {
  beforeEach(() => authFetch.mockReset());

  it('test_hook_sends_expected_payloads', async () => {
    authFetch.mockResolvedValue(jsonResponse(200, {}));
    const { result } = renderHook(() => useAssetSpacesApi());
    const api = result.current;

    await api.listFloors({ branch: 3, company: 'LP' });
    expect(call(0).url).toBe('http://api.test/api/floors/?branch=3&company=LP');
    expect(call(0).opts.method).toBe('GET');

    await api.createFloor({ branch: 3, name: 'Ground', level: 0 });
    expect(call(1).url).toBe('http://api.test/api/floors/');
    expect(call(1).opts.method).toBe('POST');
    expect(call(1).body).toEqual({ branch: 3, name: 'Ground', level: 0 });

    await api.updateFloor(4, { name: 'First' });
    expect(call(2).url).toBe('http://api.test/api/floors/4/');
    expect(call(2).opts.method).toBe('PATCH');

    await api.deleteFloor(4);
    expect(call(3).url).toBe('http://api.test/api/floors/4/');
    expect(call(3).opts.method).toBe('DELETE');

    await api.moveAsset(9, { to_location: 12, quantity: 2, reason: 'Layout change' });
    expect(call(4).url).toBe('http://api.test/api/assets/9/move/');
    expect(call(4).body).toEqual({ to_location: 12, quantity: 2, reason: 'Layout change' });

    await api.adjustQuantity(9, { quantity: 7, reason: 'Recount' });
    expect(call(5).url).toBe('http://api.test/api/assets/9/adjust-quantity/');
    expect(call(5).body).toEqual({ quantity: 7, reason: 'Recount' });

    await api.listHandovers({ status: 'PENDING', company: '' });
    expect(call(6).url).toBe('http://api.test/api/asset-handovers/?status=PENDING');

    await api.startHandover({ asset: 9, quantity: 1, to_holder: 5 });
    expect(call(7).url).toBe('http://api.test/api/asset-handovers/');
    expect(call(7).body).toEqual({ asset: 9, quantity: 1, to_holder: 5 });

    await api.acceptHandover(21);
    expect(call(8).url).toBe('http://api.test/api/asset-handovers/21/accept/');
    expect(call(8).opts.method).toBe('POST');

    await api.rejectHandover(21, 'Not mine');
    expect(call(9).url).toBe('http://api.test/api/asset-handovers/21/reject/');
    expect(call(9).body).toEqual({ note: 'Not mine' });

    await api.cancelHandover(21);
    expect(call(10).url).toBe('http://api.test/api/asset-handovers/21/cancel/');

    await api.listLog({ action: 'MOVED', date_from: '2026-01-01', asset: 9 });
    expect(call(11).url).toBe('http://api.test/api/asset-log/?action=MOVED&date_from=2026-01-01&asset=9');
  });

  it('turns DRF errors into readable messages', async () => {
    authFetch.mockResolvedValue(jsonResponse(400, { detail: 'Quantity must be between 1 and 3.' }));
    const { result } = renderHook(() => useAssetSpacesApi());
    await expect(result.current.moveAsset(1, { to_location: 2, quantity: 9 })).rejects.toMatchObject({
      message: 'Quantity must be between 1 and 3.',
      status: 400,
    });
    authFetch.mockResolvedValue(jsonResponse(500, undefined));
    await expect(result.current.listLog()).rejects.toMatchObject({ message: 'Request failed (500)' });
  });
});
