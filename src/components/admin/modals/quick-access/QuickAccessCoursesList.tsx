'use client';

import React from 'react';
import { Search } from 'lucide-react';
import type { TimetableItem } from '@/types';
import type { AccessMode } from '../AcademicYearQuickAccessModal';

interface QuickAccessCoursesListProps {
  courseSearch: string;
  setCourseSearch: (v: string) => void;
  filteredCoursesInSemester: TimetableItem[];
  selectedModes: AccessMode[];
  origin: string;
  currentAcademic?: { semester: number; academicYear: string };
  onSelectCourseQr: (courseCode: string) => void;
  onCopyCourseUrl: (url: string) => void;
}

export const QuickAccessCoursesList: React.FC<QuickAccessCoursesListProps> = ({
  courseSearch,
  setCourseSearch,
  filteredCoursesInSemester,
  selectedModes,
  origin,
  currentAcademic,
  onSelectCourseQr,
  onCopyCourseUrl,
}) => {
  return (
    <div className="space-y-3">
      {/* Search in Semester */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="ค้นหาด้วยรหัสวิชา, ชื่อวิชา, ชื่ออาจารย์ผู้สอน, ห้องเรียน..."
          value={courseSearch}
          onChange={(e) => setCourseSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/20"
        />
      </div>

      {/* Course Table / Cards */}
      <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
            <tr>
              <th className="py-2.5 px-3">รหัสวิชา & รายวิชา</th>
              <th className="py-2.5 px-3">อาจารย์ผู้สอน</th>
              <th className="py-2.5 px-3">วัน-เวลา / ห้อง</th>
              <th className="py-2.5 px-3 text-right">ลิงก์ด่วน</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredCoursesInSemester.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-slate-400">
                  ไม่พบรายวิชาที่ตรงกับเงื่อนไขการค้นหา
                </td>
              </tr>
            ) : (
              filteredCoursesInSemester.map((c, idx) => {
                const targetM = selectedModes[0] || 'ROLL_CALL';
                const courseUrl = `${origin}/attendance?course=${encodeURIComponent(c.courseCode)}&mode=${targetM}&semester=${currentAcademic?.semester}&year=${currentAcademic?.academicYear}`;
                return (
                  <tr key={`${c.courseCode}_${idx}`} className="hover:bg-slate-50 transition">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900 font-mono text-[11px]">
                        {c.courseCode}
                      </div>
                      <div className="text-slate-600 line-clamp-1">{c.courseName}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 font-medium">
                      {c.instructor || '-'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                      <div>
                        {c.startTime} - {c.endTime} น.
                      </div>
                      <div>{c.room || 'ไม่ระบุห้อง'}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectCourseQr(c.courseCode)}
                        className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 font-bold text-[11px] transition cursor-pointer"
                        title="ดู QR Code รายวิชานี้"
                      >
                        ดู QR
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopyCourseUrl(courseUrl)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-[11px] transition cursor-pointer"
                        title="คัดลอกลิงก์รายวิชานี้"
                      >
                        คัดลอกลิงก์
                      </button>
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
