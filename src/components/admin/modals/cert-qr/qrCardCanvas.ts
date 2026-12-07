import QRCode from 'qrcode';
import type { CertDocumentLanguage, CertIssueLanguage } from '@/types';

export interface QrCertTypeItem {
  id: string;
  code: string;
  name: string;
  nameEn?: string;
  targetAudience: string;
  issueLanguage?: CertIssueLanguage;
  badge?: string;
  category?: string;
  description?: string;
  descriptionEn?: string;
  templateType?: string;
  isActive?: boolean;
}

export const HIDDEN_QR_STORAGE_KEY = 'mcu_cert_qr_hidden_keys';

export async function generateQrCardPngDataUrl(params: {
  qrUrl: string;
  code: string;
  title: string;
  subtitle: string;
  lang: CertDocumentLanguage;
  audienceBadge: string;
}): Promise<string> {
  const accent = params.lang === 'EN' ? '#4338ca' : '#1d4ed8';
  const badgeBg = params.lang === 'EN' ? '#e0e7ff' : '#dbeafe';
  const qrDataUrl = await QRCode.toDataURL(params.qrUrl, {
    width: 520,
    margin: 2,
    color: { dark: '#0f172a', light: '#ffffff' },
  });

  if (typeof document === 'undefined') return qrDataUrl;

  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 980;
  const ctx = canvas.getContext('2d');
  if (!ctx) return qrDataUrl;

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer border
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Top Header Band
  ctx.fillStyle = accent;
  ctx.fillRect(20, 20, canvas.width - 40, 118);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Sarabun", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    params.lang === 'EN'
      ? 'CERTIFICATE REQUEST FORM (ENGLISH)'
      : 'แบบฟอร์มขอหนังสือรับรอง (ภาษาไทย)',
    canvas.width / 2,
    74
  );
  ctx.font = '600 20px "Sarabun", sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(
    params.lang === 'EN'
      ? 'Faculty of Buddhism, MCU'
      : 'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย',
    canvas.width / 2,
    112
  );

  // Code + Audience Pill
  ctx.fillStyle = badgeBg;
  ctx.fillRect(190, 162, 380, 44);
  ctx.fillStyle = accent;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`${params.code}  •  ${params.audienceBadge}`, canvas.width / 2, 192);

  // Wrapped Title (supports Thai word wrapping without spaces + auto-shrink font to fit cleanly)
  const wrapTextLines = (
    context: CanvasRenderingContext2D,
    text: string,
    maxWidth: number
  ): string[] => {
    const tokens: string[] = [];
    if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
      const seg = new Intl.Segmenter('th', { granularity: 'word' });
      for (const part of seg.segment(text)) {
        tokens.push(part.segment);
      }
    } else {
      tokens.push(...text.split(/(\s+)/));
    }

    const wrapped: string[] = [];
    let current = '';
    for (const token of tokens) {
      const test = current + token;
      if (context.measureText(test).width > maxWidth && current.trim()) {
        wrapped.push(current.trim());
        current = token.trimStart();
      } else {
        current = test;
      }
    }
    if (current.trim()) wrapped.push(current.trim());
    return wrapped;
  };

  ctx.fillStyle = '#0f172a';
  let pngTitleSize = 26;
  ctx.font = `bold ${pngTitleSize}px "Sarabun", sans-serif`;
  let lines = wrapTextLines(ctx, params.title, 650);
  while (lines.length > 3 && pngTitleSize > 18) {
    pngTitleSize -= 2;
    ctx.font = `bold ${pngTitleSize}px "Sarabun", sans-serif`;
    lines = wrapTextLines(ctx, params.title, 650);
  }
  const lineGap = Math.round(pngTitleSize * 1.38);
  const startY = lines.length >= 3 ? 240 : 254;
  lines.slice(0, 4).forEach((ln, i) => {
    ctx.fillText(ln, canvas.width / 2, startY + i * lineGap);
  });

  // Draw QR Image
  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const qrSize = 460;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 365;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.strokeRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = qrDataUrl;
  });

  // Footer instructions
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 20px "Sarabun", sans-serif';
  ctx.fillText(
    params.lang === 'EN'
      ? 'Scan QR Code to open this certificate request form'
      : 'สแกน QR Code เพื่อเปิดแบบฟอร์มยื่นคำร้องนี้ทันที',
    canvas.width / 2,
    882
  );
  ctx.fillStyle = '#64748b';
  ctx.font = '15px monospace';
  const shortUrl = params.qrUrl.length > 68 ? `${params.qrUrl.slice(0, 65)}...` : params.qrUrl;
  ctx.fillText(shortUrl, canvas.width / 2, 920);

  return canvas.toDataURL('image/png');
}
