'use client';

import React from 'react';
import {
  X,
  SlidersHorizontal,
  Sparkles,
  Grid,
  Palette,
  Image as ImageIcon,
  Upload,
  Type,
  QrCode as QrCodeIcon,
  Tag,
  Move,
  RotateCcw,
  Scissors,
  Square,
  Frame,
} from 'lucide-react';
import type {
  BadgeLayoutMode,
  BadgeOrientation,
  BadgeHolderMode,
  BadgePrintSideMode,
  BadgeDuplexBackStyle,
  BadgeColorTheme,
  BadgeFrameColor,
  BadgeFontSize,
  QrScaleMode,
  BadgeNoQrCustomSettings,
  BadgePresetId,
  BadgeBackOffsetMm,
} from './types';
import {
  BADGE_FRAME_COLOR_OPTIONS,
  DEFAULT_NO_QR_SETTINGS,
  DEFAULT_BACK_OFFSET_MM,
  MAX_BACK_OFFSET_MM,
} from './types';
import type { WatermarkMode } from '@/hooks/useWatermarkSettings';

interface VipassanaBadgeSettingsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyPreset: (presetId: BadgePresetId) => void;
  layoutMode: BadgeLayoutMode;
  setLayoutMode: (m: BadgeLayoutMode) => void;
  orientation: BadgeOrientation;
  setOrientation: (o: BadgeOrientation) => void;
  holderMode: BadgeHolderMode;
  setHolderMode: (m: BadgeHolderMode) => void;
  printSideMode: BadgePrintSideMode;
  duplexBackStyle: BadgeDuplexBackStyle;
  setDuplexBackStyle: (s: BadgeDuplexBackStyle) => void;
  backOffsetMm: BadgeBackOffsetMm;
  onBackOffsetChange: (offset: BadgeBackOffsetMm) => void;
  showCropMarks?: boolean;
  onToggleCropMarks?: (val: boolean) => void;
  showInnerFrame?: boolean;
  onToggleInnerFrame?: (val: boolean) => void;
  frameColor?: BadgeFrameColor;
  onFrameColorChange?: (color: BadgeFrameColor) => void;
  showCutLine?: boolean;
  onToggleCutLine?: (val: boolean) => void;
  watermarkMode: WatermarkMode;
  setWatermarkMode: (m: WatermarkMode) => void;
  watermarkOpacity: number;
  setWatermarkOpacity: (op: number) => void;
  customWatermarkUrl: string;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  clearCustomWatermark: () => void;
  qrScale: QrScaleMode;
  setQrScale: (s: QrScaleMode) => void;
  colorTheme: BadgeColorTheme;
  setColorTheme: (t: BadgeColorTheme) => void;
  fontSize: BadgeFontSize;
  setFontSize: (s: BadgeFontSize) => void;
  showScanPass: boolean;
  setShowScanPass: (v: boolean) => void;
  showStudentName: boolean;
  setShowStudentName: (v: boolean) => void;
  showStudentCode?: boolean;
  setShowStudentCode?: (v: boolean) => void;
  showVasa?: boolean;
  setShowVasa?: (v: boolean) => void;
  showQrCode: boolean;
  setShowQrCode: (v: boolean) => void;
  noQrSettings: BadgeNoQrCustomSettings;
  setNoQrSettings: React.Dispatch<React.SetStateAction<BadgeNoQrCustomSettings>>;
  headerProjectTitle: string;
  setHeaderProjectTitle: (val: string) => void;
  defaultEventYearTh?: string;
  footerLocationText: string;
  setFooterLocationText: (val: string) => void;
}

