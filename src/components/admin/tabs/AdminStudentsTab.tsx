'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Users,
  GraduationCap,
  ExternalLink,
  Search,
  Eye,
  EyeOff,
  Trash2,
  Download,
  Upload,
  FileSpreadsheet,
  ChevronDown,
  Check,
  Archive,
  QrCode,
} from 'lucide-react';
import { Student, SystemSettings } from '@/types';
import { maskPassport } from '@/lib/utils';
import {
  StudentImportModal,
  ArchivedStudentsModal,
  StudentAccessSlipModal,
  BatchStudentAccessSlipsModal,
  StudentSelfServiceQrModal,
} from '../modals';
import { downloadStudentsCSV } from '@/components/students/studentCsvParser';

interface AdminStudentsTabProps {
  studentsCount: { total: number; thai: number; intl: number };
  filteredStudents: Student[];
  allStudents?: Student[];
  onRefresh?: () => void;
  studentSearch: string;
  setStudentSearch: (val: string) => void;
  studentProgramFilter: string;
  setStudentProgramFilter: React.Dispatch<React.SetStateAction<'THAI' | 'ENGLISH' | 'ALL'>> | ((val: 'THAI' | 'ENGLISH' | 'ALL') => void);
  studentStatusFilter: string;
  setStudentStatusFilter: (val: string) => void;
  studentYearFilter: string;
  setStudentYearFilter: (val: string) => void;
  unmaskPassport: boolean;
  setUnmaskPassport: (val: boolean) => void;
  adminSelectedStudentCodes: Set<string>;
  setAdminSelectedStudentCodes: (val: Set<string>) => void;
  isAllAdminStudentsSelected: boolean;
  toggleSelectAllAdminStudents: () => void;
  toggleSelectAdminStudent: (code: string) => void;
  openPromotionModal: () => void;
  openDeleteBulkStudentsModal: () => void;
  openDeleteSingleStudentModal: (student: Student) => void;
  settings?: Partial<SystemSettings>;
}

