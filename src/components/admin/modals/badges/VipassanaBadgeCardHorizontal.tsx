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

interface VipassanaBadgeCardHorizontalProps {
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
  showStudentCode?: boolean;
  showVasa?: boolean;
  showQrCode?: boolean;
  showCutLine?: boolean;
  showInnerFrame?: boolean;
  innerFrameBorderClass?: string;
  noQrSettings?: BadgeNoQrCustomSettings;
  footerLocationText?: string;
}

export const VipassanaBadgeCardHorizontal: React.FC<VipassanaBadgeCardHorizontalProps> = ({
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
  showStudentCode = false,
  showVasa = false,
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
        variant: 'HORIZONTAL',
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

      {/* Optional Direct-Punch Lanyard Slot Guide (Centered top clearance, 0mm drift front/back) */}
      {holderMode === 'DIRECT_PUNCH' && (
        <div
          className="w-full h-[24px] print:h-[6.5mm] flex items-center justify-center shrink-0 relative z-10 pb-0.5"
          aria-label="พื้นที่เจาะรูคล้องสายบัตร"
          title="แนวเจาะช่องรีห้อยบัตร (13×3 มม.) หรือเจาะรูกลมตรงจุดกึ่งกลาง"
        >
          <div className="w-[48px] h-[11px] print:w-[13mm] print:h-[3mm] rounded-full border border-dashed border-slate-400/85 bg-slate-50/75 print:bg-transparent flex items-center justify-center">
            <span className="w-1 h-1 rounded-full bg-slate-400/85" />
          </div>
        </div>
      )}

      {/* Top: Header */}
      <div className={`text-center border-b ${themeConfig.headerBorder} pb-1 shrink-0 relative z-10`}>
        <div className={`flex items-center justify-center gap-1.5 ${fontScale.headerOrg} font-extrabold uppercase tracking-wide ${themeConfig.headerOrg} leading-[1.35]`}>
          {systemLogoUrl ? (
            <img
              src={systemLogoUrl}
              alt="MCU Logo"
              className="w-4 h-4 object-contain inline-block shrink-0 rounded-xs"
              crossOrigin="anonymous"
            />
          ) : (
            <span>☸️</span>
          )}
          <span>{isEnglish ? 'Faculty of Buddhism • MCU' : 'คณะพุทธศาสตร์ มจร'}</span>
        </div>
        <div
          className={`${fontScale.headerProject} font-bold ${themeConfig.headerProject} tracking-tight leading-[1.35] pt-0.5 whitespace-pre-line break-words [text-wrap:balance]`}
          title={projectTitleText.replace(/\n/g, ' ')}
        >
          {projectTitleText}
        </div>
      </div>

      {showQrCode ? (
        /* Middle: Left Info + Right QR */
        <div className="py-1 flex items-center justify-between gap-2 flex-1 my-auto relative z-10">
          <div className="flex-1 space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`px-2 py-0.5 rounded-full ${fontScale.groupPill} font-black border leading-[1.35] ${themeConfig.groupPill}`}>
                {formatBadgeGroupLabel(gNum, isEnglish)}
              </span>
              {reg.groupSpecificCode && (
                <span className={`font-mono font-black ${fontScale.code} px-1.5 py-0.5 rounded leading-[1.2] ${themeConfig.participantCode} shadow-2xs`}>
                  {reg.groupSpecificCode}
                </span>
              )}
            </div>

            {showStudentName && (
              <div className={`font-extrabold ${fontScale.name} ${themeConfig.participantName} leading-[1.4] break-words pt-0.5`}>
                {reg.studentName}
              </div>
            )}

            {showStudentCode && reg.studentCode && (
              <div className={`font-mono font-bold ${fontScale.code} ${themeConfig.participantCode} leading-[1.25]`}>
                {reg.studentCode}
              </div>
            )}

            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-[1.4] pt-0.5">
              <span className={`${fontScale.degree} font-extrabold ${themeConfig.degreeText}`}>
                {formatBadgeDegree(reg.degreeLevel, isEnglish)}
              </span>
              {showVasa && reg.vasa && (
                <span className="text-[8.5px] text-slate-500">({reg.vasa} พรรษา)</span>
              )}
              {cleanedMajor && (
                <span className={`${fontScale.major} font-semibold ${themeConfig.majorText} break-words`} title={cleanedMajor}>
                  {cleanedMajor}
                </span>
              )}
            </div>
          </div>

          {/* Right QR Code */}
          <div className="shrink-0 flex flex-col items-center relative z-10">
            {qrCodeUrl ? (
              <div className={`p-1 bg-white rounded-xl border ${themeConfig.qrBorder} shadow-2xs`}>
                <img
                  src={qrCodeUrl}
                  alt={`QR ${reg.studentCode}`}
                  className="object-contain block bg-white"
                  style={{
                    width: `${Math.round(qrDimension * 0.9)}px`,
                    height: `${Math.round(qrDimension * 0.9)}px`,
                  }}
                />
              </div>
            ) : (
              <div
                className="bg-slate-100 rounded-md animate-pulse"
                style={{
                  width: `${Math.round(qrDimension * 0.9)}px`,
                  height: `${Math.round(qrDimension * 0.9)}px`,
                }}
              />
            )}
            {showScanPass && (
              <span className="text-[7px] font-mono text-slate-500 mt-0.5">
                SCAN PASS
              </span>
            )}
          </div>
        </div>
      ) : (
        /* Middle: Centered Text Layout when QR Code is Hidden (Thai-safe line-heights & no vowel clipping) */
        <div
          className="flex flex-col items-center justify-center text-center my-auto px-2 py-1 w-full min-w-0 min-h-0 flex-1 relative z-10 overflow-visible"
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
            <div className="w-full flex items-center justify-center flex-wrap gap-x-2.5 gap-y-1 py-0.5 overflow-visible">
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

          {/* 5. ชื่อนิสิต (สีแดง) */}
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

      {/* Bottom Footer (Supports 1-2 lines) */}
      <div className={`border-t ${themeConfig.footerBorder} pt-0.5 text-[7.5px] sm:text-[8px] flex items-end justify-between gap-1 shrink-0 relative z-10 min-h-[16px]`}>
        <div
          className={`${themeConfig.footerLabel} font-bold flex-1 min-w-0 line-clamp-2 break-words leading-[1.35] whitespace-pre-line text-left`}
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
