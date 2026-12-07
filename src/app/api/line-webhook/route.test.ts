import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { verifyLineSignature, safeDecodeURIComponent } from '@/lib/line-webhook';
import { GET, POST } from './route';
import { getSystemSettings, updateSystemSettings } from '@/lib/data-store';

vi.mock('@/lib/data-store', () => ({
  getSystemSettings: vi.fn(),
  updateSystemSettings: vi.fn(),
}));

const mockedGetSystemSettings = vi.mocked(getSystemSettings);
const mockedUpdateSystemSettings = vi.mocked(updateSystemSettings);

function signPayload(rawBody: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('base64');
}

describe('/api/line-webhook security & event handling', () => {
  const TEST_SECRET = 'test-line-channel-secret-12345';
  const TEST_TOKEN = 'test-line-channel-access-token';
  const origEnvSecret = process.env.LINE_CHANNEL_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.LINE_CHANNEL_SECRET;
    mockedGetSystemSettings.mockResolvedValue({
      lineChannelSecret: TEST_SECRET,
      lineChannelAccessToken: TEST_TOKEN,
    } as never);
    mockedUpdateSystemSettings.mockResolvedValue({} as never);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ displayName: 'เจ้าหน้าที่ทดสอบ' }), { status: 200 }))
    );
  });

  afterEach(() => {
    if (origEnvSecret !== undefined) {
      process.env.LINE_CHANNEL_SECRET = origEnvSecret;
    } else {
      delete process.env.LINE_CHANNEL_SECRET;
    }
    vi.unstubAllGlobals();
  });

  describe('verifyLineSignature & safeDecodeURIComponent', () => {
    it('accepts valid HMAC-SHA256 signatures and rejects invalid or missing ones', () => {
      const body = JSON.stringify({ events: [] });
      const validSig = signPayload(body, TEST_SECRET);

      expect(verifyLineSignature(body, validSig, TEST_SECRET)).toBe(true);
      expect(verifyLineSignature(body, 'invalid-signature', TEST_SECRET)).toBe(false);
      expect(verifyLineSignature(body, null, TEST_SECRET)).toBe(false);
      expect(verifyLineSignature(body, validSig, 'wrong-secret')).toBe(false);
      expect(verifyLineSignature(body, validSig, '')).toBe(false);
    });

    it('safely decodes valid URI strings and returns raw input on malformed percent-encoding', () => {
      expect(safeDecodeURIComponent('%E0%B8%9E%E0%B8%A3%E0%B8%B0')).toBe('พระ');
      expect(safeDecodeURIComponent('%E0%A4%A')).toBe('%E0%A4%A');
    });
  });

  it('rejects requests with 503 when LINE channel secret is not configured', async () => {
    mockedGetSystemSettings.mockResolvedValue({
      lineChannelAccessToken: TEST_TOKEN,
    } as never);

    const payload = JSON.stringify({
      events: [
        {
          type: 'message',
          replyToken: 'rt-1',
          source: { type: 'user', userId: 'U_ATTACKER' },
          message: { type: 'text', id: 'm1', text: 'เชื่อมต่อ' },
        },
      ],
    });

    const res = await POST(
      new Request('http://localhost/api/line-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      })
    );

    expect(res.status).toBe(503);
    expect(mockedUpdateSystemSettings).not.toHaveBeenCalled();
  });

  it('rejects requests with missing or forged x-line-signature with 401 and does not overwrite settings', async () => {
    const payload = JSON.stringify({
      events: [
        {
          type: 'message',
          replyToken: 'rt-1',
          source: { type: 'user', userId: 'U_ATTACKER' },
          message: { type: 'text', id: 'm1', text: 'เชื่อมต่อ' },
        },
      ],
    });

    const missingSigRes = await POST(
      new Request('http://localhost/api/line-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      })
    );
    expect(missingSigRes.status).toBe(401);

    const forgedSigRes = await POST(
      new Request('http://localhost/api/line-webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-line-signature': signPayload(payload, 'wrong-secret'),
        },
        body: payload,
      })
    );
    expect(forgedSigRes.status).toBe(401);
    expect(mockedUpdateSystemSettings).not.toHaveBeenCalled();
  });

  it('accepts valid signed empty webhook verification pings', async () => {
    const payload = JSON.stringify({ events: [] });
    const res = await POST(
      new Request('http://localhost/api/line-webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-line-signature': signPayload(payload, TEST_SECRET),
        },
        body: payload,
      })
    );

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({ success: true, count: 0 });
  });

  it('saves lineTargetUserId and replies when receiving a validly signed connect message', async () => {
    const payload = JSON.stringify({
      events: [
        {
          type: 'message',
          replyToken: 'rt-valid',
          source: { type: 'user', userId: 'U_LEGIT_STAFF' },
          message: { type: 'text', id: 'm2', text: 'เชื่อมต่อ' },
        },
      ],
    });

    const res = await POST(
      new Request('http://localhost/api/line-webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-line-signature': signPayload(payload, TEST_SECRET),
        },
        body: payload,
      })
    );

    expect(res.status).toBe(200);
    expect(mockedUpdateSystemSettings).toHaveBeenCalledWith({
      lineTargetUserId: 'U_LEGIT_STAFF',
    });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://api.line.me/v2/bot/message/reply',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('handles validly signed acknowledge postback and replies with Flex message', async () => {
    const payload = JSON.stringify({
      events: [
        {
          type: 'postback',
          replyToken: 'rt-postback',
          source: { type: 'user', userId: 'U_STAFF_1' },
          postback: {
            data: 'action=acknowledge&studentCode=6701501001&studentName=%E0%B8%9E%E0%B8%A3%E0%B8%B0%E0%B8%97%E0%B8%94%E0%B8%AA%E0%B8%AD%E0%B8%9A',
          },
        },
      ],
    });

    const res = await POST(
      new Request('http://localhost/api/line-webhook', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-line-signature': signPayload(payload, TEST_SECRET),
        },
        body: payload,
      })
    );

    expect(res.status).toBe(200);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://api.line.me/v2/bot/message/reply',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('6701501001'),
      })
    );
  });

  it('returns active status on GET', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toContain('active');
  });
});
