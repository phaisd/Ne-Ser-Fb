'use client';

import React from 'react';
import type { EventRegistration } from '@/types/event';
import {
  type BadgeThemeStyles,
  type BadgeFontScale,
  type BadgeNoQrCustomSettings,
  type BadgeHolderMode,
  DEFAULT_NO_QR_SETTINGS,
  formatBadgeGroupLabel,
  formatBadgeDegree,
  formatBadgeFooterLocation,
  formatBadgeProjectTitle,
} from './types';

interface VipassanaBadgeCardVerticalProps {
  reg: EventRegistration;
  overallIdx: number;
  printCardHeight: string;
  watermarkMode: string;
  activeWatermark: string;
  watermarkOpacity: number;
  systemLogoUrl: string;
  isEnglish: boolean;
  eventYearTh: string;
  eventAcademicYear?: string;
  headerProjectTitle?: string;
  holderMode?: BadgeHolderMode;
  themeConfig: BadgeThemeStyles;
  fontScale: BadgeFontScale;
  qrDimension: number;
  qrCodeUrl?: string;
  showScanPass: boolean;
  showStudentName?: boolean;
  showQrCode?: boolean;
  showCutLine?: boolean;
  showInnerFrame?: boolean;
  innerFrameBorderClass?: string;
  noQrSettings?: BadgeNoQrCustomSettings;
  footerLocationText?: string;
}

