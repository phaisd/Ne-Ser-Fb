import { NextResponse } from 'next/server';
import { getSystemSettings, updateSystemSettings } from '@/lib/data-store';
import { buildAcknowledgeFlexMessage } from '@/lib/notifier';
import { verifyLineSignature, safeDecodeURIComponent } from '@/lib/line-webhook';

export const dynamic = 'force-dynamic';

interface LineWebhookEvent {
  type: string;
  replyToken?: string;
  source?: {
    type: string;
    userId?: string;
    groupId?: string;
    roomId?: string;
  };
  message?: {
    type: string;
    id: string;
    text?: string;
  };
  postback?: {
    data: string;
    params?: Record<string, string>;
  };
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const settings = await getSystemSettings();
    const channelSecret = (
      settings.lineChannelSecret ||
      process.env.LINE_CHANNEL_SECRET ||
      ''
    ).trim();

    if (!channelSecret) {
      console.error(
        '[LINE Webhook] LINE_CHANNEL_SECRET is not configured; rejecting unverified webhook request.'
      );
      return NextResponse.json(
        { success: false, error: 'LINE webhook channel secret is not configured' },
        { status: 503 }
      );
    }

    const signature = request.headers.get('x-line-signature');
    if (!verifyLineSignature(rawBody, signature, channelSecret)) {
      return NextResponse.json(
        { success: false, error: 'Invalid LINE webhook signature' },
        { status: 401 }
      );
    }

    let body: { events?: unknown } = {};
    try {
      body = rawBody ? (JSON.parse(rawBody) as { events?: unknown }) : {};
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid JSON payload' },
        { status: 400 }
      );
    }

    const events: LineWebhookEvent[] = Array.isArray(body?.events)
      ? (body.events as LineWebhookEvent[])
      : [];
    const channelToken = (settings.lineChannelAccessToken || process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();

    for (const event of events) {
      const userId = event.source?.userId || event.source?.groupId || event.source?.roomId;
      const replyToken = event.replyToken;

      if (!replyToken || !channelToken || !userId) continue;

      // Handle Postback actions (e.g. [✅ รับเรื่องแล้ว] button clicked by staff)
      if (event.type === 'postback') {
        const postbackData = event.postback?.data || '';
        const params = new URLSearchParams(postbackData);
        const action = params.get('action');

        if (action === 'acknowledge') {
          const studentCode = params.get('studentCode') || '';
          const studentName = safeDecodeURIComponent(params.get('studentName') || '');
          const nowBkk = new Date().toLocaleString('th-TH', {
            timeZone: 'Asia/Bangkok',
            hour: '2-digit',
            minute: '2-digit',
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          });

          // Fetch the staff member's display name from LINE API
          let staffName = 'เจ้าหน้าที่ดูแลระบบ';
          const senderUserId = event.source?.userId;
          const groupId = event.source?.groupId || event.source?.roomId;

          if (senderUserId) {
            try {
              let profileRes: Response | null = null;
              if (groupId) {
                profileRes = await fetch(
                  `https://api.line.me/v2/bot/group/${groupId}/member/${senderUserId}`,
                  { headers: { Authorization: `Bearer ${channelToken}` } }
                ).catch(() => null);
              }

              if (!profileRes || !profileRes.ok) {
                profileRes = await fetch(
                  `https://api.line.me/v2/bot/profile/${senderUserId}`,
                  { headers: { Authorization: `Bearer ${channelToken}` } }
                ).catch(() => null);
              }

              if (profileRes && profileRes.ok) {
                const profileData = await profileRes.json().catch(() => ({}));
                if (profileData?.displayName) {
                  staffName = `คุณ ${profileData.displayName}`;
                }
              }
            } catch (pErr) {
              console.error('[LINE Webhook] Failed to fetch staff profile:', pErr);
            }
          }

          const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://ne-ser-fb.vercel.app').replace(/\/+$/, '');
          const flexMsg = buildAcknowledgeFlexMessage({
            staffName,
            studentName,
            studentCode,
            timeBkk: nowBkk,
            adminUrl: `${baseUrl}/admin`,
          });

          try {
            const replyRes = await fetch('https://api.line.me/v2/bot/message/reply', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${channelToken}`,
              },
              body: JSON.stringify({
                replyToken,
                messages: [flexMsg],
              }),
            });

            if (!replyRes.ok) {
              const errBody = await replyRes.text().catch(() => '');
              console.error('[LINE Webhook] Failed to reply acknowledge flex message:', errBody);
            }
          } catch (fetchErr) {
            console.error('[LINE Webhook] Failed to reply acknowledge postback:', fetchErr);
          }
          continue;
        }
      }

      if (event.type === 'follow' || event.type === 'message') {
        const text = (event.message?.text || '').trim();
        let replyMsg = '';

        if (text.includes('เชื่อมต่อ') || text.includes('ลงทะเบียน') || text.toLowerCase() === 'connect') {
          // Auto-save this userId as target recipient in system settings
          await updateSystemSettings({ lineTargetUserId: userId });
          replyMsg = `✅ เชื่อมต่อระบบสำเร็จ!\n\nระบบบริการการศึกษา คณะพุทธศาสตร์ ได้บันทึกรหัสของคุณ:\n🆔 ${userId}\n\nเป็นผู้รับการแจ้งเตือนคำร้องหนังสือรับรองเรียบร้อยแล้ว เมื่อมีคำร้องใหม่หรือการอนุมัติคำร้อง ระบบจะส่งข้อความแจ้งเตือนมายังบัญชีนี้ทันทีครับ 🎓`;
        } else {
          replyMsg = `🔔 [ระบบบริการการศึกษา คณะพุทธศาสตร์ มจร]\n\nสวัสดีครับ รหัส LINE User ID ของคุณคือ:\n🆔 ${userId}\n\n📌 วิธีเชื่อมต่อรับแจ้งเตือนคำร้อง:\n1. พิมพ์คำว่า "เชื่อมต่อ" เพื่อบันทึกบัญชีนี้เป็นผู้รับแจ้งเตือนอัตโนมัติ\n2. หรือคัดลอกรหัส User ID ด้านบนไปใส่ในช่อง "Target User ID" ในหน้าจัดการระบบ (/admin)`;
        }

        try {
          await fetch('https://api.line.me/v2/bot/message/reply', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${channelToken}`,
            },
            body: JSON.stringify({
              replyToken,
              messages: [{ type: 'text', text: replyMsg }],
            }),
          });
        } catch (fetchErr) {
          console.error('[LINE Webhook] Failed to send reply message:', fetchErr);
        }
      }
    }

    // LINE requires HTTP 200 OK
    return NextResponse.json({ success: true, count: events.length });
  } catch (err: unknown) {
    console.error('[LINE Webhook] Handler error:', err);
    return NextResponse.json({ success: true });
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'LINE Webhook endpoint is active',
    description: 'Endpoint for LINE Messaging API Webhooks to auto-identify user/group IDs',
    webhookUrl: 'https://ne-ser-fb.vercel.app/api/line-webhook',
  });
}
