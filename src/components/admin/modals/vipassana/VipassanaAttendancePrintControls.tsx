'use client';

import React from 'react';
import { Camera, FileDown, Loader2, MapPin, Printer } from 'lucide-react';

interface VipassanaAttendancePrintControlsProps {
  scannerStaff: string;
  setScannerStaff: (value: string) => void;
  detectedScanners: string[];
  printBlankRows: boolean;
  setPrintBlankRows: (value: boolean) => void;
  hideCheckmarks: boolean;
  setHideCheckmarks: (value: boolean) => void;
  showPrintDate: boolean;
  onToggleShowPrintDate: () => void;
  isExportingPdf: boolean;
  onExportPdf: () => void;
  onPrintA4: () => void;
  customLocation: string;
  setCustomLocation: (value: string) => void;
  eventLocation?: string;
}

export const VipassanaAttendancePrintControls: React.FC<VipassanaAttendancePrintControlsProps> = ({
  scannerStaff,
  setScannerStaff,
  detectedScanners,
  printBlankRows,
  setPrintBlankRows,
  hideCheckmarks,
  setHideCheckmarks,
  showPrintDate,
  onToggleShowPrintDate,
  isExportingPdf,
  onExportPdf,
  onPrintA4,
  customLocation,
  setCustomLocation,
  eventLocation,
}) => {
  return (
    <div className="w-full max-w-[800px] bg-amber-50/90 border border-amber-200/90 rounded-2xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[280px]">
        <span className="font-bold text-amber-950 flex items-center gap-1.5 shrink-0">
          <Camera className="w-4 h-4 text-emerald-600" />
          อาจารย์/เจ้าหน้าที่ ที่สแกนตรวจเช็ค (กรณีสแกน QR Code):
        </span>
        <input
          type="text"
          placeholder="พิมพ์ชื่อผู้สแกนตรวจเช็ค (หรือเว้นว่างเพื่อเซ็นสด)..."
          value={scannerStaff}
          onChange={(e) => setScannerStaff(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 flex-1 min-w-[200px] outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
        />
        {detectedScanners.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            <span className="text-[10.5px] text-slate-500">เลือก:</span>
            {detectedScanners.map((name, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setScannerStaff(name)}
                className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold bg-white border border-amber-200 text-amber-900 hover:bg-amber-100 transition cursor-pointer"
              >
                + {name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Print Options & Actions */}
      <div className="flex items-center gap-2 flex-wrap justify-end">
        <label className="flex items-center gap-1.5 text-xs text-slate-700 font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={printBlankRows}
            onChange={(e) => setPrintBlankRows(e.target.checked)}
            className="rounded text-purple-600 focus:ring-purple-500"
          />
          <span>พิมพ์แบบฟอร์มเปล่า</span>
        </label>

        {!printBlankRows && (
          <label
            className="flex items-center gap-1.5 text-xs text-purple-950 font-bold bg-white px-2 py-1 rounded-lg border border-purple-200 cursor-pointer shadow-2xs"
            title="ซ่อนเครื่องหมาย ✓ ใน 4 ช่องเวลา เพื่อให้เป็นช่องว่างสำหรับเดินตรวจและเซ็นสด"
          >
            <input
              type="checkbox"
              checked={hideCheckmarks}
              onChange={(e) => setHideCheckmarks(e.target.checked)}
              className="rounded text-purple-600 focus:ring-purple-500"
            />
            <span>ซ่อนเครื่องหมาย ✓ (เว้น 4 ช่องว่าง)</span>
          </label>
        )}

        <button
          type="button"
          onClick={onToggleShowPrintDate}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition shadow-2xs cursor-pointer border ${
            showPrintDate
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
              : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
          }`}
          title={
            showPrintDate
              ? 'คลิกเพื่อปิดแสดงวันที่ (จะแสดงเป็น จุดประ .......... แทน)'
              : 'คลิกเพื่อเปิดแสดงวันที่'
          }
        >
          <span>วันที่ในเอกสาร:</span>
          <span
            className={`px-1.5 py-0.2 rounded text-[10px] text-white font-extrabold ${
              showPrintDate ? 'bg-emerald-600' : 'bg-slate-500'
            }`}
          >
            {showPrintDate ? 'เปิดแสดง' : 'ปิด (..........)'}
          </span>
        </button>

        <button
          type="button"
          onClick={onExportPdf}
          disabled={isExportingPdf}
          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer disabled:opacity-50"
          title="บันทึกแบบฟอร์มเอกสารเช็คชื่อเป็นไฟล์ PDF"
        >
          {isExportingPdf ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileDown className="w-4 h-4" />
          )}
          <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'บันทึก PDF (Save PDF)'}</span>
        </button>

        <button
          type="button"
          onClick={onPrintA4}
          className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>สั่งพิมพ์เอกสาร A4 (Print Now)</span>
        </button>
      </div>

      {/* Custom Venue Location Input */}
      <div className="w-full flex items-center gap-2 pt-2 border-t border-amber-200/60 flex-wrap sm:flex-nowrap">
        <span className="font-bold text-amber-950 flex items-center gap-1.5 shrink-0 text-xs">
          <MapPin className="w-3.5 h-3.5 text-rose-500" />
          สถานที่จัดกิจกรรม (พิมพ์แก้ไขได้เอง):
        </span>
        <input
          type="text"
          placeholder="พิมพ์สถานที่จัด เช่น อาคารวิปัสสนาธุระ (อาคารสมเด็จพระพุฒาจารย์ (อาจ อาสภมหาเถร) มจร..."
          value={customLocation}
          onChange={(e) => setCustomLocation(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 flex-1 min-w-[280px] outline-none focus:ring-2 focus:ring-purple-500 shadow-2xs"
        />
        {eventLocation && eventLocation !== customLocation && (
          <button
            type="button"
            onClick={() => setCustomLocation(eventLocation || '')}
            className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-amber-100/90 hover:bg-amber-200 text-amber-900 border border-amber-300 transition cursor-pointer shrink-0"
            title="คืนค่าเป็นสถานที่ตามที่ระบุในโครงการ"
          >
            รีเซ็ตตามโครงการ
          </button>
        )}
      </div>
    </div>
  );
};
