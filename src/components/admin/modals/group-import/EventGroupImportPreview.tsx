'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { GroupedParticipantInput } from '@/lib/events/groupImport';

interface DuplicateEntry {
  row: number;
  originalRow: number;
  studentCode?: string;
  studentName: string;
  groupSpecificCode?: string;
  duplicateType: 'both' | 'code' | 'name';
}

export const EventGroupDuplicateAlert: React.FC<{ duplicates: DuplicateEntry[] }> = ({
  duplicates,
}) => {
  if (!duplicates || duplicates.length === 0) return null;

  return (
    <div className="p-3.5 rounded-2xl bg-red-50/90 border-2 border-red-300 text-red-700 space-y-2 shadow-xs animate-in fade-in">
      <div className="font-bold flex items-center justify-between text-xs text-red-800">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>
            แจ้งเตือน: พบรหัสนิสิต / ชื่อนิสิตซ้ำในรายการที่วาง ({duplicates.length} รายการ)
          </span>
        </div>
        <span className="text-[11px] font-normal text-red-600">(กรุณาตรวจสอบข้อมูล)</span>
      </div>

      <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1 font-mono text-[11px]">
        {duplicates.map((dup, i) => (
          <div
            key={i}
            className="flex items-start gap-2 p-2 rounded-xl bg-white/90 border border-red-200 shadow-2xs text-red-700"
          >
            <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white shrink-0">
              แถวที่ {dup.row}
            </span>
            <div className="flex-1 min-w-0">
              <span className="font-bold text-red-900">
                รหัส:{' '}
                <span className="underline decoration-red-400 font-mono">
                  {dup.studentCode || '-'}
                </span>{' '}
                | ชื่อ: <span className="underline decoration-red-400">{dup.studentName}</span>
              </span>
              {dup.groupSpecificCode && (
                <span className="text-emerald-700 font-semibold ml-1.5 font-mono">
                  [กลุ่ม: {dup.groupSpecificCode}]
                </span>
              )}
              <div className="text-[10px] text-red-600 mt-0.5 font-sans">
                {dup.duplicateType === 'both' && (
                  <span>
                    ⚠️ ซ้ำทั้งรหัสนิสิตและชื่อกับแถวที่ <strong>{dup.originalRow}</strong>
                  </span>
                )}
                {dup.duplicateType === 'code' && (
                  <span>
                    ⚠️ รหัสนิสิตซ้ำกับแถวที่ <strong>{dup.originalRow}</strong>
                  </span>
                )}
                {dup.duplicateType === 'name' && (
                  <span>
                    ⚠️ ชื่อนิสิตซ้ำกับแถวที่ <strong>{dup.originalRow}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-red-600 font-sans leading-relaxed">
        💡 <strong>คำแนะนำ:</strong> หากนิสิตมีเลขเฉพาะกลุ่มต่างกัน (เช่น B1207 และ B1210)
        ระบบจะนำเข้าให้ครบทั้ง 2 แถวตามเลขกลุ่ม แต่หากเป็นข้อมูลที่วางซ้ำซ้อนโดยไม่ได้ตั้งใจ
        กรุณาลบแถวที่ซ้ำออกจากกล่องข้อความก่อนกดยืนยันนำเข้า
      </p>
    </div>
  );
};

export const EventGroupImportPreviewTable: React.FC<{
  previewItems: GroupedParticipantInput[];
}> = ({ previewItems }) => {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-slate-800">
          ตัวอย่างรายการที่จะนำเข้า ({previewItems.length} คน)
        </h4>
        {previewItems.length > 50 && (
          <span className="text-[11px] text-slate-500">แสดงตัวอย่าง 50 รายการแรก</span>
        )}
      </div>
      <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-56 overflow-y-auto">
        <table className="w-full text-left border-collapse text-[11px]">
          <thead className="bg-slate-100 text-slate-700 sticky top-0">
            <tr>
              <th className="px-2.5 py-2 font-bold text-center">กลุ่ม</th>
              <th className="px-2.5 py-2 font-bold">เลขเฉพาะกลุ่ม</th>
              <th className="px-2.5 py-2 font-bold">รหัสนิสิต</th>
              <th className="px-2.5 py-2 font-bold">ชื่อ-นามสกุล</th>
              <th className="px-2.5 py-2 font-bold">หลักสูตร</th>
              <th className="px-2.5 py-2 font-bold text-center">หลักสูตรภาษา</th>
              <th className="px-2.5 py-2 font-bold">สาขาวิชา</th>
              <th className="px-2.5 py-2 font-bold text-center">ชั้นปี</th>
              <th className="px-2.5 py-2 font-bold text-center">สถานภาพ/เพศ</th>
              <th className="px-2.5 py-2 font-bold text-center">พรรษา</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {previewItems.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-3 py-6 text-center text-slate-400">
                  กรุณาวางข้อมูล หรือเลือกไฟล์ CSV / TSV เพื่อดูตัวอย่างก่อนนำเข้า
                </td>
              </tr>
            ) : (
              previewItems.slice(0, 50).map((it, idx) => {
                const isDup = it.isDuplicate;
                return (
                  <tr
                    key={`${it.studentCode}-${it.groupSpecificCode || ''}-${idx}`}
                    className={
                      isDup
                        ? 'bg-red-50/80 hover:bg-red-100/70 text-red-950 font-medium'
                        : 'hover:bg-slate-50'
                    }
                  >
                    <td className="px-2.5 py-1.5 text-center font-semibold text-indigo-700">
                      {it.groupNumber || (it.groupName ? it.groupName.replace(/[^\d]/g, '') : '-')}
                    </td>
                    <td className="px-2.5 py-1.5 font-mono font-bold text-emerald-700">
                      {it.groupSpecificCode || '-'}
                    </td>
                    <td
                      className={`px-2.5 py-1.5 font-mono ${
                        isDup ? 'text-red-700 font-bold' : 'text-slate-800'
                      }`}
                    >
                      {it.studentCode || '-'}
                    </td>
                    <td
                      className={`px-2.5 py-1.5 font-medium ${
                        isDup ? 'text-red-950 font-bold' : 'text-slate-900'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span>{it.studentName}</span>
                        {isDup && (
                          <span
                            className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 border border-red-300 shrink-0"
                            title={it.duplicateMessage}
                          >
                            ⚠️ ซ้ำแถว {it.duplicateRow}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-2.5 py-1.5 text-slate-600">{it.degreeLevel || '-'}</td>
                    <td className="px-2.5 py-1.5 text-center">
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          it.programType === 'ENGLISH'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {it.programType || 'THAI'}
                      </span>
                    </td>
                    <td
                      className="px-2.5 py-1.5 text-slate-600 truncate max-w-[130px]"
                      title={it.major}
                    >
                      {it.major || '-'}
                    </td>
                    <td className="px-2.5 py-1.5 text-center font-mono text-slate-600">
                      {it.yearLevel ? `ปี ${it.yearLevel}` : '-'}
                    </td>
                    <td className="px-2.5 py-1.5 text-center">
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {it.role || 'นิสิต'}
                      </span>
                    </td>
                    <td className="px-2.5 py-1.5 text-center font-mono text-slate-700 font-semibold">
                      {it.vasa || '-'}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
