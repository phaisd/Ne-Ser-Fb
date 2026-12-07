'use client';

import React from 'react';
import { Smartphone } from 'lucide-react';
import type { TimetableItem } from '@/types';
import type { PrintOrientation, getQuickAccessPrintLayout } from '../quickAccessPrintConfig';
import type { AccessMode, AccessModeConfig } from '../AcademicYearQuickAccessModal';

interface QuickAccessPrintSheetProps {
  printOrientation: PrintOrientation;
  printLayout: ReturnType<typeof getQuickAccessPrintLayout>;
  currentAcademic?: { key: string; academicYear: string; semester: number; label: string };
  selectedCourseItem: TimetableItem | null;
  selectedModes: AccessMode[];
  accessModes: AccessModeConfig[];
  qrMap: Partial<Record<AccessMode, string>>;
  getUrlForMode: (mode: AccessMode) => string;
}

export const QuickAccessPrintSheet: React.FC<QuickAccessPrintSheetProps> = ({
  printOrientation,
  printLayout,
  currentAcademic,
  selectedCourseItem,
  selectedModes,
  accessModes,
  qrMap,
  getUrlForMode,
}) => {
  const isLandscape = printOrientation === 'LANDSCAPE';

  return (
    <>
      {/* Sheet Header */}
      <div className={`text-center border-b-2 border-slate-800 ${isLandscape ? 'pb-2.5' : 'pb-3'}`}>
        <div className="text-xs font-black text-slate-900 tracking-wide uppercase">
          มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย • คณะพุทธศาสตร์
        </div>
        <h2 className={`${isLandscape ? 'text-base' : 'text-lg'} font-black text-teal-900 mt-0.5`}>
          เอกสาร QR Code & ลิงก์ด่วนเข้าใช้งานระบบสำหรับอาจารย์ผู้สอน
        </h2>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-700">
          <span className="px-2.5 py-0.5 bg-teal-100 text-teal-900 rounded-md font-bold">
            {currentAcademic?.label}
          </span>
          <span>•</span>
          <span className="font-bold text-slate-900">
            {selectedCourseItem
              ? `รายวิชา: ${selectedCourseItem.courseCode} ${selectedCourseItem.courseName}`
              : 'หน้าหลักรวมทุกรายวิชา (Portal อาจารย์)'}
          </span>
          {selectedCourseItem?.instructor && (
            <>
              <span>•</span>
              <span>ผู้สอน: {selectedCourseItem.instructor}</span>
            </>
          )}
        </div>
      </div>

      {/* Sheet Body: Orientation-aware QR Cards */}
      <div className={`my-auto ${isLandscape ? 'py-3' : 'py-4'}`}>
        {printLayout.isSingleHorizontalCard ? (
          (() => {
            const mId = selectedModes[0];
            const cfg = accessModes.find((m) => m.id === mId);
            if (!cfg) return null;
            const qr = qrMap[mId];
            const url = getUrlForMode(mId);

            return (
              <div
                className={`${printLayout.gridClass} ${printLayout.cardPaddingClass} rounded-2xl border-2 ${cfg.borderColor} bg-white quick-access-print-card shadow-xs page-break-inside-avoid grid grid-cols-12 gap-6 items-center`}
              >
                {/* Left: Large QR */}
                <div className="col-span-5 flex flex-col items-center justify-center">
                  <div className="p-2.5 bg-white rounded-2xl border-2 border-slate-200 shadow-2xs">
                    {qr ? (
                      <img
                        src={qr}
                        alt={cfg.label}
                        className={`${printLayout.qrSizeClass} object-contain`}
                      />
                    ) : (
                      <div
                        className={`${printLayout.qrSizeClass} flex items-center justify-center text-xs text-slate-400`}
                      >
                        กำลังสร้าง QR...
                      </div>
                    )}
                  </div>
                  <div className="mt-2 text-[11px] font-bold text-slate-600 flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5 text-teal-700" />
                    <span>ใช้กล้องมือถือหรือแอป LINE สแกน</span>
                  </div>
                </div>

                {/* Right: Details & Direct URL */}
                <div className="col-span-7 text-left space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border bg-slate-50 border-slate-200 text-slate-800">
                    <cfg.icon className="w-4 h-4 text-slate-800" />
                    <span>{cfg.shortLabel}</span>
                  </div>

                  <div>
                    <h3 className={`${printLayout.titleSizeClass} font-black text-slate-900`}>
                      {cfg.label}
                    </h3>
                    <p
                      className={`${printLayout.descSizeClass} text-slate-600 mt-1 leading-relaxed`}
                    >
                      {cfg.description}
                    </p>
                  </div>

                  {selectedCourseItem && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 space-y-0.5">
                      <div className="font-bold text-slate-900">
                        {selectedCourseItem.courseCode} • {selectedCourseItem.courseName}
                      </div>
                      <div>
                        เวลาเรียน: {selectedCourseItem.startTime || '-'} -{' '}
                        {selectedCourseItem.endTime || '-'} น. • ห้อง{' '}
                        {selectedCourseItem.room || '-'}
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200">
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-0.5">
                      Direct Mobile Link
                    </div>
                    <div
                      className={`${printLayout.urlSizeClass} font-mono text-slate-700 break-all bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200`}
                    >
                      {url}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()
        ) : (
          <div className={printLayout.gridClass}>
            {selectedModes.map((mId) => {
              const cfg = accessModes.find((m) => m.id === mId);
              if (!cfg) return null;
              const qr = qrMap[mId];
              const url = getUrlForMode(mId);

              return (
                <div
                  key={mId}
                  className={`${printLayout.cardWidthClass} ${printLayout.cardPaddingClass} rounded-2xl border-2 ${cfg.borderColor} bg-white quick-access-print-card flex flex-col items-center justify-between text-center shadow-xs page-break-inside-avoid`}
                >
                  <div className="w-full pb-1.5 mb-2 border-b border-slate-100 flex items-center justify-center gap-1.5">
                    <cfg.icon className="w-4 h-4 text-slate-800 shrink-0" />
                    <span
                      className={`font-black ${printLayout.titleSizeClass} text-slate-900 leading-tight`}
                    >
                      {cfg.label}
                    </span>
                  </div>

                  <div className="p-2 bg-white rounded-xl border border-slate-200 shadow-2xs my-1">
                    {qr ? (
                      <img
                        src={qr}
                        alt={cfg.label}
                        className={`${printLayout.qrSizeClass} object-contain`}
                      />
                    ) : (
                      <div
                        className={`${printLayout.qrSizeClass} flex items-center justify-center text-[10px] text-slate-400`}
                      >
                        กำลังสร้าง QR...
                      </div>
                    )}
                  </div>

                  <div
                    className={`${printLayout.descSizeClass} text-slate-600 mt-1 leading-snug line-clamp-2 max-w-[240px]`}
                  >
                    {cfg.description}
                  </div>

                  <div
                    className={`mt-1.5 pt-1.5 border-t border-slate-100 w-full ${printLayout.urlSizeClass} font-mono text-slate-500 break-all line-clamp-2`}
                  >
                    {url}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sheet Footer */}
      <div className="pt-2.5 border-t border-slate-200 text-slate-600 flex items-center justify-between gap-3 text-[10px]">
        <div className="space-y-0.5 text-left">
          <div>
            <strong>คำแนะนำ:</strong> 1. ใช้กล้องมือถือหรือแอป LINE สแกนเพื่อเข้าใช้งานทันที
          </div>
          <div>
            2. กด &quot;เพิ่มไปยังหน้าจอโฮม&quot; (Add to Home Screen) ในมือถือ
            เพื่อเปิดใช้งานสะดวกรวดเร็ว
          </div>
        </div>
        <div className="text-right text-purple-800 font-bold shrink-0">
          <div>Dev. By สำนักงานคณบดีคณะพุทธศาสตร์ พ.ศ. 2569</div>
          <div className="text-[9px] text-slate-500 font-medium mt-0.5">
            รูปแบบกระดาษ: {printLayout.labelTh}
          </div>
        </div>
      </div>
    </>
  );
};
