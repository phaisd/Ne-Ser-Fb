import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetchJson, apiPostJson } from './api-client';

describe('api-client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns ok=true and parsed data on successful JSON response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true, count: 5 }),
      })
    );

    const res = await apiPostJson<{ success: boolean; count: number }>('/api/test', { a: 1 });
    expect(res.ok).toBe(true);
    expect(res.status).toBe(200);
    expect(res.data?.count).toBe(5);
  });

  it('returns ok=false with server error when payload has success=false', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: false, error: 'Invalid input' }),
      })
    );

    const res = await apiFetchJson('/api/test');
    expect(res.ok).toBe(false);
    expect(res.error).toBe('Invalid input');
  });

  it('handles network rejection cleanly', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));
    const res = await apiFetchJson('/api/test');
    expect(res.ok).toBe(false);
    expect(res.status).toBe(0);
    expect(res.error).toBe('Network down');
  });
});
