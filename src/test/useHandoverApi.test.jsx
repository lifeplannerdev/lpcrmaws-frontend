import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const authFetch = vi.fn();
vi.mock('../context/ApiContext', () => ({
  useApi: () => ({ authFetch, apiBaseUrl: 'http://api.test/api' }),
}));

import { useHandoverApi } from '../hooks/useHandoverApi';

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => (body === undefined ? '' : JSON.stringify(body)),
});

describe('useHandoverApi', () => {
  beforeEach(() => authFetch.mockReset());

  it('openCase POSTs JSON to /api/handover/cases/', async () => {
    authFetch.mockResolvedValue(jsonResponse(201, { id: 5 }));
    const { result } = renderHook(() => useHandoverApi());
    const data = { leaver: 1, successor: 2 };
    await expect(result.current.openCase(data)).resolves.toEqual({ id: 5 });
    const [url, opts] = authFetch.mock.calls[0];
    expect(url).toBe('http://api.test/api/handover/cases/');
    expect(opts.method).toBe('POST');
    expect(opts.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(opts.body)).toEqual(data);
  });

  it('resolveRow POSTs to the row resolve endpoint', async () => {
    authFetch.mockResolvedValue(jsonResponse(200, { ok: true }));
    const { result } = renderHook(() => useHandoverApi());
    await result.current.resolveRow(3, 9, { action: 'TRANSFER', new_holder: 4 });
    const [url, opts] = authFetch.mock.calls[0];
    expect(url).toBe('http://api.test/api/handover/cases/3/items/9/resolve/');
    expect(opts.method).toBe('POST');
    expect(JSON.parse(opts.body)).toEqual({ action: 'TRANSFER', new_holder: 4 });
  });

  it('throws the server detail message with status and data', async () => {
    authFetch.mockResolvedValue(jsonResponse(403, { detail: 'Not allowed.' }));
    const { result } = renderHook(() => useHandoverApi());
    await expect(result.current.getCase(1)).rejects.toMatchObject({
      message: 'Not allowed.',
      status: 403,
      data: { detail: 'Not allowed.' },
    });
  });

  it('throws the first field error as "field: message"', async () => {
    authFetch.mockResolvedValue(jsonResponse(400, { successor: ['This field is required.'] }));
    const { result } = renderHook(() => useHandoverApi());
    await expect(result.current.openCase({})).rejects.toMatchObject({
      message: 'successor: This field is required.',
      status: 400,
    });
  });

  it('passes FormData through createItem without a Content-Type header', async () => {
    authFetch.mockResolvedValue(jsonResponse(201, { id: 1 }));
    const { result } = renderHook(() => useHandoverApi());
    const fd = new FormData();
    fd.append('name', 'Key file');
    await result.current.createItem(fd);
    const [url, opts] = authFetch.mock.calls[0];
    expect(url).toBe('http://api.test/api/handover/items/');
    expect(opts.body).toBe(fd);
    expect(opts.headers?.['Content-Type']).toBeUndefined();
  });

  it('builds query strings, escaping values and skipping null/undefined/empty', async () => {
    authFetch.mockResolvedValue(jsonResponse(200, { count: 0, results: [] }));
    const { result } = renderHook(() => useHandoverApi());
    await result.current.listItems({ holder: 7, status: 'a b&c', item_type: '', x: null, y: undefined });
    expect(authFetch.mock.calls[0][0]).toBe('http://api.test/api/handover/items/?holder=7&status=a+b%26c');
    await result.current.listItems({});
    expect(authFetch.mock.calls[1][0]).toBe('http://api.test/api/handover/items/');
  });

  it('falls back to "Request failed (status)" for a non-JSON error body', async () => {
    authFetch.mockResolvedValue({ ok: false, status: 502, text: async () => '<html>Bad Gateway</html>' });
    const { result } = renderHook(() => useHandoverApi());
    await expect(result.current.getCase(1)).rejects.toMatchObject({
      message: 'Request failed (502)',
      status: 502,
      data: null,
    });
  });

  it('keeps function identity stable across rerenders', () => {
    const { result, rerender } = renderHook(() => useHandoverApi());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
    expect(result.current.openCase).toBe(first.openCase);
  });
});
