'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Printer,
  FileDown,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Wrench,
  Scissors,
  FlaskConical,
} from 'lucide-react';
import {
  A4_BADGE_MARGIN_MM,
  MAX_BACK_OFFSET_MM,
  type BadgeBackOffsetMm,
  type BadgeDuplexBackStyle,
  type BadgeHolderMode,
} from './types';

interface DuplexPrintGuideBannerProps {
  totalPrintablePages: number;
  physicalSheetCount: number;
  colsPerRow: number;
  duplexBackStyle: BadgeDuplexBackStyle;
  holderMode: BadgeHolderMode;
  backOffsetMm: BadgeBackOffsetMm;
  showCropMarks: boolean;
  isSettingsOpen: boolean;
  isExporting: boolean;
  onOpenSettings: () => void;
  onToggleCropMarks: () => void;
  onExportPdf: () => void;
  onPrintTestSheet: () => void;
  onPrint: () => void;
}

export const DuplexPrintGuideBanner: React.FC<DuplexPrintGuideBannerProps> = ({
  totalPrintablePages,
  physicalSheetCount,
  colsPerRow,
  duplexBackStyle,
  holderMode,
  backOffsetMm,
  showCropMarks,
  isSettingsOpen,
  isExporting,
  onOpenSettings,
  onToggleCropMarks,
  onExportPdf,
  onPrintTestSheet,
  onPrint,
}) => {
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const frontOrder = Array.from({ length: colsPerRow }, (_, i) => i + 1).join('-');
  const backOrder = Array.from({ length: colsPerRow }, (_, i) => colsPerRow - i).join('-');
  const hasOffset = backOffsetMm.xMm !== 0 || backOffsetMm.yMm !== 0;

  const backStyleLabel =
    duplexBackStyle === 'NO_QR_TEXT'
      ? 'ข้อความใหญ่ (ปิด QR)'
      : duplexBackStyle === 'WITH_QR'
      ? 'มี QR Code ทั้ง 2 ด้าน'
      : 'เหมือนด้านหน้า';

  return (
    <div className="mb-4 max-w-[794px] mx-auto rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs shadow-2xs overflow-hidden print:hidden">
      {/* Compact Always-Visible Summary Header */}
      <div className="p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5 leading-relaxed flex-1 min-w-0">
          <div className="font-extrabold text-emerald-900 flex flex-wrap items-center gap-1.5">
            <span>
              🖨️ โหมดพิมพ์ 2 หน้าอัตโนมัติ (หน้า–หลังสลับคู่) — ทั้งหมด {totalPrintablePages} หน้า (
              {physicalSheetCount} แผ่น A4)
            </span>
            {hasOffset && (
              <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-200/80 text-emerald-950 text-[10.5px]">
                ชดเชยด้านหลัง: X {backOffsetMm.xMm > 0 ? `+${backOffsetMm.xMm}` : backOffsetMm.xMm}{' '}
                มม., Y {backOffsetMm.yMm > 0 ? `+${backOffsetMm.yMm}` : backOffsetMm.yMm} มม.
              </span>
            )}
          </div>
          <p className="text-[11px] text-emerald-800">
            ขอบหน้า–หลังสมมาตร 4 ด้าน ({A4_BADGE_MARGIN_MM} มม.) • ตั้งเครื่องพิมพ์เป็น{' '}
            <strong>ขนาดจริง 100% (Actual Size)</strong> +{' '}
            <strong>พิมพ์ 2 หน้า → พลิกตามขอบยาว (Flip on long edge)</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {physicalSheetCount > 1 && (
            <button
              type="button"
              onClick={onPrintTestSheet}
              disabled={isExporting}
              className="px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200/80 border border-amber-300 text-amber-950 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
              title="สั่งพิมพ์ทดสอบเฉพาะแผ่นที่ 1 (หน้า 1–2) เพื่อส่องไฟตรวจกรอบหน้า–หลังก่อนพิมพ์จริงทั้งหมด"
            >
              <FlaskConical className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>ทดสอบพิมพ์ 1 แผ่น</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsGuideOpen((v) => !v)}
            aria-expanded={isGuideOpen}
            className={`px-2.5 py-1.5 rounded-xl border font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer transition ${
              isGuideOpen
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700 shadow-2xs'
                : 'bg-white hover:bg-emerald-100/80 text-emerald-900 border-emerald-300'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>{isGuideOpen ? 'ซ่อนวิธีพิมพ์' : 'วิธีสั่งพิมพ์ & ตั้งค่า'}</span>
            {isGuideOpen ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>

          {!isSettingsOpen && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-100/70 border border-emerald-300 text-emerald-900 font-bold text-[11px] shrink-0 cursor-pointer transition"
            >
              ปรับชดเชย มม.
            </button>
          )}
        </div>
      </div>

      {/* Expandable Step-by-Step Guide Panel */}
      {isGuideOpen && (
        <div className="border-t border-emerald-200 bg-white/95 p-3.5 sm:p-4 space-y-3.5 text-[11.5px] text-slate-700 animate-in fade-in duration-150">
          {/* Quick Status Summary Strip */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] bg-emerald-50/80 border border-emerald-200/80 rounded-xl px-3 py-2 text-emerald-950">
            <span className="font-extrabold text-emerald-900">สถานะปัจจุบัน:</span>
            <span className="px-2 py-0.5 rounded-md bg-white border border-emerald-200 font-semibold">
              หน้าคี่ (ด้านหน้า): เรียง {frontOrder}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white border border-amber-200 font-semibold text-amber-900">
              หน้าคู่ (ด้านหลังประกบ): เรียง {backOrder} • {backStyleLabel}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700">
              วิธีคล้องคอ: {holderMode === 'DIRECT_PUNCH' ? 'เคลือบเจาะรู (เว้นบน 11 มม.)' : 'ใส่ซองพลาสติก'}
            </span>
          </div>

          {/* 2-Column Practical Guide Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Step 1: 2 Printing Methods */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[11px] flex items-center justify-center shrink-0">
                  1
                </span>
                <span>เลือกวิธีสั่งพิมพ์ (2 ช่องทาง)</span>
              </div>
              <div className="space-y-2 leading-relaxed">
                <div className="bg-white rounded-lg border border-slate-200/80 p-2">
                  <div className="font-bold text-purple-900 flex items-center gap-1">
                    <Printer className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                    <span>วิธีที่ 1: กดปุ่ม &quot;สั่งพิมพ์ A4&quot; (พิมพ์ตรงจากเบราว์เซอร์)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    เหมาะสำหรับสั่งพิมพ์ออกเครื่องพิมพ์ที่ต่อกับเครื่องนี้โดยตรง แนะนำใช้ <strong>Google Chrome</strong> หรือ <strong>Microsoft Edge</strong>
                  </p>
                </div>

                <div className="bg-white rounded-lg border border-emerald-200/90 p-2">
                  <div className="font-bold text-emerald-900 flex items-center gap-1">
                    <FileDown className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>วิธีที่ 2: กด &quot;ดาวน์โหลด → บันทึกเป็นไฟล์ PDF&quot; (แนะนำ)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    เหมาะสำหรับส่งไฟล์ไปพิมพ์ที่เครื่องถ่ายเอกสาร/ร้านพิมพ์ ไฟล์จะเรียงหน้าสลับคู่ไว้ให้แล้ว (หน้า 1 หน้า / หน้า 2 หลังประกบ / หน้า 3 หน้า / หน้า 4 หลังประกบ…) เปิดด้วย <strong>Adobe Acrobat</strong> หรือเบราว์เซอร์แล้วสั่งพิมพ์
                  </p>
                </div>
              </div>
            </div>

            {/* Step 2: Mandatory Printer Settings Checklist */}
            <div className="rounded-xl border border-blue-200/90 bg-blue-50/40 p-3 space-y-2">
              <div className="font-extrabold text-blue-950 text-xs flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] flex items-center justify-center shrink-0">
                  2
                </span>
                <span>ตั้งค่าหน้าต่างเครื่องพิมพ์ (ต้องเช็คทุกข้อ)</span>
              </div>
              <ul className="space-y-1.5 text-[11px] leading-snug">
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>ขนาดกระดาษ (Paper size):</strong> เลือก{' '}
                    <code className="px-1 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-900">
                      A4 (210 × 297 มม.)
                    </code>
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>แนวกระดาษ (Layout):</strong> เลือก{' '}
                    <code className="px-1 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-900">
                      แนวตั้ง (Portrait)
                    </code>{' '}
                    เสมอ
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>มาตราส่วน (Scale):</strong> เลือก{' '}
                    <code className="px-1 py-0.5 rounded bg-amber-100 border border-amber-300 font-bold text-amber-950">
                      ขนาดจริง 100% / Actual Size
                    </code>{' '}
                    <span className="text-rose-700 font-bold">(ห้ามเลือก Fit to page / พอดีหน้า)</span>
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>ระยะขอบ (Margins):</strong> เลือก{' '}
                    <code className="px-1 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-900">
                      ไม่มี (None / 0 มม.)
                    </code>{' '}
                    (ระบบเว้นขอบสมมาตร {A4_BADGE_MARGIN_MM} มม. ไว้แล้ว)
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>พิมพ์ 2 หน้า (Two-sided / Duplex):</strong> เปิดใช้งาน → เลือก{' '}
                    <code className="px-1 py-0.5 rounded bg-emerald-100 border border-emerald-300 font-bold text-emerald-950">
                      พลิกตามขอบยาว (Flip on long edge)
                    </code>
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>ตัวเลือกเสริม (Options):</strong> ติ๊กเปิด{' '}
                    <code className="px-1 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-900">
                      กราฟิกพื้นหลัง (Background graphics)
                    </code>{' '}
                    และปิด <em>หัว/ท้ายกระดาษ (Headers &amp; footers)</em>
                  </span>
                </li>
              </ul>
            </div>

            {/* Step 3: Paper Specs & Test Print */}
            <div className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-3 space-y-2">
              <div className="font-extrabold text-amber-950 text-xs flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-amber-600 text-white text-[11px] flex items-center justify-center shrink-0">
                  3
                </span>
                <Layers className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>แนะนำกระดาษ &amp; ทดสอบพิมพ์ 1 แผ่นก่อน</span>
              </div>
              <ul className="space-y-1.5 text-[11px] leading-relaxed list-disc pl-4 text-slate-700">
                <li>
                  <strong>ทดสอบพิมพ์ 1 แผ่นก่อนสั่งทั้งหมด:</strong> ในหน้าต่างพิมพ์ เลือกช่วงหน้า{' '}
                  <code className="px-1 py-0.5 rounded bg-white border border-amber-200 font-bold text-amber-950">
                    1–2
                  </code>{' '}
                  (ได้ 1 แผ่น หน้า–หลัง) แล้วนำไปส่องกับแสงไฟเช็คว่ากรอบหน้า–หลังซ้อนทับตรงกันก่อนสั่งพิมพ์ครบ{' '}
                  {physicalSheetCount} แผ่น
                </li>
                <li>
                  <strong>ความหนากระดาษที่แนะนำ:</strong>{' '}
                  {holderMode === 'DIRECT_PUNCH'
                    ? 'โหมดเคลือบเจาะรูแนะนำกระดาษการ์ด/อาร์ต 180–230 แกรม + แผ่นเคลือบ 100–125 ไมครอน แล้วเจาะรูตามรอยเล็งด้านบน'
                    : 'โหมดใส่ซองพลาสติกแนะนำกระดาษการ์ดขาว/อาร์ตมัน 160–200 แกรม (ตัดง่าย ใส่ซองสวย ไม่หนาเกินไป)'}
                </li>
                <li>
                  <strong>ตั้งชนิดกระดาษใน Printer Properties:</strong> หากใช้กระดาษหนา 180 แกรมขึ้นไป ให้เลือก{' '}
                  <strong>Paper Type = Cardstock / Thick / Heavy</strong> เพื่อให้หมึกติดแน่นและกระดาษไม่ติด
                </li>
              </ul>
            </div>

            {/* Step 4: Troubleshooting & Manual Duplex Fallback */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
              <div className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-slate-700 text-white text-[11px] flex items-center justify-center shrink-0">
                  4
                </span>
                <Wrench className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span>แก้ปัญหาหน้า–หลังเยื้อง / ไม่มีเครื่องพิมพ์ 2 หน้า</span>
              </div>
              <ul className="space-y-1.5 text-[11px] leading-relaxed text-slate-700">
                <li className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>ด้านหลังเยื้องซ้าย–ขวา หรือ บน–ล่าง:</strong> กด{' '}
                    <strong>ปรับแต่งป้าย → ชดเชยระยะด้านหลัง</strong> (ปรับได้ ±{MAX_BACK_OFFSET_MM} มม. ทีละ 0.5 มม. ระบบจำค่าให้เครื่องนี้) เช่น ด้านหลังเยื้องไปทางซ้าย 1 มม. → ปรับ{' '}
                    <code className="px-1 rounded bg-white border border-slate-200 font-bold">X = +1 มม.</code> / เยื้องขึ้นบน 1 มม. → ปรับ{' '}
                    <code className="px-1 rounded bg-white border border-slate-200 font-bold">Y = +1 มม.</code>
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>ด้านหลังกลับหัว:</strong> เปลี่ยนการตั้งค่า Duplex จาก <em>Short edge</em> เป็น{' '}
                    <strong>พลิกตามขอบยาว (Flip on long edge)</strong>
                  </span>
                </li>
                <li className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>กรณีเครื่องพิมพ์ไม่มีโหมด 2 หน้าอัตโนมัติ:</strong> เลือกโหมดด้านบนเป็น{' '}
                    <strong>หน้า ({frontOrder})</strong> สั่งพิมพ์ทั้งหมดก่อน → กลับกระดาษใส่ถาดตามแนวตั้ง → สลับเป็น{' '}
                    <strong>หลัง ({backOrder})</strong> แล้วสั่งพิมพ์ซ้ำ (แนะนำทดลอง 1 แผ่นเพื่อเช็คทิศทางหัวกระดาษก่อน)
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Quick Action Footer inside Guide */}
          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10.5px] text-slate-500">
              💡 คู่มือนี้จะถูกซ่อนอัตโนมัติเมื่อสั่งพิมพ์หรือบันทึกเป็น PDF/PNG
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleCropMarks}
                aria-pressed={showCropMarks}
                className={`px-2.5 py-1.5 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition ${
                  showCropMarks
                    ? 'bg-emerald-100 hover:bg-emerald-200 border-emerald-300 text-emerald-950'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                }`}
                title="เปิด/ปิดเส้นมาร์กตัดขอบกระดาษ A4 (Crop Marks) สำหรับเครื่องตัดกิโยติน"
              >
                <Scissors className="w-3.5 h-3.5 shrink-0" />
                <span>เส้นเล็งตัด: {showCropMarks ? 'เปิด' : 'ปิด'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-purple-700" />
                <span>ชดเชย มม. / ด้านหลัง</span>
              </button>
              <button
                type="button"
                onClick={onPrintTestSheet}
                disabled={isExporting}
                className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-950 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
              >
                <FlaskConical className="w-3.5 h-3.5 text-amber-700" />
                <span>ทดสอบพิมพ์ 1 แผ่น (หน้า 1–2)</span>
              </button>
              <button
                type="button"
                onClick={onExportPdf}
                disabled={isExporting}
                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>บันทึก PDF (2 หน้า)</span>
              </button>
              <button
                type="button"
                onClick={onPrint}
                disabled={isExporting}
                className="px-2.5 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>สั่งพิมพ์ทั้งหมด</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
