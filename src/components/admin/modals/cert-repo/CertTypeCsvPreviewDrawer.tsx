'use client';

import React from 'react';
import { Check, FileSpreadsheet } from 'lucide-react';
import {
  CERT_ISSUE_LANGUAGE_META,
  normalizeIssueLanguage,
} from '@/lib/certificates/certTemplateHelpers';
import type { CertTypeCsvParseResult } from '@/lib/certificates/certTypeCsv';

interface CertTypeCsvPreviewDrawerProps {
  csvPreview: CertTypeCsvParseResult;
  csvFileName: string;
  isImportingCsv: boolean;
  onClose: () => void;
  onConfirmImport: () => void;
}

export const CertTypeCsvPreviewDrawer: React.FC<CertTypeCsvPreviewDrawerProps> = ({
  csvPreview,
  csvFileName,
  isImportingCsv,
  onClose,
  onConfirmImport,
}) => {
  return (
    <div className="p-4 sm:p-5 border-b border-indigo-200 bg-indigo-50/50 shrink-0 max-h-[45vh] overflow-y-auto space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
            ตรวจสอบข้อมูลก่อนนำเข้า CSV:{' '}
            <span className="font-mono text-indigo-700">{csvFileName}</span>
          </h3>
          <p className="text-[11px] text-slate-600 mt-0.5">
            จับคู่รายการเดิมจาก <code className="bg-white px-1 rounded">id</code> หรือ{' '}
            <code className="bg-white px-1 rounded">code</code> อัตโนมัติ (แถวที่ตรงจะอัปเดต
            แถวใหม่จะเพิ่มเข้าคลัง)
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
        >
          ปิดพรีวิว
        </button>
      </div>

      {csvPreview.globalError ? (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold">
          ⚠️ {csvPreview.globalError}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-bold">
              + เพิ่มใหม่: {csvPreview.createCount} รายการ
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold">
              ✎ แก้ไขรายการเดิม: {csvPreview.updateCount} รายการ
            </span>
            {csvPreview.errorCount > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-800 font-bold">
                ⚠️ ข้อมูลไม่ครบ (ข้าม): {csvPreview.errorCount} รายการ
              </span>
            )}
            <span className="text-[11px] text-slate-500">
              คอลัมน์ที่พบ: {csvPreview.detectedColumns.join(', ')}
            </span>
          </div>

          <div className="bg-white rounded-xl border border-indigo-200/80 overflow-x-auto max-h-48 overflow-y-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-50 border-b text-slate-600 font-bold sticky top-0">
                <tr>
                  <th className="px-2.5 py-2">แถว</th>
                  <th className="px-2.5 py-2">การดำเนินการ</th>
                  <th className="px-2.5 py-2">รหัส</th>
                  <th className="px-2.5 py-2">ชื่อหนังสือ (ไทย / อังกฤษ)</th>
                  <th className="px-2.5 py-2">กลุ่มเป้าหมาย</th>
                  <th className="px-2.5 py-2">ภาษา</th>
                  <th className="px-2.5 py-2">ข้อความต้นฉบับ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {csvPreview.items.map((item) => {
                  const lang = normalizeIssueLanguage(item.record.issueLanguage, item.record);
                  const hasBody = Boolean(
                    item.record.bodyTemplateTh || item.record.bodyTemplateEn
                  );
                  return (
                    <tr
                      key={item.rowNumber}
                      className={item.errors.length > 0 ? 'bg-red-50/70' : 'hover:bg-slate-50'}
                    >
                      <td className="px-2.5 py-1.5 font-mono text-slate-500">
                        #{item.rowNumber}
                      </td>
                      <td className="px-2.5 py-1.5">
                        {item.errors.length > 0 ? (
                          <span className="text-red-700 font-bold">{item.errors.join(', ')}</span>
                        ) : item.action === 'UPDATE' ? (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                            แก้ไขเดิม
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                            เพิ่มใหม่
                          </span>
                        )}
                      </td>
                      <td className="px-2.5 py-1.5 font-mono font-bold text-purple-800">
                        {item.record.code}
                      </td>
                      <td className="px-2.5 py-1.5">
                        <div className="font-bold text-slate-900">{item.record.name}</div>
                        {item.record.nameEn && (
                          <div className="text-[10px] text-slate-500">{item.record.nameEn}</div>
                        )}
                      </td>
                      <td className="px-2.5 py-1.5 font-semibold">{item.record.targetAudience}</td>
                      <td className="px-2.5 py-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${CERT_ISSUE_LANGUAGE_META[lang].badgeClass}`}
                        >
                          {CERT_ISSUE_LANGUAGE_META[lang].shortLabel}
                        </span>
                      </td>
                      <td className="px-2.5 py-1.5 text-[10px] text-slate-500">
                        {hasBody ? '✨ มีข้อความต้นฉบับ' : 'ค่าเริ่มต้นระบบ'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={onConfirmImport}
              disabled={isImportingCsv || csvPreview.createCount + csvPreview.updateCount === 0}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>
                {isImportingCsv
                  ? 'กำลังนำเข้าและซิงค์ Sheets...'
                  : `ยืนยันนำเข้า ${csvPreview.createCount + csvPreview.updateCount} รายการ`}
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