export const VipassanaBadgeSettingsDrawer: React.FC<VipassanaBadgeSettingsDrawerProps> = ({
  isOpen,
  onClose,
  onApplyPreset,
  layoutMode,
  setLayoutMode,
  orientation,
  setOrientation,
  holderMode,
  setHolderMode,
  printSideMode,
  duplexBackStyle,
  setDuplexBackStyle,
  backOffsetMm,
  onBackOffsetChange,
  showCropMarks = false,
  onToggleCropMarks,
  showInnerFrame = false,
  onToggleInnerFrame,
  frameColor = 'EMERALD',
  onFrameColorChange,
  showCutLine = true,
  onToggleCutLine,
  watermarkMode,
  setWatermarkMode,
  watermarkOpacity,
  setWatermarkOpacity,
  customWatermarkUrl,
  fileInputRef,
  handleFileUpload,
  clearCustomWatermark,
  qrScale,
  setQrScale,
  colorTheme,
  setColorTheme,
  fontSize,
  setFontSize,
  showScanPass,
  setShowScanPass,
  showStudentName,
  setShowStudentName,
  showStudentCode = false,
  setShowStudentCode,
  showVasa = false,
  setShowVasa,
  showQrCode,
  setShowQrCode,
  noQrSettings,
  setNoQrSettings,
  headerProjectTitle,
  setHeaderProjectTitle,
  defaultEventYearTh,
  footerLocationText,
  setFooterLocationText,
}) => {
  if (!isOpen) return null;

  const showNoQrSizer =
    !showQrCode || (printSideMode === 'DUPLEX_BOTH' && duplexBackStyle === 'NO_QR_TEXT');

  const isSleeveDuplexActive =
    layoutMode === 'NINE_3X3_PER_PAGE' &&
    orientation === 'VERTICAL' &&
    holderMode === 'PLASTIC_SLEEVE' &&
    printSideMode === 'DUPLEX_BOTH' &&
    duplexBackStyle === 'NO_QR_TEXT';

  const isPunchDuplexActive =
    layoutMode === 'NINE_3X3_PER_PAGE' &&
    orientation === 'VERTICAL' &&
    holderMode === 'DIRECT_PUNCH' &&
    printSideMode === 'DUPLEX_BOTH' &&
    duplexBackStyle === 'NO_QR_TEXT';

  const isSingleFrontActive =
    layoutMode === 'NINE_3X3_PER_PAGE' &&
    orientation === 'VERTICAL' &&
    holderMode === 'PLASTIC_SLEEVE' &&
    printSideMode === 'FRONT' &&
    showQrCode;

  return (
    <aside className="w-full lg:w-[340px] shrink-0 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col max-h-[55vh] lg:max-h-none overflow-hidden print:hidden shadow-inner">
      {/* Drawer Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-purple-700" />
          <span className="font-extrabold text-slate-900 text-xs sm:text-sm">
            ปรับแต่งป้ายคล้องคอ
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition cursor-pointer"
          title="ปิดแผงปรับแต่งเพื่อดูตัวอย่างเต็มจอ"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Settings Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-xs">
        {/* 0. 1-Click Presets */}
        <section className="space-y-2">
          <div className="text-[11px] font-extrabold text-purple-900 uppercase tracking-wide flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>ชุดตั้งค่าสำเร็จรูป (คลิกเดียวพร้อมพิมพ์)</span>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => onApplyPreset('SLEEVE_DUPLEX')}
              className={`w-full text-left px-3 py-2 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                isSleeveDuplexActive
                  ? 'bg-purple-50 border-purple-400 ring-1 ring-purple-300'
                  : 'bg-slate-50/70 border-slate-200 hover:bg-purple-50/50 hover:border-purple-200'
              }`}
            >
              <div>
                <div className="font-bold text-slate-900">🪪 มาตรฐานใส่ซอง (2 หน้าอัตโนมัติ)</div>
                <div className="text-[10.5px] text-slate-500">9 ป้าย/หน้า • แนวตั้ง • หน้า QR / หลังข้อความใหญ่</div>
              </div>
              {isSleeveDuplexActive && (
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-purple-600 text-white shrink-0">
                  ใช้งานอยู่
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onApplyPreset('PUNCH_DUPLEX')}
              className={`w-full text-left px-3 py-2 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                isPunchDuplexActive
                  ? 'bg-orange-50 border-orange-400 ring-1 ring-orange-300'
                  : 'bg-slate-50/70 border-slate-200 hover:bg-orange-50/50 hover:border-orange-200'
              }`}
            >
              <div>
                <div className="font-bold text-slate-900">🕳️ เคลือบเจาะรูที่บัตร (2 หน้าอัตโนมัติ)</div>
                <div className="text-[10.5px] text-slate-500">9 ป้าย/หน้า • เว้นขอบบน 11 มม. + รอยเล็งเจาะรู</div>
              </div>
              {isPunchDuplexActive && (
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-orange-600 text-white shrink-0">
                  ใช้งานอยู่
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onApplyPreset('SINGLE_FRONT')}
              className={`w-full text-left px-3 py-2 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                isSingleFrontActive
                  ? 'bg-teal-50 border-teal-400 ring-1 ring-teal-300'
                  : 'bg-slate-50/70 border-slate-200 hover:bg-teal-50/50 hover:border-teal-200'
              }`}
            >
              <div>
                <div className="font-bold text-slate-900">📄 พิมพ์หน้าเดียว (มี QR + ชื่อครบ)</div>
                <div className="text-[10.5px] text-slate-500">9 ป้าย/หน้า • แนวตั้ง • ใส่ซองพลาสติก</div>
              </div>
              {isSingleFrontActive && (
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-md bg-teal-600 text-white shrink-0">
                  ใช้งานอยู่
                </span>
              )}
            </button>
          </div>
        </section>

        <hr className="border-slate-200" />

        {/* 1. Layout & Physical Mounting */}
        <section className="space-y-2.5">
          <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
            <Grid className="w-3.5 h-3.5 text-blue-600" />
            <span>1. รูปแบบและการจัดหน้า A4</span>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600">จำนวนป้ายต่อหน้า A4</label>
            <select
              value={layoutMode}
              onChange={(e) => setLayoutMode(e.target.value as BadgeLayoutMode)}
              className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-slate-300 font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500/20 cursor-pointer"
            >
              <option value="NINE_3X3_PER_PAGE">🌟 9 ป้าย/หน้า (3×3 - แนะนำป้ายแนวตั้ง)</option>
              <option value="TWELVE_4X3_PER_PAGE">✨ 12 ป้าย/หน้า (3×4 - เต็มหน้า)</option>
              <option value="TWELVE_3X4_PER_PAGE">12 ป้าย/หน้า (4×3 - กะทัดรัด)</option>
              <option value="EIGHT_PER_PAGE">8 ป้าย/หน้า (4×2 - 7×10 ซม.)</option>
              <option value="SIX_PER_PAGE">6 ป้าย/หน้า (3×2 - 8.5×11 ซม.)</option>
              <option value="FOUR_PER_PAGE">4 ป้าย/หน้า (2×2 - 10×14 ซม.)</option>
              <option value="TEN_PER_PAGE">10 ป้าย/หน้า (5×2 - นามบัตร 5.5×9 ซม.)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">ทิศทางป้าย</label>
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 border border-slate-200 gap-0.5">
                <button
                  type="button"
                  onClick={() => setOrientation('VERTICAL')}
                  className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    orientation === 'VERTICAL'
                      ? 'bg-white text-purple-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  แนวตั้ง
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('HORIZONTAL')}
                  className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    orientation === 'HORIZONTAL'
                      ? 'bg-white text-purple-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  แนวนอน
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                <Tag className="w-3 h-3 text-teal-600" />
                <span>วิธีคล้องคอ</span>
              </label>
              <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 border border-slate-200 gap-0.5">
                <button
                  type="button"
                  onClick={() => setHolderMode('PLASTIC_SLEEVE')}
                  className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    holderMode === 'PLASTIC_SLEEVE'
                      ? 'bg-teal-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="สำหรับใส่ซองพลาสติกคล้องคอ"
                >
                  ใส่ซอง
                </button>
                <button
                  type="button"
                  onClick={() => setHolderMode('DIRECT_PUNCH')}
                  className={`py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    holderMode === 'DIRECT_PUNCH'
                      ? 'bg-orange-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title="เว้นขอบบน ~11 มม. พร้อมรอยเล็งเจาะรูรี"
                >
                  เจาะรู
                </button>
              </div>
            </div>
          </div>

          {onToggleCropMarks && (
            <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100/70 cursor-pointer transition">
              <div className="flex items-center gap-2 min-w-0">
                <Scissors className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 text-[11px]">
                    เส้นเล็งตัดกระดาษ (Crop Marks)
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    ขีดเล็งขอบ A4 สำหรับตัดด้วยกิโยติน/คัตเตอร์
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={showCropMarks}
                onChange={(e) => onToggleCropMarks(e.target.checked)}
                className="rounded text-purple-600 w-4 h-4 cursor-pointer shrink-0"
              />
            </label>
          )}

          {/* Inner Colored Decorative Frame + Outer Dashed Cut Line Controls */}
          {(onToggleInnerFrame || onToggleCutLine) && (
            <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/90 p-2.5 space-y-2">
              {onToggleInnerFrame && (
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <div className="flex items-center gap-2 min-w-0">
                    <Frame className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-emerald-950 text-[11px]">
                        กรอบสีด้านในป้าย (Inner Frame)
                      </div>
                      <div className="text-[10px] text-emerald-800/90 leading-snug">
                        อยู่ด้านในเส้นประ ตัดตามเส้นประแล้วได้กรอบสีสวยรอบป้าย
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showInnerFrame}
                    onChange={(e) => onToggleInnerFrame(e.target.checked)}
                    className="rounded text-emerald-600 w-4 h-4 cursor-pointer shrink-0"
                  />
                </label>
              )}

              {showInnerFrame && onFrameColorChange && (
                <div className="pt-1.5 border-t border-emerald-200/80 space-y-1.5">
                  <div className="text-[10.5px] font-bold text-emerald-900">
                    สีกรอบป้าย:
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BADGE_FRAME_COLOR_OPTIONS.map((opt) => {
                      const active = frameColor === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onFrameColorChange(opt.value)}
                          aria-pressed={active}
                          className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[10.5px] font-bold transition cursor-pointer text-left ${
                            active
                              ? 'bg-white border-emerald-500 text-emerald-950 ring-1 ring-emerald-400 shadow-2xs'
                              : 'bg-white/80 border-slate-200 text-slate-700 hover:bg-white hover:border-emerald-300'
                          }`}
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.swatchClass}`}
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {opt.labelTh.replace(/^[^\s]+\s/, '')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {onToggleCutLine && (
                <label className="flex items-center justify-between gap-2 pt-1.5 border-t border-emerald-200/80 cursor-pointer">
                  <div className="flex items-center gap-2 min-w-0">
                    <Square className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 text-[11px]">
                        เส้นประตัดรอบนอก (Dashed Cut Line)
                      </div>
                      <div className="text-[10px] text-slate-600 leading-snug">
                        เส้นประสีเทาสำหรับเป็นแนวตัดแบ่งแต่ละป้าย
                      </div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={showCutLine}
                    onChange={(e) => onToggleCutLine(e.target.checked)}
                    className="rounded text-purple-600 w-4 h-4 cursor-pointer shrink-0"
                  />
                </label>
              )}
            </div>
          )}

          {printSideMode === 'DUPLEX_BOTH' && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-emerald-800">
                รูปแบบด้านหลัง (สำหรับโหมด 2 หน้าอัตโนมัติ)
              </label>
              <select
                value={duplexBackStyle}
                onChange={(e) => setDuplexBackStyle(e.target.value as BadgeDuplexBackStyle)}
                className="w-full px-2.5 py-1.5 bg-emerald-50/70 rounded-lg border border-emerald-300 font-bold text-emerald-950 focus:outline-none cursor-pointer"
              >
                <option value="NO_QR_TEXT">ข้อความใหญ่ (ปิด QR - แนะนำ)</option>
                <option value="SAME_AS_FRONT">เหมือนด้านหน้า</option>
                <option value="WITH_QR">แสดง QR Code ทั้ง 2 ด้าน</option>
              </select>
            </div>
          )}

          {(printSideMode === 'BACK_MIRROR' || printSideMode === 'DUPLEX_BOTH') && (
            <div className="space-y-2 rounded-xl bg-sky-50/80 border border-sky-200 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-sky-950 flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span>ชดเชยระยะด้านหลัง (แก้เครื่องพิมพ์เยื้อง)</span>
                </span>
                {(backOffsetMm.xMm !== 0 || backOffsetMm.yMm !== 0) && (
                  <button
                    type="button"
                    onClick={() => onBackOffsetChange(DEFAULT_BACK_OFFSET_MM)}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-sky-800 hover:underline cursor-pointer shrink-0"
                    title="คืนค่าระยะชดเชยเป็น 0 มม."
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>รีเซ็ต 0</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {/* Horizontal X Offset */}
                <div className="bg-white rounded-lg border border-sky-200 p-1.5 space-y-1">
                  <div className="text-[10px] font-bold text-slate-600 text-center">
                    ซ้าย / ขวา (X)
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onBackOffsetChange({
                          ...backOffsetMm,
                          xMm: backOffsetMm.xMm - 0.5,
                        })
                      }
                      disabled={backOffsetMm.xMm <= -MAX_BACK_OFFSET_MM}
                      className="w-6 h-6 rounded-md bg-slate-100 hover:bg-sky-100 text-slate-800 font-black text-xs flex items-center justify-center cursor-pointer disabled:opacity-40"
                      title="เลื่อนด้านหลังไปทางซ้าย 0.5 มม."
                    >
                      −
                    </button>
                    <span className="font-mono font-extrabold text-[11px] text-sky-950">
                      {backOffsetMm.xMm > 0 ? `+${backOffsetMm.xMm}` : backOffsetMm.xMm} มม.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onBackOffsetChange({
                          ...backOffsetMm,
                          xMm: backOffsetMm.xMm + 0.5,
                        })
                      }
                      disabled={backOffsetMm.xMm >= MAX_BACK_OFFSET_MM}
                      className="w-6 h-6 rounded-md bg-slate-100 hover:bg-sky-100 text-slate-800 font-black text-xs flex items-center justify-center cursor-pointer disabled:opacity-40"
                      title="เลื่อนด้านหลังไปทางขวา 0.5 มม."
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Vertical Y Offset */}
                <div className="bg-white rounded-lg border border-sky-200 p-1.5 space-y-1">
                  <div className="text-[10px] font-bold text-slate-600 text-center">
                    ขึ้น / ลง (Y)
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onBackOffsetChange({
                          ...backOffsetMm,
                          yMm: backOffsetMm.yMm - 0.5,
                        })
                      }
                      disabled={backOffsetMm.yMm <= -MAX_BACK_OFFSET_MM}
                      className="w-6 h-6 rounded-md bg-slate-100 hover:bg-sky-100 text-slate-800 font-black text-xs flex items-center justify-center cursor-pointer disabled:opacity-40"
                      title="เลื่อนด้านหลังขึ้นบน 0.5 มม."
                    >
                      −
                    </button>
                    <span className="font-mono font-extrabold text-[11px] text-sky-950">
                      {backOffsetMm.yMm > 0 ? `+${backOffsetMm.yMm}` : backOffsetMm.yMm} มม.
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onBackOffsetChange({
                          ...backOffsetMm,
                          yMm: backOffsetMm.yMm + 0.5,
                        })
                      }
                      disabled={backOffsetMm.yMm >= MAX_BACK_OFFSET_MM}
                      className="w-6 h-6 rounded-md bg-slate-100 hover:bg-sky-100 text-slate-800 font-black text-xs flex items-center justify-center cursor-pointer disabled:opacity-40"
                      title="เลื่อนด้านหลังลงล่าง 0.5 มม."
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-[10px] text-sky-900/90 leading-relaxed">
                ใช้เมื่อเครื่องพิมพ์ดึงกระดาษด้านหลังเยื้อง (ปรับได้ ±{MAX_BACK_OFFSET_MM} มม. ทีละ 0.5 มม. และจำค่าไว้ให้เครื่องนี้อัตโนมัติ) • อย่าลืมตั้งเครื่องพิมพ์เป็น <strong>ขนาดจริง 100%</strong>
              </p>
            </div>
          )}
        </section>

        <hr className="border-slate-200" />

        {/* 2. Visual Design & Text */}
        <section className="space-y-2.5">
          <div className="text-[11px] font-extrabold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-amber-600" />
            <span>2. ดีไซน์ สีสัน และข้อความ</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600">สีธีมข้อความ</label>
              <select
                value={colorTheme}
                onChange={(e) => setColorTheme(e.target.value as BadgeColorTheme)}
                className="w-full px-2 py-1.5 bg-white rounded-lg border border-slate-300 font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="GOLD">🟡 เหลืองทอง</option>
                <option value="PURPLE">🟣 ม่วง มจร</option>
                <option value="NAVY">🔵 น้ำเงินกรมท่า</option>
                <option value="CRIMSON">🔴 แดงเลือดหมู</option>
                <option value="CLASSIC_BLACK">⚫ ขาว-ดำ</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                <Type className="w-3 h-3 text-slate-500" />
                <span>ขนาดฟอนต์</span>
              </label>
              <select
                value={fontSize}
                onChange={(e) => setFontSize(e.target.value as BadgeFontSize)}
                className="w-full px-2 py-1.5 bg-white rounded-lg border border-slate-300 font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="SMALL">เล็ก (กะทัดรัด)</option>
                <option value="MEDIUM">ปกติ (แนะนำ)</option>
                <option value="LARGE">ใหญ่ (อ่านง่าย)</option>
                <option value="XLARGE">ใหญ่มาก (XL)</option>
                <option value="XXLARGE">ใหญ่พิเศษ (XXL)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                <QrCodeIcon className="w-3 h-3 text-emerald-600" />
                <span>ขนาด QR Code</span>
              </label>
              <select
                value={qrScale}
                onChange={(e) => setQrScale(e.target.value as QrScaleMode)}
                className="w-full px-2 py-1.5 bg-white rounded-lg border border-slate-300 font-bold text-emerald-950 focus:outline-none cursor-pointer"
              >
                <option value="1X">ปกติ 1.0x</option>
                <option value="1.5X">กลาง 1.5x</option>
                <option value="2X">ใหญ่ 2.0x (แนะนำ)</option>
                <option value="2.5X">ใหญ่สุด 2.5x</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                <ImageIcon className="w-3 h-3 text-purple-600" />
                <span>ลายน้ำพื้นหลัง</span>
              </label>
              <select
                value={watermarkMode}
                onChange={(e) => {
                  const mode = e.target.value as WatermarkMode;
                  setWatermarkMode(mode);
                  if (mode === 'CUSTOM' && !customWatermarkUrl) {
                    fileInputRef.current?.click();
                  }
                }}
                className="w-full px-2 py-1.5 bg-white rounded-lg border border-slate-300 font-bold text-purple-950 focus:outline-none cursor-pointer"
              >
                <option value="MCU_LOGO">☸️ ตรา มจร</option>
                <option value="CUSTOM">🖼️ อัปโหลดเอง</option>
                <option value="NONE">🚫 ไม่ใส่ลายน้ำ</option>
              </select>
            </div>
          </div>

          {watermarkMode !== 'NONE' && (
            <div className="flex items-center gap-2 bg-purple-50/70 px-2.5 py-1.5 rounded-lg border border-purple-200/80">
              <span className="text-[11px] font-semibold text-purple-900 shrink-0">ความเข้มลายน้ำ:</span>
              <select
                value={watermarkOpacity}
                onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                className="flex-1 bg-white px-2 py-0.5 rounded border border-purple-200 text-[11px] font-bold text-purple-950 focus:outline-none cursor-pointer"
              >
                <option value={0.05}>จางมาก (5%)</option>
                <option value={0.1}>พอดี (10% แนะนำ)</option>
                <option value={0.15}>ชัดเจน (15%)</option>
                <option value={0.22}>เข้ม (22%)</option>
              </select>
              {watermarkMode === 'CUSTOM' && (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="p-1 rounded bg-purple-600 hover:bg-purple-700 text-white transition cursor-pointer"
                    title="อัปโหลดภาพพื้นหลังใหม่"
                  >
                    <Upload className="w-3.5 h-3.5" />
                  </button>
                  {customWatermarkUrl && (
                    <button
                      type="button"
                      onClick={clearCustomWatermark}
                      className="p-1 rounded text-rose-600 hover:bg-rose-100 transition cursor-pointer"
                      title="ลบภาพที่อัปโหลด"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          {/* Visibility Toggles */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => setShowQrCode(!showQrCode)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                showQrCode
                  ? 'bg-purple-50 border-purple-300 text-purple-900'
                  : 'bg-slate-100 border-slate-300 text-slate-600'
              }`}
            >
              QR Code: {showQrCode ? 'เปิด' : 'ปิด'}
            </button>

            <button
              type="button"
              onClick={() => setShowStudentName(!showStudentName)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                showStudentName
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : 'bg-slate-100 border-slate-300 text-slate-600'
              }`}
            >
              ชื่อนิสิต: {showStudentName ? 'เปิด' : 'ปิด'}
            </button>

            <button
              type="button"
              onClick={() => setShowScanPass(!showScanPass)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                showScanPass
                  ? 'bg-blue-50 border-blue-300 text-blue-900'
                  : 'bg-slate-100 border-slate-300 text-slate-600'
              }`}
            >
              SCAN PASS: {showScanPass ? 'เปิด' : 'ปิด'}
            </button>

            {orientation === 'HORIZONTAL' && setShowStudentCode && (
              <button
                type="button"
                onClick={() => setShowStudentCode(!showStudentCode)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  showStudentCode
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
                    : 'bg-slate-100 border-slate-300 text-slate-600'
                }`}
              >
                รหัสนิสิต: {showStudentCode ? 'เปิด' : 'ปิด'}
              </button>
            )}

            {orientation === 'HORIZONTAL' && setShowVasa && (
              <button
                type="button"
                onClick={() => setShowVasa(!showVasa)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  showVasa
                    ? 'bg-amber-50 border-amber-300 text-amber-900'
                    : 'bg-slate-100 border-slate-300 text-slate-600'
                }`}
              >
                พรรษา: {showVasa ? 'เปิด' : 'ปิด'}
              </button>
            )}
          </div>

          {/* Custom Header Project Title */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-purple-900">
                ชื่อโครงการ (หัวป้าย)
              </label>
              {headerProjectTitle && (
                <button
                  type="button"
                  onClick={() => setHeaderProjectTitle('')}
                  className="text-[10.5px] font-bold text-rose-600 hover:underline cursor-pointer"
                >
                  คืนค่าอัตโนมัติ
                </button>
              )}
            </div>
            <input
              type="text"
              value={headerProjectTitle}
              maxLength={120}
              onChange={(e) => setHeaderProjectTitle(e.target.value)}
              placeholder={`โครงการปฏิบัติวิปัสสนากัมมัฏฐาน ปี ${defaultEventYearTh || '๒๕๖๙'} (ใช้ | ขึ้นแถวใหม่)`}
              className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-purple-200 text-xs font-semibold text-purple-950 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
          </div>

          {/* Custom Footer Practice Location */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600">
              สถานที่ปฏิบัติ (ท้ายป้าย)
            </label>
            <input
              type="text"
              value={footerLocationText}
              maxLength={100}
              onChange={(e) => setFooterLocationText(e.target.value)}
              placeholder="เช่น อาคารวิปัสสนาธุระ (ใช้ | ขึ้นแถวใหม่)"
              className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-slate-300 text-xs font-semibold text-amber-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>
        </section>

        {/* 3. Large Text Mode (No-QR / Back side) */}
        {showNoQrSizer && (
          <>
            <hr className="border-slate-200" />
            <section className="space-y-2.5 bg-amber-50/70 p-2.5 rounded-xl border border-amber-200">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold text-amber-950">
                  3. ขนาดข้อความโหมดไม่มี QR / ด้านหลัง
                </span>
                <button
                  type="button"
                  onClick={() => setNoQrSettings(DEFAULT_NO_QR_SETTINGS)}
                  className="text-[10.5px] font-bold text-amber-800 hover:underline cursor-pointer"
                >
                  รีเซ็ตแนะนำ
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  setNoQrSettings((prev) => ({
                    ...prev,
                    groupCodeInline: !prev.groupCodeInline,
                  }))
                }
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-[11px] font-bold text-slate-700 cursor-pointer"
              >
                <span>การจัดวางรหัสกลุ่ม:</span>
                <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px]">
                  {noQrSettings.groupCodeInline ? 'ต่อท้ายกลุ่ม' : 'แยกบรรทัด (แนะนำ)'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-0.5">
                  <span className="text-[10.5px] font-semibold text-slate-600">1. ระดับ</span>
                  <select
                    value={noQrSettings.degreeScale}
                    onChange={(e) =>
                      setNoQrSettings((prev) => ({ ...prev, degreeScale: parseFloat(e.target.value) }))
                    }
                    className="w-full px-2 py-1 bg-white rounded-lg border border-amber-200 font-bold text-amber-950 cursor-pointer"
                  >
                    <option value={1.0}>1.0x</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.5}>1.5x</option>
                    <option value={1.75}>1.75x</option>
                    <option value={2.0}>2.0x (แนะนำ)</option>
                    <option value={2.25}>2.25x</option>
                    <option value={2.5}>2.5x</option>
                    <option value={3.0}>3.0x</option>
                  </select>
                </label>

                <label className="space-y-0.5">
                  <span className="text-[10.5px] font-semibold text-slate-600">2. สาขาวิชา</span>
                  <select
                    value={noQrSettings.majorScale}
                    onChange={(e) =>
                      setNoQrSettings((prev) => ({ ...prev, majorScale: parseFloat(e.target.value) }))
                    }
                    className="w-full px-2 py-1 bg-white rounded-lg border border-amber-200 font-bold text-amber-950 cursor-pointer"
                  >
                    <option value={1.0}>1.0x</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.5}>1.5x</option>
                    <option value={1.75}>1.75x</option>
                    <option value={2.0}>2.0x (แนะนำ)</option>
                    <option value={2.25}>2.25x</option>
                    <option value={2.5}>2.5x</option>
                  </select>
                </label>

                <label className="space-y-0.5">
                  <span className="text-[10.5px] font-bold text-emerald-900">3. กลุ่ม</span>
                  <select
                    value={noQrSettings.groupScale}
                    onChange={(e) =>
                      setNoQrSettings((prev) => ({ ...prev, groupScale: parseFloat(e.target.value) }))
                    }
                    className="w-full px-2 py-1 bg-emerald-50 rounded-lg border border-emerald-300 font-black text-emerald-900 cursor-pointer"
                  >
                    <option value={1.0}>1.0x</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.5}>1.5x</option>
                    <option value={1.75}>1.75x</option>
                    <option value={2.0}>2.0x (แนะนำ)</option>
                    <option value={2.25}>2.25x</option>
                    <option value={2.5}>2.5x</option>
                  </select>
                </label>

                <label className="space-y-0.5">
                  <span className="text-[10.5px] font-bold text-blue-900">4. รหัสกลุ่ม</span>
                  <select
                    value={noQrSettings.codeScale}
                    onChange={(e) =>
                      setNoQrSettings((prev) => ({ ...prev, codeScale: parseFloat(e.target.value) }))
                    }
                    className="w-full px-2 py-1 bg-blue-50 rounded-lg border border-blue-300 font-black text-blue-900 cursor-pointer"
                  >
                    <option value={1.5}>1.5x</option>
                    <option value={2.0}>2.0x</option>
                    <option value={2.5}>2.5x (แนะนำ)</option>
                    <option value={3.0}>3.0x (ใหญ่)</option>
                    <option value={3.5}>3.5x</option>
                  </select>
                </label>

                <label className="space-y-0.5">
                  <span className="text-[10.5px] font-bold text-rose-900">5. ชื่อนิสิต</span>
                  <select
                    value={noQrSettings.nameScale}
                    onChange={(e) =>
                      setNoQrSettings((prev) => ({ ...prev, nameScale: parseFloat(e.target.value) }))
                    }
                    className="w-full px-2 py-1 bg-rose-50 rounded-lg border border-rose-300 font-bold text-rose-950 cursor-pointer"
                  >
                    <option value={0.8}>0.8x</option>
                    <option value={1.0}>1.0x (เดิม)</option>
                    <option value={1.25}>1.25x</option>
                    <option value={1.5}>1.5x</option>
                    <option value={1.75}>1.75x</option>
                  </select>
                </label>

                <label className="space-y-0.5">
                  <span className="text-[10.5px] font-semibold text-slate-600">ช่องว่างแถว</span>
                  <select
                    value={noQrSettings.lineGap}
                    onChange={(e) =>
                      setNoQrSettings((prev) => ({ ...prev, lineGap: parseInt(e.target.value, 10) }))
                    }
                    className="w-full px-2 py-1 bg-white rounded-lg border border-slate-300 font-bold text-slate-800 cursor-pointer"
                  >
                    <option value={2}>กระชับมาก (2px)</option>
                    <option value={4}>กระชับ (4px)</option>
                    <option value={6}>พอดี (6px)</option>
                    <option value={8}>โปร่ง (8px)</option>
                    <option value={10}>กว้าง (10px)</option>
                    <option value={14}>กว้างมาก (14px)</option>
                  </select>
                </label>
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
};
