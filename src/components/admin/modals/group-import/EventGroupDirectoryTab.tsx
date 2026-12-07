'use client';

import React from 'react';
import type { Student } from '@/types/student';

interface EventGroupDirectoryTabProps {
  dirGroupNum: number;
  setDirGroupNum: (v: number) => void;
  dirGroupName: string;
  setDirGroupName: (v: string) => void;
  useGroupSpecificCode: boolean;
  setUseGroupSpecificCode: (v: boolean) => void;
  dirCodePrefix: string;
  setDirCodePrefix: (v: string) => void;
  dirStartSeq: number;
  setDirStartSeq: (v: number) => void;
  dirSearch: string;
  setDirSearch: (v: string) => void;
  dirYearFilter: string;
  setDirYearFilter: (v: string) => void;
  dirProgramFilter: string;
  setDirProgramFilter: (v: string) => void;
  isLoadingDirectory: boolean;
  filteredDirectoryStudents: Student[];
  selectedStudentIds: string[];
  onSelectAllFiltered: () => void;
  onToggleStudent: (sid: string) => void;
}

export const EventGroupDirectoryTab: React.FC<EventGroupDirectoryTabProps> = ({
  dirGroupNum,
  setDirGroupNum,
  dirGroupName,
  setDirGroupName,
  useGroupSpecificCode,
  setUseGroupSpecificCode,
  dirCodePrefix,
  setDirCodePrefix,
  dirStartSeq,
  setDirStartSeq,
  dirSearch,
  setDirSearch,
  dirYearFilter,
  setDirYearFilter,
  dirProgramFilter,
  setDirProgramFilter,
  isLoadingDirectory,
  filteredDirectoryStudents,
  selectedStudentIds,
  onSelectAllFiltered,
  onToggleStudent,
}) => {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-3 rounded-2xl bg-blue-50/60 border border-blue-200">
        <div>
          <label className="text-[11px] font-bold text-blue-900 block mb-1">เลขกลุ่ม:</label>
          <input
            type="number"
            min={1}
            value={dirGroupNum}
            onChange={(e) => setDirGroupNum(Math.max(1, Number(e.target.value) || 1))}
            className="w-full px-2.5 py-1.5 rounded-xl border border-blue-300 bg-white font-mono font-bold"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-blue-900 block mb-1">
            ชื่อกลุ่ม (ถ้ามี):
          </label>
          <input
            type="text"
            placeholder={`กลุ่มที่ ${dirGroupNum}`}
            value={dirGroupName}
            onChange={(e) => setDirGroupName(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-xl border border-blue-300 bg-white"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-blue-900 block mb-1">
            รหัสนำหน้าเฉพาะกลุ่ม:
          </label>
          <input
            type="text"
            maxLength={4}
            disabled={!useGroupSpecificCode}
            value={dirCodePrefix}
            onChange={(e) => setDirCodePrefix(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-xl border border-blue-300 bg-white font-mono uppercase disabled:opacity-50"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-blue-900 block mb-1">
            เริ่มนับเลขลำดับที่:
          </label>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              disabled={!useGroupSpecificCode}
              value={dirStartSeq}
              onChange={(e) => setDirStartSeq(Math.max(1, Number(e.target.value) || 1))}
              className="w-20 px-2.5 py-1.5 rounded-xl border border-blue-300 bg-white font-mono disabled:opacity-50"
            />
            <label className="flex items-center gap-1 text-[11px] font-semibold text-blue-900 cursor-pointer">
              <input
                type="checkbox"
                checked={useGroupSpecificCode}
                onChange={(e) => setUseGroupSpecificCode(e.target.checked)}
                className="accent-blue-600"
              />
              <span>สร้างเลขเฉพาะกลุ่ม</span>
            </label>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <input
          type="text"
          placeholder="ค้นหารหัสนิสิต / ชื่อ / สาขา..."
          value={dirSearch}
          onChange={(e) => setDirSearch(e.target.value)}
          className="sm:col-span-2 px-3 py-1.5 rounded-xl border border-slate-300"
        />
        <select
          value={dirYearFilter}
          onChange={(e) => setDirYearFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white"
        >
          <option value="ALL">ทุกชั้นปี</option>
          <option value="1">ชั้นปี 1</option>
          <option value="2">ชั้นปี 2</option>
          <option value="3">ชั้นปี 3</option>
          <option value="4">ชั้นปี 4</option>
        </select>
        <select
          value={dirProgramFilter}
          onChange={(e) => setDirProgramFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white"
        >
          <option value="ALL">ทุกหลักสูตร</option>
          <option value="THAI">ภาคปกติ (ไทย)</option>
          <option value="ENGLISH">นานาชาติ</option>
        </select>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-slate-600 font-semibold">
          พบนิสิต {filteredDirectoryStudents.length} คน • เลือกแล้ว {selectedStudentIds.length} คน
        </span>
        <button
          type="button"
          onClick={onSelectAllFiltered}
          className="text-blue-600 font-bold hover:underline cursor-pointer"
        >
          เลือก / ยกเลิกทั้งหมดที่กรองอยู่
        </button>
      </div>

      <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
        {isLoadingDirectory ? (
          <div className="p-6 text-center text-slate-500">กำลังโหลดข้อมูลนิสิต...</div>
        ) : filteredDirectoryStudents.length === 0 ? (
          <div className="p-6 text-center text-slate-400">ไม่พบนิสิตตามตัวกรอง</div>
        ) : (
          filteredDirectoryStudents.slice(0, 120).map((stu) => {
            const sid = stu.id || stu.studentCode;
            const checked = selectedStudentIds.includes(sid);
            return (
              <label
                key={sid}
                className={`px-3 py-2 flex items-center gap-3 cursor-pointer hover:bg-slate-50 ${
                  checked ? 'bg-blue-50/70' : ''
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleStudent(sid)}
                  className="rounded accent-blue-600"
                />
                <span className="font-mono text-slate-600 w-24 shrink-0">{stu.studentCode}</span>
                <span className="font-semibold text-slate-800 flex-1 truncate">
                  {stu.fullName ||
                    [stu.title, stu.firstName, stu.lastName].filter(Boolean).join(' ')}
                </span>
                <span className="text-[11px] text-slate-500">
                  ปี {stu.yearLevel} • {stu.major || '-'}
                </span>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
};