export const VipassanaBadgeCardVertical: React.FC<VipassanaBadgeCardVerticalProps> = ({
  reg,
  overallIdx,
  printCardHeight,
  watermarkMode,
  activeWatermark,
  watermarkOpacity,
  systemLogoUrl,
  isEnglish,
  eventYearTh,
  eventAcademicYear,
  headerProjectTitle,
  holderMode = 'PLASTIC_SLEEVE',
  themeConfig,
  fontScale,
  qrDimension,
  qrCodeUrl,
  showScanPass,
  showStudentName = true,
  showQrCode = true,
  showCutLine = true,
  showInnerFrame = false,
  innerFrameBorderClass = 'border-emerald-500',
  noQrSettings = DEFAULT_NO_QR_SETTINGS,
  footerLocationText,
}) => {
  const settings = noQrSettings || DEFAULT_NO_QR_SETTINGS;
  const gNum = reg.groupNumber || (reg.groupName ? parseInt(reg.groupName.replace(/\D/g, ''), 10) : undefined);
  const cardFontClass = isEnglish ? 'badge-font-en' : 'badge-font-th';

  // Strip prefix "สาขาวิชา" or "สาขา" so only the major name is shown
  const cleanedMajor = React.useMemo(() => {
    if (!reg.major) return isEnglish ? 'Buddhist Studies' : 'พระพุทธศาสนา';
    const stripped = reg.major.replace(/^(?:สาขาวิชา|สาขา)\s*:?\s*/gi, '').trim();
    return stripped || (isEnglish ? 'Buddhist Studies' : 'พระพุทธศาสนา');
  }, [reg.major, isEnglish]);

  const projectTitleText = React.useMemo(
    () =>
      formatBadgeProjectTitle({
        customTitle: headerProjectTitle,
        isEnglish,
        eventYearTh,
        eventAcademicYear,
        variant: 'VERTICAL',
      }),
    [headerProjectTitle, isEnglish, eventYearTh, eventAcademicYear]
  );

  return (
    <div
      className={`${cardFontClass} h-full min-h-0 w-full min-w-0 border-2 ${
        showCutLine
          ? 'border-dashed border-slate-300 print:border-slate-300 hover:border-purple-400'
          : 'border-transparent print:border-transparent'
      } rounded-2xl bg-white ${
        showInnerFrame ? 'p-3 sm:p-3.5 print:p-2.5' : 'p-2.5 sm:p-3 print:p-2'
      } print:rounded-2xl flex flex-col justify-between shadow-2xs transition print:break-inside-avoid print:page-break-inside-avoid relative overflow-hidden ${printCardHeight}`}
    >
      {/* Optional Solid Inner Decorative Frame (sits inside the outer dashed cut line so cut badges keep a crisp colored border with zero cut-line marks) */}
      {showInnerFrame && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-[3px] rounded-[13px] border-[2.5px] ${innerFrameBorderClass} z-20`}
        />
      )}

      {/* Background Watermark Layer */}
      {watermarkMode !== 'NONE' && activeWatermark && (
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-0 overflow-hidden"
          style={{ opacity: watermarkOpacity }}
        >
          <img
            src={activeWatermark}
            alt="Watermark"
            className="object-contain max-w-[70%] max-h-[70%] filter grayscale contrast-125"
            crossOrigin="anonymous"
          />
        </div>
      )}

      {/* Optional Direct-Punch Lanyard Slot Guide (Centered top ~11mm clearance, 0mm drift front/back) */}
      {holderMode === 'DIRECT_PUNCH' && (
        <div
          className="w-full h-[28px] print:h-[7.5mm] flex items-center justify-center shrink-0 relative z-10 pb-1"
          aria-label="พื้นที่เจาะรูคล้องสายบัตร"
          title="แนวเจาะช่องรีห้อยบัตร (13×3 มม.) หรือเจาะรูกลมตรงจุดกึ่งกลาง ห่างขอบบน ~5 มม."
        >
          <div className="w-[48px] h-[11px] print:w-[13mm] print:h-[3mm] rounded-full border border-dashed border-slate-400/85 bg-slate-50/75 print:bg-transparent flex items-center justify-center">
            <span className="w-1 h-1 rounded-full bg-slate-400/85" />
          </div>
        </div>
      )}

      {/* 1. Top: Official Header (2-Line Institution beside Emblem + Full-Width Project Title) */}
      <div className={`border-b ${themeConfig.headerBorder} pb-1 shrink-0 relative z-10`}>
        <div className="flex items-center gap-1.5">
          {systemLogoUrl ? (
            <img
              src={systemLogoUrl}
              alt="MCU Logo"
              className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0 rounded-xs"
              crossOrigin="anonymous"
            />
          ) : (
            <span className="text-sm">☸️</span>
          )}
          <div className="min-w-0 flex-1 text-left leading-[1.3]">
            <div className={`${fontScale.headerOrg} font-extrabold ${themeConfig.headerOrg} uppercase tracking-wide break-words leading-[1.35]`}>
              {isEnglish ? 'Faculty of Buddhism • MCU' : 'คณะพุทธศาสตร์ มจร'}
            </div>
            {/* English institution name shrunk to fit on a single line */}
            <div
              className={`${
                isEnglish
                  ? 'text-[6.2px] sm:text-[6.8px] tracking-tight whitespace-nowrap overflow-hidden text-ellipsis leading-none'
                  : fontScale.headerUniv
              } font-bold ${themeConfig.headerUniv} ${isEnglish ? '' : 'break-words leading-[1.35]'}`}
              title={isEnglish ? 'Mahachulalongkornrajavidyalaya University' : 'มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'}
            >
              {isEnglish ? 'Mahachulalongkornrajavidyalaya University' : 'มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'}
            </div>
          </div>
        </div>
        {/* Full-width Project Title: fits comfortably on 1 line and balances cleanly if 2 lines */}
        <div
          className={`${fontScale.headerProject} font-black ${themeConfig.headerProject} w-full text-center tracking-tight leading-[1.3] pt-0.5 whitespace-pre-line break-words [text-wrap:balance]`}
          title={projectTitleText.replace(/\n/g, ' ')}
        >
          {projectTitleText}
        </div>
      </div>

      {showQrCode ? (
        <>
          {/* 2. Subheader: Group Pill + Degree Level & Major + (When student name hidden) Code at End */}
          <div className="flex items-center justify-between gap-1.5 pt-1 pb-0.5 shrink-0 relative z-10">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <span className={`rounded-full ${fontScale.groupPill} font-black border shrink-0 ${themeConfig.groupPill}`}>
                {formatBadgeGroupLabel(gNum, isEnglish)}
              </span>
              <div className="min-w-0 text-left leading-tight">
                <div className={`${fontScale.degree} font-extrabold ${themeConfig.degreeText} break-words`}>
                  {formatBadgeDegree(reg.degreeLevel, isEnglish)}
                </div>
                {cleanedMajor && (
                  <div className={`${fontScale.major} font-semibold ${themeConfig.majorText} break-words line-clamp-2`} title={cleanedMajor}>
                    {cleanedMajor}
                  </div>
                )}
              </div>
            </div>
            {!showStudentName && (
              <span className={`font-mono font-black ${fontScale.code} ${themeConfig.participantCode} shrink-0 px-1.5 py-0.5 rounded border border-current/25 bg-white/70 shadow-2xs`}>
                {reg.groupSpecificCode || reg.studentCode}
              </span>
            )}
          </div>

          {/* 3. Participant: Group Code + Optional Student Name (Centered in Blue frame) */}
          {showStudentName && (
            <div className="flex items-center justify-center gap-1.5 px-0.5 py-0.5 shrink-0 min-w-0 relative z-10 text-center w-full">
              <span className={`font-mono font-black ${fontScale.code} ${themeConfig.participantCode} shrink-0`}>
                {reg.groupSpecificCode || reg.studentCode}
              </span>
              <span
                className={`font-extrabold ${fontScale.name} ${themeConfig.participantName} leading-snug break-words line-clamp-2 text-center`}
                title={reg.studentName}
              >
                {reg.studentName}
              </span>
            </div>
          )}

          {/* 4. Center: High-Contrast Large QR Code */}
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center py-0.5 relative z-10 overflow-hidden">
            {qrCodeUrl ? (
              <div className={`p-1 bg-white rounded-xl border ${themeConfig.qrBorder} shadow-2xs transition-all duration-200 max-h-full max-w-full flex items-center justify-center`}>
                <img
                  src={qrCodeUrl}
                  alt={`QR ${reg.studentCode}`}
                  className="object-contain block bg-white max-h-full max-w-full"
                  style={{
                    width: `${qrDimension}px`,
                    height: `${qrDimension}px`,
                    aspectRatio: '1 / 1',
                  }}
                />
              </div>
            ) : (
              <div
                className="bg-slate-100 rounded-md animate-pulse max-h-full max-w-full"
                style={{
                  width: `${qrDimension}px`,
                  height: `${qrDimension}px`,
                }}
              />
            )}
            {showScanPass && (
              <span className="text-[7px] sm:text-[7.5px] font-mono font-bold text-slate-400 tracking-widest mt-0.5 shrink-0">
                SCAN PASS
              </span>
            )}
          </div>
        </>
      ) : (
        /* Centered Text Layout when QR Code is Hidden (Thai-safe line-heights & inline group code option) */
        <div
          className="flex flex-col items-center justify-center text-center my-auto px-1.5 py-1 w-full min-w-0 min-h-0 flex-1 relative z-10 overflow-visible"
          style={{ gap: `${settings.lineGap}px` }}
        >
          {/* 1. ระดับ */}
          <div
            className={`font-black ${themeConfig.degreeText} w-full leading-[1.45] py-0.5 tracking-tight break-words overflow-visible`}
            style={{ fontSize: `${Math.round(11 * settings.degreeScale)}px` }}
            title={formatBadgeDegree(reg.degreeLevel, isEnglish)}
          >
            {formatBadgeDegree(reg.degreeLevel, isEnglish)}
          </div>

          {/* 2. สาขาวิชา */}
          {cleanedMajor && (
            <div
              className={`font-bold ${themeConfig.majorText} w-full leading-[1.45] py-0.5 break-words overflow-visible`}
              style={{ fontSize: `${Math.round(9 * settings.majorScale)}px` }}
              title={cleanedMajor}
            >
              {cleanedMajor}
            </div>
          )}

          {/* 3 & 4. กลุ่ม (สีเขียว) + รหัสกลุ่ม (สีน้ำเงิน): Inline by default or stacked */}
          {settings.groupCodeInline ? (
            <div className="w-full flex items-center justify-center flex-wrap gap-x-2 gap-y-1 py-0.5 overflow-visible">
              <span
                className="inline-block font-black rounded-full px-3.5 py-0.5 border border-emerald-400 bg-emerald-50 text-emerald-900 shadow-2xs whitespace-nowrap leading-[1.4]"
                style={{ fontSize: `${Math.round(10 * settings.groupScale)}px` }}
              >
                {formatBadgeGroupLabel(gNum, isEnglish)}
              </span>
              <span
                className="font-mono font-black text-blue-900 tracking-wider whitespace-nowrap leading-[1.25] py-0.5"
                style={{ fontSize: `${Math.round(12 * settings.codeScale)}px` }}
                title={reg.groupSpecificCode || reg.studentCode}
              >
                {reg.groupSpecificCode || reg.studentCode}
              </span>
            </div>
          ) : (
            <>
              <div className="w-full flex justify-center py-0.5 overflow-visible">
                <span
                  className="inline-block font-black rounded-full px-4 py-0.5 border border-emerald-400 bg-emerald-50 text-emerald-900 shadow-2xs whitespace-nowrap leading-[1.4]"
                  style={{ fontSize: `${Math.round(10 * settings.groupScale)}px` }}
                >
                  {formatBadgeGroupLabel(gNum, isEnglish)}
                </span>
              </div>
              <div
                className="font-mono font-black text-blue-900 tracking-wider w-full leading-[1.25] py-0.5 break-words overflow-visible"
                style={{ fontSize: `${Math.round(12 * settings.codeScale)}px` }}
                title={reg.groupSpecificCode || reg.studentCode}
              >
                {reg.groupSpecificCode || reg.studentCode}
              </div>
            </>
          )}

          {/* 5. ชื่อนิสิต (สีแดง / โดดเด่น) */}
          {showStudentName && (
            <div
              className="font-extrabold text-rose-900 w-full leading-[1.5] py-0.5 break-words overflow-visible"
              style={{ fontSize: `${Math.round(12 * settings.nameScale)}px` }}
              title={reg.studentName}
            >
              {reg.studentName}
            </div>
          )}
        </div>
      )}

      {/* 5. Bottom: Footer with Practice Location (Supports 1-2 lines) & Light-Gray Watermark Serial # */}
      <div className={`border-t ${themeConfig.footerBorder} pt-0.5 text-[7.5px] sm:text-[8px] flex items-end justify-between gap-1 shrink-0 relative z-10 min-h-[16px]`}>
        <div
          className={`font-bold ${themeConfig.footerLabel} flex-1 min-w-0 line-clamp-2 break-words leading-[1.35] whitespace-pre-line text-left`}
          title={formatBadgeFooterLocation(footerLocationText, isEnglish)}
        >
          {formatBadgeFooterLocation(footerLocationText, isEnglish)}
        </div>
        <span className="font-mono font-normal text-slate-300/75 select-none shrink-0 self-end text-[7px] sm:text-[7.5px] pb-0.5">
          #{String(overallIdx + 1).padStart(3, '0')}
        </span>
      </div>
    </div>
  );
};
