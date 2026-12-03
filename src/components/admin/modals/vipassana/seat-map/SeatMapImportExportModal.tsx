import React, { useState, useMemo } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Download,
  Upload,
  RotateCcw,
  Check,
  X,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';

export interface SeatingImportPreviewRow {
  studentCode: string;
  studentName: string;
  seatNumber: string;
  seatZone: string;
  vasa?: number | string;
  seatCheckedIn?: boolean;
  status: 'VALID' | 'DUPLICATE_SEAT' | 'NOT_FOUND';
  statusNote?: string;
}

export interface SeatMapImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventTitle: string;
  registrationsCount: number;
  importExportTab: 'EXPORT' | 'IMPORT';
  setImportExportTab: (tab: 'EXPORT' | 'IMPORT') => void;
  onExportXlsx: () => void;
  onExportCsv: () => void;
  onDownloadBlankTemplate: () => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  importFileName: string;
  importRawText: string;
  onPasteText: (text: string) => void;
  resetExistingSeats: boolean;
  setResetExistingSeats: (reset: boolean) => void;
  importPreviewRows: SeatingImportPreviewRow[];
  isImporting: boolean;
  onApplyImport: () => void;
}

export const SeatMapImportExportModal: React.FC<SeatMapImportExportModalProps> = ({
  isOpen,
  onClose,
  eventTitle,
  registrationsCount,
  importExportTab,
  setImportExportTab,
  onExportXlsx,
  onExportCsv,
  onDownloadBlankTemplate,
  onFileUpload,
  importFileName,
  importRawText,
  onPasteText,
  resetExistingSeats,
  setResetExistingSeats,
  importPreviewRows,
  isImporting,
  onApplyImport,
}) => {
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'VALID' | 'NOT_FOUND' | 'DUPLICATE_SEAT'>('ALL');

  const validCount = useMemo(
    () => importPreviewRows.filter((r) => r.status === 'VALID').length,
    [importPreviewRows]
  );
  const duplicateCount = useMemo(
    () => importPreviewRows.filter((r) => r.status === 'DUPLICATE_SEAT').length,
    [importPreviewRows]
  );
  const notFoundRows = useMemo(
    () => importPreviewRows.filter((r) => r.status === 'NOT_FOUND'),
    [importPreviewRows]
  );

  const displayedRows = useMemo(() => {
    if (filterStatus === 'ALL') return importPreviewRows;
    return importPreviewRows.filter((r) => r.status === filterStatus);
  }, [importPreviewRows, filterStatus]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-indigo-800 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-indigo-300" />
            <div>
              <h4 className="font-extrabold text-sm sm:text-base">
                นำเข้า / ส่งออกผังที่นั่ง (Excel & CSV)
              </h4>
              <p className="text-[11px] text-indigo-200">
                {eventTitle} • จัดสรรที่นั่งอิสระด้วยไฟล์ Excel
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-5 pt-2 shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setImportExportTab('EXPORT')}
            className={`pb-2.5 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer ${
              importExportTab === 'EXPORT'
                ? 'border-indigo-600 text-indigo-700 bg-white rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Download className="w-4 h-4 text-indigo-600" />
            <span>📤 ส่งออกไฟล์ (Export)</span>
          </button>
          <button
            type="button"
            onClick={() => setImportExportTab('IMPORT')}
            className={`pb-2.5 px-4 text-xs font-bold transition border-b-2 flex items-center gap-2 cursor-pointer ${
              importExportTab === 'IMPORT'
                ? 'border-indigo-600 text-indigo-700 bg-white rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Upload className="w-4 h-4 text-indigo-600" />
            <span>📥 นำเข้าไฟล์ (Import)</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4 text-xs">
          {importExportTab === 'EXPORT' ? (
            <div className="space-y-4">
              <div className="p-3.5 bg-indigo-50/70 rounded-xl border border-indigo-200 text-indigo-900 space-y-1.5">
                <div className="font-bold">คำแนะนำการส่งออก:</div>
                <p className="text-[11px] text-indigo-800 leading-relaxed">
                  ไฟล์ที่ส่งออกจะรวบรวมรายชื่อผู้เข้าร่วมโครงการทั้งหมด ({registrationsCount} ท่าน) พร้อมสถานภาพ (พระภิกษุ/สามเณร/แม่ชี/ฆราวาส), พรรษา (เฉพาะพระภิกษุ), หลักสูตรภาษา (ไทย/Inter), กลุ่ม, หมายเลขที่นั่ง, โซน, และสถานะตรวจเช็คผู้เข้าที่นั่ง ท่านสามารถนำไปกำหนดเลขที่นั่งหรือบันทึกเช็คอินในโปรแกรม Excel ได้อย่างอิสระ แล้วนำกลับมาอัปโหลดในแท็บ &quot;นำเข้า&quot;
                </p>
                <div className="pt-1.5 border-t border-indigo-200/70 text-[11px] text-emerald-900 bg-emerald-50/80 px-2.5 py-2 rounded-lg border border-emerald-200">
                  <strong>💡 กรณีเปลี่ยนที่นั่งเฉพาะกลุ่ม หรือเฉพาะบางท่าน:</strong> สามารถส่งออกไฟล์แล้ว <strong>ลบแถวของคนอื่นออกให้เหลือเฉพาะกลุ่ม/ท่านที่ต้องการเปลี่ยนที่นั่ง</strong> (หรือคัดลอกเฉพาะ 2 คอลัมน์: <code className="px-1 bg-white rounded border border-emerald-200 font-mono">รหัสนิสิต/เลขเฉพาะกลุ่ม</code> + <code className="px-1 bg-white rounded border border-emerald-200 font-mono">หมายเลขที่นั่งใหม่</code>) แล้วไปอัปโหลดในแท็บ &quot;นำเข้า&quot; โดยเลือกโหมด <strong>&quot;อัปเดตเฉพาะรายชื่อในไฟล์&quot;</strong> ได้ทันที ที่นั่งของคนอื่นจะไม่ถูกล้างครับ
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={onExportXlsx}
                  className="p-4 rounded-xl border-2 border-emerald-500 bg-emerald-50/50 hover:bg-emerald-100/60 transition text-left space-y-2 cursor-pointer group"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-emerald-950 flex items-center gap-2">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                      <span>ดาวน์โหลดไฟล์ Excel (.xlsx)</span>
                    </span>
                    <Download className="w-4 h-4 text-emerald-600 group-hover:translate-y-0.5 transition" />
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    ไฟล์สมบูรณ์ มีการจัดรูปแบบหัวตารางให้อ่านง่าย รองรับ Microsoft Excel และ Google Sheets
                  </p>
                </button>

                <button
                  type="button"
                  onClick={onExportCsv}
                  className="p-4 rounded-xl border-2 border-blue-500 bg-blue-50/50 hover:bg-blue-100/60 transition text-left space-y-2 cursor-pointer group"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-blue-950 flex items-center gap-2">
                      <FileText className="w-5 h-5 text-blue-600" />
                      <span>ดาวน์โหลดไฟล์ CSV (.csv)</span>
                    </span>
                    <Download className="w-4 h-4 text-blue-600 group-hover:translate-y-0.5 transition" />
                  </div>
                  <p className="text-[11px] text-blue-800">
                    ไฟล์ CSV มาตรฐานพร้อม UTF-8 BOM สำหรับเปิดในโปรแกรมสเปรดชีตอื่นๆ
                  </p>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onDownloadBlankTemplate}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-slate-500" />
                  <span>ดาวน์โหลดแม่แบบผังที่นั่งเปล่า (Blank Template)</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* File Upload Box */}
              <div className="p-4 border-2 border-dashed border-indigo-300 rounded-2xl bg-indigo-50/40 text-center space-y-2 relative hover:bg-indigo-50/70 transition">
                <input
                  type="file"
                  accept=".xlsx,.csv,.tsv,.txt"
                  onChange={onFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <Upload className="w-8 h-8 text-indigo-600 mx-auto" />
                <div className="font-extrabold text-xs text-indigo-950">
                  คลิกเพื่อเลือกไฟล์ หรือลากไฟล์ Excel (.xlsx) / CSV มาวางที่นี่
                </div>
                <div className="text-[10px] text-slate-500">
                  ระบบจะตรวจจับคอลัมน์รหัสนิสิต หมายเลขที่นั่ง โซน พรรษา(ถ้ามี) และสถานะตรวจเช็คเข้าที่นั่งให้อัตโนมัติ
                </div>
                <div className="text-[10px] text-amber-700 font-semibold">
                  💡 คอลัมน์ &quot;พรรษา(ถ้ามี)&quot; ใส่เฉพาะพระภิกษุ (ตัวเลข เช่น 5) • สามเณร/สามเณรี/แม่ชี/ฆราวาส ให้เว้นว่างได้เลย
                </div>
                {importFileName && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white rounded-lg border border-indigo-200 text-indigo-800 text-[11px] font-bold shadow-xs">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                    <span>ไฟล์ที่เลือก: {importFileName}</span>
                  </div>
                )}
              </div>

              {/* Paste alternative */}
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  หรือคัดลอก (Copy) ข้อมูลจาก Excel แล้วนำมาวางในช่องนี้:
                </label>
                <textarea
                  rows={3}
                  value={importRawText}
                  onChange={(e) => onPasteText(e.target.value)}
                  placeholder="วางข้อมูล เช่น: 6701501001 [Tab] A-01 หรือวางทั้งตารางจาก Excel..."
                  className="w-full p-2.5 border border-slate-300 rounded-xl font-mono text-[11px] focus:outline-hidden focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                />
              </div>

              {/* Import Mode Selector: Partial Update vs Full Reset */}
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold text-slate-800">
                  เลือกรูปแบบการนำเข้าผังที่นั่ง:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {/* Mode 1: Partial update (Default & Safest) */}
                  <button
                    type="button"
                    onClick={() => setResetExistingSeats(false)}
                    className={`p-3 rounded-xl border-2 text-left transition cursor-pointer space-y-1 ${
                      !resetExistingSeats
                        ? 'border-emerald-500 bg-emerald-50/90 shadow-xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-xs text-emerald-950 flex items-center gap-1.5">
                        <Check className={`w-3.5 h-3.5 ${!resetExistingSeats ? 'text-emerald-600' : 'text-slate-300'}`} />
                        <span>1. อัปเดตเฉพาะรายชื่อในไฟล์ (แนะนำ)</span>
                      </span>
                      {!resetExistingSeats && (
                        <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-600 text-white shrink-0">
                          ใช้งานอยู่
                        </span>
                      )}
                    </div>
                    <p className="text-[10.5px] text-emerald-900/90 leading-snug">
                      เหมาะสำหรับ<strong>เปลี่ยนที่นั่งเฉพาะกลุ่ม หรือบางท่าน</strong> ระบบจะอัปเดตเฉพาะคนที่มีในไฟล์นี้ ส่วนอีกคนอื่นที่ไม่ได้อยู่ในไฟล์จะ<strong>คงที่นั่งเดิมไว้ครบถ้วน</strong> และป้องกันที่นั่งชนกันให้อัตโนมัติ
                    </p>
                  </button>

                  {/* Mode 2: Full Reset */}
                  <button
                    type="button"
                    onClick={() => setResetExistingSeats(true)}
                    className={`p-3 rounded-xl border-2 text-left transition cursor-pointer space-y-1 ${
                      resetExistingSeats
                        ? 'border-amber-500 bg-amber-50/90 shadow-xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-xs text-amber-950 flex items-center gap-1.5">
                        <RotateCcw className={`w-3.5 h-3.5 ${resetExistingSeats ? 'text-amber-700' : 'text-slate-400'}`} />
                        <span>2. ล้างผังเดิมทั้งหมด แล้วจัดใหม่</span>
                      </span>
                      {resetExistingSeats && (
                        <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-amber-600 text-white shrink-0">
                          ใช้งานอยู่
                        </span>
                      )}
                    </div>
                    <p className="text-[10.5px] text-amber-900/90 leading-snug">
                      เหมาะเมื่อไฟล์มีรายชื่อ<strong>ครบทั้งโครงการ ({registrationsCount} คน)</strong> เท่านั้น ระบบจะล้างผังที่นั่งเดิมออกทั้งหมดก่อนแล้ววางใหม่ตามไฟล์นี้
                    </p>
                  </button>
                </div>

                {/* Practical Guide for Partial Group / Individual Seat Updates */}
                {!resetExistingSeats && (
                  <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-[11px] text-indigo-950 leading-relaxed space-y-1">
                    <div className="font-bold text-indigo-900">
                      📌 วิธีเปลี่ยนที่นั่งเฉพาะกลุ่ม หรือเฉพาะบางท่าน (ทำได้ทันที):
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-[10.5px] text-indigo-900/90">
                      <li>
                        ใส่เฉพาะแถวของนิสิตที่ต้องการย้าย/เปลี่ยนที่นั่ง (จะใส่ 1 คน, 5 คน หรือ 1 กลุ่มก็ได้) โดยใช้ <strong>รหัสนิสิต</strong> หรือ <strong>เลขเฉพาะกลุ่ม</strong> (เช่น <code className="px-1 bg-white rounded border border-indigo-200 font-mono">T15D01</code>) คู่กับ <strong>หมายเลขที่นั่งใหม่</strong> (เช่น <code className="px-1 bg-white rounded border border-indigo-200 font-mono">B-05</code>)
                      </li>
                      <li>
                        หากที่นั่งปลายทางมีท่านอื่นนั่งอยู่เดิม ระบบจะเคลียร์ที่นั่งของท่านเดิมให้อัตโนมัติเพื่อไม่ให้ที่นั่งซ้ำซ้อน และบันทึกซิงก์ขึ้น Google Sheets ทันที
                      </li>
                    </ul>
                  </div>
                )}

                {/* Safety Warning if Full Reset is selected on a partial file */}
                {resetExistingSeats && importPreviewRows.length > 0 && validCount < registrationsCount && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-[11px] text-rose-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="leading-snug">
                      <strong>คำเตือน:</strong> ไฟล์นี้มีรายชื่อที่ตรงกับระบบเพียง <strong>{validCount} คน</strong> จากทั้งหมด <strong>{registrationsCount} คน</strong> หากกดยืนยันในโหมด &quot;ล้างผังเดิมทั้งหมด&quot; ที่นั่งของอีก <strong>{Math.max(0, registrationsCount - validCount)} คน</strong> จะถูกล้างออกทั้งหมด! หากต้องการเปลี่ยนเฉพาะกลุ่ม/บางท่าน กรุณากดสลับไปเลือก <strong>โหมด 1 (อัปเดตเฉพาะรายชื่อในไฟล์)</strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Preview Table & Unmatched Summary */}
              {importPreviewRows.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  {/* Summary Bar with Filter Buttons */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-slate-800 flex items-center gap-1.5">
                      <span>ตัวอย่างข้อมูลที่ตรวจพบ ({importPreviewRows.length} รายการ)</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setFilterStatus('ALL')}
                        className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                          filterStatus === 'ALL'
                            ? 'bg-slate-800 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                        title="แสดงรายการทั้งหมด"
                      >
                        ทั้งหมด: {importPreviewRows.length}
                      </button>

                      <button
                        type="button"
                        onClick={() => setFilterStatus(filterStatus === 'VALID' ? 'ALL' : 'VALID')}
                        className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                          filterStatus === 'VALID'
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80'
                        }`}
                        title="คลิกเพื่อกรองเฉพาะรายการที่ถูกต้อง"
                      >
                        ✓ ถูกต้อง: {validCount}
                      </button>

                      {duplicateCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFilterStatus(filterStatus === 'DUPLICATE_SEAT' ? 'ALL' : 'DUPLICATE_SEAT')
                          }
                          className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                            filterStatus === 'DUPLICATE_SEAT'
                              ? 'bg-amber-600 text-white shadow-2xs'
                              : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/80'
                          }`}
                          title="คลิกเพื่อกรองดูรายการที่ที่นั่งซ้ำ"
                        >
                          ⚠️ ที่นั่งซ้ำ: {duplicateCount}
                        </button>
                      )}

                      {notFoundRows.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setFilterStatus(filterStatus === 'NOT_FOUND' ? 'ALL' : 'NOT_FOUND')
                          }
                          className={`px-2 py-0.5 rounded-md font-bold transition cursor-pointer ${
                            filterStatus === 'NOT_FOUND'
                              ? 'bg-rose-600 text-white shadow-2xs ring-2 ring-rose-300'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-300 animate-pulse'
                          }`}
                          title="คลิกเพื่อกรองดูเฉพาะรายการที่ไม่พบรหัส"
                        >
                          ❌ ไม่พบรหัส: {notFoundRows.length} (คลิกดู)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Dedicated Unmatched Box: แสดง รหัส - ชื่อ ที่ไม่พบรหัสอย่างชัดเจน */}
                  {notFoundRows.length > 0 && (
                    <div className="p-3 bg-rose-50/90 border border-rose-200 rounded-xl space-y-2 animate-in fade-in">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-bold text-rose-900 text-xs">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span>รายชื่อที่ไม่พบรหัสในโครงการ ({notFoundRows.length} รายการ):</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFilterStatus(filterStatus === 'NOT_FOUND' ? 'ALL' : 'NOT_FOUND')
                          }
                          className="text-[11px] font-bold text-rose-700 hover:text-rose-900 underline cursor-pointer"
                        >
                          {filterStatus === 'NOT_FOUND' ? 'แสดงข้อมูลทั้งหมด' : 'กรองตารางด้านล่าง'}
                        </button>
                      </div>

                      <div className="max-h-32 overflow-y-auto divide-y divide-rose-100 bg-white rounded-lg border border-rose-200 shadow-2xs">
                        {notFoundRows.map((row, idx) => (
                          <div
                            key={idx}
                            className="p-2 flex items-center justify-between text-xs hover:bg-rose-50/40 transition"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono font-bold text-rose-800 bg-rose-100 px-1.5 py-0.5 rounded text-[11px] shrink-0">
                                {row.studentCode || 'ไม่มีรหัส'}
                              </span>
                              <span className="font-semibold text-slate-800 truncate">
                                {row.studentName && row.studentName !== '-'
                                  ? row.studentName
                                  : '(ไม่ระบุชื่อในไฟล์)'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0 text-[11px]">
                              {row.seatNumber && (
                                <span className="text-slate-600 font-mono text-[10.5px]">
                                  ที่นั่ง: <strong className="text-rose-700 font-bold">{row.seatNumber}</strong>
                                </span>
                              )}
                              <span className="text-[10px] text-rose-600 font-medium bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                                {row.statusNote || 'ไม่พบในทะเบียน'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <p className="text-[10.5px] text-rose-700 leading-tight">
                        💡 รายการเหล่านี้จะไม่ถูกนำเข้าผังที่นั่ง ท่านสามารถนำรหัสและชื่อด้านบนไปตรวจสอบในไฟล์ Excel ว่าพิมพ์รหัสผิดหรือพิมพ์ตกหล่นหรือไม่
                      </p>
                    </div>
                  )}

                  {/* Filter Indicator */}
                  {filterStatus !== 'ALL' && (
                    <div className="flex items-center justify-between px-2 py-1 bg-slate-100 rounded-lg text-[11px] text-slate-700">
                      <span>
                        กำลังกรองแสดงสถานะ:{' '}
                        <strong>
                          {filterStatus === 'VALID' && '✓ ถูกต้อง'}
                          {filterStatus === 'NOT_FOUND' && '❌ ไม่พบรหัส'}
                          {filterStatus === 'DUPLICATE_SEAT' && '⚠️ ที่นั่งซ้ำ'}
                        </strong>{' '}
                        ({displayedRows.length} รายการ)
                      </span>
                      <button
                        type="button"
                        onClick={() => setFilterStatus('ALL')}
                        className="text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer underline text-[10.5px]"
                      >
                        ล้างตัวกรอง (แสดงทั้งหมด)
                      </button>
                    </div>
                  )}

                  <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-100 text-slate-600 sticky top-0 font-bold border-b">
                        <tr>
                          <th className="p-2 w-28">รหัสนิสิต</th>
                          <th className="p-2">ชื่อผู้เข้าร่วม</th>
                          <th className="p-2 w-16 text-center">พรรษา</th>
                          <th className="p-2 w-24">เลขที่นั่ง</th>
                          <th className="p-2 w-20">โซน</th>
                          <th className="p-2 w-28 text-center">ตรวจเช็คเข้าที่นั่ง</th>
                          <th className="p-2 w-28 text-center">สถานะ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {displayedRows.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="p-6 text-center text-slate-400">
                              ไม่พบข้อมูลตามตัวกรองที่เลือก
                            </td>
                          </tr>
                        ) : (
                          (filterStatus === 'NOT_FOUND' ? displayedRows : displayedRows.slice(0, 100)).map(
                            (row, idx) => (
                              <tr key={idx} className={`hover:bg-slate-50 ${row.status === 'NOT_FOUND' ? 'bg-rose-50/30' : ''}`}>
                                <td className="p-2 font-mono font-bold text-slate-800">{row.studentCode}</td>
                                <td className="p-2 text-slate-700 truncate max-w-[140px]">{row.studentName}</td>
                                <td className="p-2 text-center font-mono text-amber-700 font-bold">
                                  {row.vasa ? row.vasa : <span className="text-slate-300">-</span>}
                                </td>
                                <td className="p-2 font-mono font-extrabold text-indigo-700">
                                  {row.seatNumber || '-'}
                                </td>
                                <td className="p-2 text-slate-500">{row.seatZone || '-'}</td>
                                <td className="p-2 text-center">
                                  {row.seatCheckedIn === true ? (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                      ✓ เช็คอินแล้ว
                                    </span>
                                  ) : row.seatCheckedIn === false ? (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                                      ยังไม่เข้าที่นั่ง
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-slate-400">-</span>
                                  )}
                                </td>
                                <td className="p-2 text-center">
                                  {row.status === 'VALID' ? (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                      ✓ พร้อมบันทึก
                                    </span>
                                  ) : row.status === 'DUPLICATE_SEAT' ? (
                                    <span
                                      className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800"
                                      title={row.statusNote}
                                    >
                                      ⚠️ ที่นั่งซ้ำ
                                    </span>
                                  ) : (
                                    <span
                                      className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800"
                                      title={row.statusNote}
                                    >
                                      ❌ ไม่พบรหัส
                                    </span>
                                  )}
                                </td>
                              </tr>
                            )
                          )
                        )}
                      </tbody>
                    </table>
                  </div>

                  {displayedRows.length > 100 && filterStatus !== 'NOT_FOUND' && (
                    <div className="text-[10.5px] text-slate-500 text-center">
                      แสดง 100 รายการแรกจากทั้งหมด {displayedRows.length} รายการ (คลิกปุ่มกรองด้านบนเพื่อดูรายการเฉพาะสถานะได้)
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-200 rounded-xl transition cursor-pointer"
          >
            ปิด
          </button>

          {importExportTab === 'IMPORT' && (
            <button
              type="button"
              onClick={onApplyImport}
              disabled={isImporting || importPreviewRows.filter((r) => r.status !== 'NOT_FOUND').length === 0}
              className="px-5 py-2 text-xs font-bold bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl transition flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>
                {isImporting
                  ? 'กำลังบันทึกข้อมูล...'
                  : resetExistingSeats
                  ? `ล้างผังเดิมและบันทึกใหม่ (${importPreviewRows.filter((r) => r.status !== 'NOT_FOUND').length} คน)`
                  : `อัปเดตเฉพาะรายชื่อในไฟล์ (${importPreviewRows.filter((r) => r.status !== 'NOT_FOUND').length} คน)`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