export const AdminStudentsTab: React.FC<AdminStudentsTabProps> = ({
  studentsCount,
  filteredStudents,
  allStudents = [],
  onRefresh,
  studentSearch,
  setStudentSearch,
  studentProgramFilter,
  setStudentProgramFilter,
  studentStatusFilter,
  setStudentStatusFilter,
  studentYearFilter,
  setStudentYearFilter,
  unmaskPassport,
  setUnmaskPassport,
  adminSelectedStudentCodes,
  setAdminSelectedStudentCodes,
  isAllAdminStudentsSelected,
  toggleSelectAllAdminStudents,
  toggleSelectAdminStudent,
  openPromotionModal,
  openDeleteBulkStudentsModal,
  openDeleteSingleStudentModal,
  settings,
}) => {
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isArchiveModalOpen, setIsArchiveModalOpen] = useState(false);
  const [isSweepingInactive, setIsSweepingInactive] = useState(false);
  const [selectedStudentForSlip, setSelectedStudentForSlip] = useState<Student | null>(null);
  const [isBatchSlipsOpen, setIsBatchSlipsOpen] = useState(false);
  const [isSelfServiceQrOpen, setIsSelfServiceQrOpen] = useState(false);

  const sourceList = allStudents.length > 0 ? allStudents : filteredStudents;
  const inactiveStudentsInRegistry = sourceList.filter((s) => {
    const st = (s.studyStatus || '').trim();
    return ['สำเร็จการศึกษา', 'จบการศึกษา', 'พ้นสภาพ', 'ลาออก', 'ย้ายออก', 'จำหน่าย'].some(
      (kw) => st === kw || st.includes(kw)
    );
  });

  const handleSweepInactive = async () => {
    if (inactiveStudentsInRegistry.length === 0) return;
    if (
      !confirm(
        `ยืนยันการย้ายนิสิตที่มีสถานะ สำเร็จการศึกษา / พ้นสภาพ / ลาออก / ย้ายออก จำนวน ${inactiveStudentsInRegistry.length} รูป/คน ออกจากทะเบียนปัจจุบัน ไปเก็บใน "แฟ้มประวัตินิสิต (Students_Archive)" เพื่อให้ยอดนิสิตที่ยังศึกษาอยู่ตรงตามจริงหรือไม่?`
      )
    ) {
      return;
    }

    setIsSweepingInactive(true);
    try {
      const res = await fetch('/api/students', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'archive-inactive' }),
      });
      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || 'ไม่สามารถย้ายข้อมูลได้');
      }
      alert(`✅ ${data.message}`);
      if (onRefresh) onRefresh();
    } catch (err: unknown) {
      alert('เกิดข้อผิดพลาด: ' + ((err instanceof Error ? err.message : String(err)) || 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้'));
    } finally {
      setIsSweepingInactive(false);
    }
  };

  const exportStudentsToCSV = (list: Student[], filename: string) => {
    downloadStudentsCSV(list, filename);
    setIsExportMenuOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-orange-600" />
            ระบบทะเบียนนิสิตปัจจุบัน (Active Student Registry)
          </h2>
          <p className="text-xs text-slate-500">
            นิสิตที่กำลังศึกษาอยู่จริงทั้งหมด <strong className="text-slate-800">{studentsCount.total}</strong> รูป/คน (ภาคภาษาไทย {studentsCount.thai} • ภาคภาษาอังกฤษ {studentsCount.intl}) • นิสิตจบ/พ้นสภาพ/ลาออก/ย้ายออก แยกเก็บในแฟ้มประวัตินิสิต
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Import Button */}
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition cursor-pointer"
            title="นำเข้าข้อมูลนิสิตจากไฟล์ Excel / CSV หรือวางข้อความ"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>📥 นำเข้า Excel / CSV</span>
          </button>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer"
              title="ส่งออกรายชื่อนิสิตเป็นไฟล์ Excel / CSV"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>📤 ส่งออก Excel / CSV</span>
              <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${isExportMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {isExportMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsExportMenuOpen(false)}
                />
                <div className="absolute right-0 mt-1.5 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50 text-xs text-slate-700 space-y-0.5 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-3 py-1 text-[10px] font-bold text-slate-400 border-b border-slate-100">
                    เลือกรูปแบบการส่งออก (UTF-8 BOM สำหรับ Excel)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const list = allStudents.length > 0 ? allStudents : filteredStudents;
                      exportStudentsToCSV(list, `students_all_${new Date().toISOString().slice(0, 10)}.csv`);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 transition flex items-center justify-between cursor-pointer"
                  >
                    <span>📄 ส่งออกทั้งหมด</span>
                    <span className="font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-bold">
                      {studentsCount.total} คน
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportStudentsToCSV(filteredStudents, `students_filtered_${new Date().toISOString().slice(0, 10)}.csv`);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 transition flex items-center justify-between cursor-pointer"
                  >
                    <span>🔍 ส่งออกตามตัวกรองที่แสดง</span>
                    <span className="font-mono text-[10px] bg-amber-50 px-1.5 py-0.5 rounded text-amber-700 font-bold border border-amber-200">
                      {filteredStudents.length} คน
                    </span>
                  </button>
                  {adminSelectedStudentCodes.size > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const baseList = allStudents.length > 0 ? allStudents : filteredStudents;
                        const selectedList = baseList.filter((s) => adminSelectedStudentCodes.has(s.studentCode));
                        exportStudentsToCSV(selectedList, `students_selected_${new Date().toISOString().slice(0, 10)}.csv`);
                      }}
                      className="w-full px-3 py-2 text-left hover:bg-rose-50 text-rose-800 transition flex items-center justify-between cursor-pointer font-bold border-t border-slate-100"
                    >
                      <span>✅ ส่งออกเฉพาะที่เลือก</span>
                      <span className="font-mono text-[10px] bg-rose-100 px-1.5 py-0.5 rounded text-rose-800">
                        {adminSelectedStudentCodes.size} คน
                      </span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Archived Students Button */}
          <button
            type="button"
            onClick={() => setIsArchiveModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300/80 rounded-xl text-xs font-bold shadow-2xs transition cursor-pointer"
            title="เปิดดูแฟ้มประวัตินิสิต (สำเร็จการศึกษา / พ้นสภาพ / ลาออก / ย้ายออก) และกู้คืนข้อมูล (Google Sheets: Students_Archive)"
          >
            <Archive className="w-3.5 h-3.5 text-amber-700" />
            <span>📁 แฟ้มประวัตินิสิต (จบ/พ้นสภาพ/ลาออก)</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBatchSlipsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-500/20 transition cursor-pointer"
            title="พิมพ์บัตรแจ้งรหัสผ่านเข้าระบบสำหรับนิสิต ยกชั้นปี (เช่น นิสิตปี 1 เข้าใหม่) หรือตามตัวกรอง"
          >
            <span>🪪</span>
            <span>พิมพ์บัตรเข้าระบบ (ยกชั้นปี)</span>
          </button>

          {/* Student Self-Service Profile QR Code Button */}
          <button
            type="button"
            onClick={() => setIsSelfServiceQrOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-600/20 transition cursor-pointer"
            title="สร้าง QR Code ประชาสัมพันธ์ให้นิสิตสแกนเข้าสู่ระบบเพื่อตรวจสอบและอัปเดตข้อมูลประวัติตนเอง"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>📱 QR Code ให้นิสิตแก้ไขประวัติ</span>
          </button>

          <button
            type="button"
            onClick={openPromotionModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-600/20 transition cursor-pointer"
          >
            <GraduationCap className="w-4 h-4" />
            <span>🎓 เลื่อนชั้นปี / จบการศึกษา</span>
          </button>
          <Link
            href="/students"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-600/20 transition cursor-pointer"
          >
            <span>จอเต็มรูปแบบ</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Smart Alert Banner if Inactive Students (Graduated / Retired / Resigned / Transferred) exist in Active Registry */}
      {inactiveStudentsInRegistry.length > 0 && (
        <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 border border-amber-300 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs animate-in fade-in">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Archive className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs sm:text-sm font-extrabold text-amber-950">
                พบนิสิตสถานะ สำเร็จการศึกษา / พ้นสภาพ / ลาออก / ย้ายออก ค้างอยู่ในทะเบียนปัจจุบัน จำนวน {inactiveStudentsInRegistry.length} รูป/คน
              </div>
              <div className="text-[11px] text-amber-800 mt-0.5">
                แนะนำให้กดย้ายเข้าสู่ <strong>แฟ้มประวัตินิสิต (Students_Archive)</strong> เพื่อให้ยอดจำนวนนิสิตปัจจุบันสะท้อนเฉพาะผู้ที่ยังศึกษาอยู่จริง
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={isSweepingInactive}
            onClick={handleSweepInactive}
            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-extrabold shadow-md shadow-amber-600/20 flex items-center justify-center gap-2 transition cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Archive className="w-4 h-4" />
            <span>
              {isSweepingInactive
                ? 'กำลังย้ายเข้าแฟ้มประวัติ...'
                : `📦 ย้ายเข้าแฟ้มประวัติทั้งหมด (${inactiveStudentsInRegistry.length} คน)`}
            </span>
          </button>
        </div>
      )}

      {/* Filters & Search Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
          <div className="relative flex-1 w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="ค้นหาด้วยรหัสนิสิต, ชื่อ-สกุล, สัญชาติ หรือ Passport..."
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          {/* Program Filter Pills */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl text-xs font-bold w-full md:w-auto shrink-0">
            <button
              onClick={() => setStudentProgramFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition ${
                studentProgramFilter === 'ALL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              ทุกหลักสูตร
            </button>
            <button
              onClick={() => setStudentProgramFilter('THAI')}
              className={`px-3 py-1.5 rounded-lg transition ${
                studentProgramFilter === 'THAI' ? 'bg-emerald-600 text-white shadow-sm' : 'text-emerald-700'
              }`}
            >
              🇹🇭 ภาคไทย
            </button>
            <button
              onClick={() => setStudentProgramFilter('ENGLISH')}
              className={`px-3 py-1.5 rounded-lg transition ${
                studentProgramFilter === 'ENGLISH' ? 'bg-purple-600 text-white shadow-sm' : 'text-purple-700'
              }`}
            >
              🌐 ภาคอังกฤษ (EN)
            </button>
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
          <select
            value={studentStatusFilter}
            onChange={(e) => setStudentStatusFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium"
          >
            <option value="ALL">สถานภาพ: ทั้งหมด</option>
            <option value="กำลังศึกษา">กำลังศึกษา (ปกติ)</option>
            <option value="ย้ายเข้า">ย้ายเข้า</option>
            <option value="ย้ายออก">ย้ายออก</option>
            <option value="เทียบโอน">เทียบโอน</option>
            <option value="สำเร็จการศึกษา">สำเร็จการศึกษา</option>
          </select>

          <select
            value={studentYearFilter}
            onChange={(e) => setStudentYearFilter(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium"
          >
            <option value="ALL">ชั้นปี: ทั้งหมด</option>
            <option value="1">ชั้นปีที่ 1</option>
            <option value="2">ชั้นปีที่ 2</option>
            <option value="3">ชั้นปีที่ 3</option>
            <option value="4">ชั้นปีที่ 4</option>
          </select>

          <button
            type="button"
            onClick={() => setUnmaskPassport(!unmaskPassport)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition ml-auto cursor-pointer ${
              unmaskPassport
                ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-sm'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {unmaskPassport ? <Eye className="w-3.5 h-3.5 text-amber-600" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
            <span>{unmaskPassport ? 'แสดง Passport เต็ม' : '🔒 ซ่อนเลข Passport (PDPA)'}</span>
          </button>

          <span className="text-slate-400 font-medium">
            แสดง {filteredStudents.length} รายการ
          </span>
        </div>
      </div>

      {/* Bulk Archive / Deletion Action Banner */}
      {adminSelectedStudentCodes.size > 0 && (
        <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-sm animate-in fade-in">
          <div className="flex items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-amber-600 text-white font-bold text-sm flex items-center justify-center shadow-sm">
              {adminSelectedStudentCodes.size}
            </span>
            <div>
              <div className="text-xs font-bold text-amber-950">
                เลือกนิสิต {adminSelectedStudentCodes.size} รูป/คน
              </div>
              <div className="text-[11px] text-amber-800">
                สามารถย้ายเข้าสู่แฟ้มประวัตินิสิต (สำเร็จการศึกษา / ลาออก / ย้ายออก / พ้นสภาพ / จำหน่าย) ยกชุดได้ทันที
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAdminSelectedStudentCodes(new Set())}
              className="text-xs text-amber-800 hover:text-amber-950 underline font-semibold ml-2 cursor-pointer"
            >
              ยกเลิกการเลือก
            </button>
          </div>
          <button
            type="button"
            onClick={openDeleteBulkStudentsModal}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-md shadow-amber-600/20 flex items-center gap-2 transition cursor-pointer"
          >
            <Archive className="w-4 h-4" />
            <span>📦 ย้ายที่เลือกเข้าแฟ้มประวัติ ({adminSelectedStudentCodes.size} คน)</span>
          </button>
        </div>
      )}

      {/* Students Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b">
              <tr>
                <th className="px-3.5 py-3.5 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isAllAdminStudentsSelected}
                    onChange={toggleSelectAllAdminStudents}
                    className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                    title={isAllAdminStudentsSelected ? 'ยกเลิกการเลือกทั้งหมด' : 'เลือกทั้งหมดที่แสดง'}
                  />
                </th>
                <th className="px-4 py-3.5">รหัสนิสิต</th>
                <th className="px-4 py-3.5">ชื่อ - นามสกุล</th>
                <th className="px-4 py-3.5">สัญชาติ / Passport</th>
                <th className="px-4 py-3.5">หลักสูตร / ชั้นปี</th>
                <th className="px-4 py-3.5 text-center">สถานภาพ</th>
                <th className="px-4 py-3.5 text-center">เกรด (GPA)</th>
                <th className="px-4 py-3.5 text-right">การจัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-slate-400">
                    ไม่พบข้อมูลนิสิตตามเงื่อนไขที่เลือก
                  </td>
                </tr>
              ) : (
                filteredStudents.slice(0, 100).map((s, idx) => {
                  const isEnglish = s.programType === 'ENGLISH' || (s.nationality !== 'ไทย' && s.nationality !== 'Thai' && Boolean(s.passportNo));
                  const isSelected = adminSelectedStudentCodes.has(s.studentCode);

                  return (
                    <tr
                      key={`${s.studentCode || s.id || 'stu'}-${idx}`}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isSelected ? 'bg-rose-50/40' : ''
                      }`}
                    >
                      <td className="px-3.5 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectAdminStudent(s.studentCode)}
                          className="rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3.5 font-mono font-extrabold text-sm text-orange-700 tracking-tight whitespace-nowrap">
                        {s.studentCode}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-900">
                        <div>{s.fullName || `${s.firstName || ''} ${s.lastName || ''}`}</div>
                        <div className="text-[11px] text-slate-400">{s.email || '-'}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-slate-700 font-medium">
                          {s.nationality === 'ไทย' || s.nationality === 'Thai' ? '🇹🇭 ไทย' : `🌐 ${s.nationality || 'ต่างชาติ'}`}
                        </div>
                        {s.passportNo && (
                          <div className="font-mono text-[11px] text-purple-700">
                            Pass: {maskPassport(s.passportNo, unmaskPassport)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isEnglish
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {isEnglish ? '🌐 EN Program' : '🇹🇭 ภาคไทย'}
                        </span>
                        <span className="ml-1.5 text-slate-600 font-semibold text-[11px]">
                          {s.degree || 'ปริญญาตรี'} • ปี {s.yearLevel || 1}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            s.studyStatus === 'สำเร็จการศึกษา'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : s.studyStatus === 'ย้ายออก'
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : s.studyStatus === 'ย้ายเข้า'
                              ? 'bg-sky-100 text-sky-800 border-sky-200'
                              : s.studyStatus === 'เทียบโอน'
                              ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {s.studyStatus || 'ปกติ'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono font-bold text-slate-700">
                        {s.gpa ? Number(s.gpa).toFixed(2) : '-'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedStudentForSlip(s)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-orange-800 bg-orange-50 hover:bg-orange-100 border border-orange-200 transition inline-flex items-center gap-1 cursor-pointer"
                            title="พิมพ์บัตรแจ้งรหัสผ่านเข้าระบบสำหรับนิสิตรายนี้"
                          >
                            <span>🪪</span>
                            <span>บัตร</span>
                          </button>
                          <Link
                            href={`/students?search=${s.studentCode}&edit=true`}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-orange-700 bg-orange-50 hover:bg-orange-100 transition inline-flex items-center gap-1"
                          >
                            <span>แก้ไข</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openDeleteSingleStudentModal(s)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 transition inline-flex items-center gap-1 cursor-pointer"
                            title="ย้ายเข้าแฟ้มประวัตินิสิต (สำเร็จการศึกษา / ลาออก / ย้ายออก / พ้นสภาพ / จำหน่าย)"
                          >
                            <Archive className="w-3 h-3 text-amber-700" />
                            <span>ย้ายเก็บ</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filteredStudents.length > 100 && (
          <div className="p-3.5 bg-slate-50 border-t border-slate-200 text-center text-xs text-slate-500">
            แสดง 100 รายการแรกจากทั้งหมด {filteredStudents.length} รายการ (ใช้ช่องค้นหาเพื่อค้นหานิสิตที่ต้องการ)
          </div>
        )}
      </div>

      {/* Student Import Modal */}
      {isImportModalOpen && (
        <StudentImportModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          existingStudents={allStudents.length > 0 ? allStudents : filteredStudents}
          onSuccess={() => {
            if (onRefresh) onRefresh();
          }}
        />
      )}

      {/* Archived Students Modal (Google Sheets: Students_Archive) */}
      {isArchiveModalOpen && (
        <ArchivedStudentsModal
          isOpen={isArchiveModalOpen}
          onClose={() => setIsArchiveModalOpen(false)}
          onStudentRestored={() => {
            if (onRefresh) onRefresh();
          }}
        />
      )}

      {/* Single Student Access Slip Modal */}
      {selectedStudentForSlip && (
        <StudentAccessSlipModal
          student={selectedStudentForSlip}
          onClose={() => setSelectedStudentForSlip(null)}
          settings={settings}
        />
      )}

      {/* Batch Student Access Slips Modal */}
      {isBatchSlipsOpen && (
        <BatchStudentAccessSlipsModal
          isOpen={isBatchSlipsOpen}
          onClose={() => setIsBatchSlipsOpen(false)}
          students={allStudents.length > 0 ? allStudents : filteredStudents}
          selectedStudentCodes={adminSelectedStudentCodes}
          settings={settings}
        />
      )}

      {/* Student Self-Service Profile QR Code Modal */}
      {isSelfServiceQrOpen && (
        <StudentSelfServiceQrModal
          isOpen={isSelfServiceQrOpen}
          onClose={() => setIsSelfServiceQrOpen(false)}
          settings={settings}
        />
      )}
    </div>
  );
};
