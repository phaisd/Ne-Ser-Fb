'use client';

import React from 'react';
import { X, Settings, Plus, Trash2, Save } from 'lucide-react';
import type { EventSeatingConfig, SeatZone } from '@/types/event';
import { ZONE_COLORS } from './types';

interface SeatMapZoneConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: EventSeatingConfig;
  setConfig: React.Dispatch<React.SetStateAction<EventSeatingConfig>>;
  onSave: (config: EventSeatingConfig) => Promise<void>;
  isSaving: boolean;
  onAddZone: () => void;
  onRemoveZone: (zoneId: string) => void;
  onUpdateZone: (zoneId: string, updates: Partial<SeatZone>) => void;
}

export const SeatMapZoneConfigModal: React.FC<SeatMapZoneConfigModalProps> = ({
  isOpen,
  onClose,
  config,
  setConfig,
  onSave,
  isSaving,
  onAddZone,
  onRemoveZone,
  onUpdateZone,
}) => {
  if (!isOpen) return null;

  const totalSeats = config.zones.reduce(
    (sum, z) => sum + (Math.max(1, z.rows || 1) * Math.max(1, z.cols || 1)),
    0
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-slate-900 to-slate-800 text-white flex items-center justify-between shrink-0">
          <div>
            <h4 className="font-extrabold text-sm sm:text-base flex items-center gap-2">
              <Settings className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
              <span>ตั้งค่าผังและขนาดโซนที่นั่ง</span>
            </h4>
            <p className="text-[11px] text-slate-300 mt-0.5">
              ทั้งหมด {config.zones.length} โซน • ความจุรวม {totalSeats.toLocaleString()} ที่นั่ง (ก่อนหักทางเดิน/ที่นั่งปิด)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5 text-xs">
          {/* Venue Info */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">สถานที่จัดงาน / อาคาร:</label>
              <input
                type="text"
                value={config.venueName || ''}
                onChange={(e) => setConfig({ ...config, venueName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                placeholder="เช่น อาคารสถาบันวิปัสสนาธุระ มจร"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 block">ห้อง / หอประชุม:</label>
              <input
                type="text"
                value={config.roomName || ''}
                onChange={(e) => setConfig({ ...config, roomName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                placeholder="เช่น หอประชุมใหญ่ ชั้น 3"
              />
            </div>
          </div>

          {/* Zones List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-sm text-slate-800">
                รายการโซน ({config.zones.length} โซน)
              </span>
              <button
                type="button"
                onClick={onAddZone}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่มโซนใหม่</span>
              </button>
            </div>

            <div className="space-y-3">
              {config.zones.map((zone, zIdx) => {
                const zoneCap = Math.max(1, zone.rows || 1) * Math.max(1, zone.cols || 1);
                return (
                  <div
                    key={zone.id}
                    className="p-4 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-3 hover:border-amber-300 transition"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-3 h-3 rounded-full ${ZONE_COLORS[zone.color]?.bg || 'bg-amber-500'}`}
                        />
                        <span className="font-extrabold text-slate-900 text-xs sm:text-sm">
                          โซนที่ {zIdx + 1}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono text-[10.5px] font-bold">
                          {zone.rows} × {zone.cols} = {zoneCap} ที่นั่ง
                        </span>
                      </div>
                      {config.zones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onRemoveZone(zone.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 hover:text-rose-700 font-semibold transition cursor-pointer"
                          title="ลบโซนนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>ลบโซน</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-6 space-y-1">
                        <label className="text-[11px] text-slate-600 font-bold block">ชื่อโซน:</label>
                        <input
                          type="text"
                          value={zone.name}
                          onChange={(e) => onUpdateZone(zone.id, { name: e.target.value })}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] text-slate-600 font-bold block">แถว (Rows):</label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={zone.rows}
                          onChange={(e) => onUpdateZone(zone.id, { rows: parseInt(e.target.value, 10) || 1 })}
                          className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-xs text-slate-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] text-slate-600 font-bold block">คอลัมน์ (Cols):</label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={zone.cols}
                          onChange={(e) => onUpdateZone(zone.id, { cols: parseInt(e.target.value, 10) || 1 })}
                          className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-xs text-slate-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                        />
                      </div>

                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] text-slate-600 font-bold block">รหัสนำ (Prefix):</label>
                        <input
                          type="text"
                          maxLength={5}
                          placeholder="เว้นว่างได้"
                          value={zone.prefix || ''}
                          onChange={(e) => onUpdateZone(zone.id, { prefix: e.target.value.toUpperCase() })}
                          className="w-full px-2.5 py-2 border border-slate-300 rounded-lg bg-white text-xs text-slate-900 font-mono uppercase placeholder:text-slate-400 placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                          title="สามารถเว้นว่างได้เพื่อให้แสดงเป็น A-01, B-01 หรือใส่ B- เพื่อให้เป็น B-A-01"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-[11px] font-semibold text-slate-600">สีโซน:</span>
                      <div className="flex items-center gap-2">
                        {Object.keys(ZONE_COLORS).map((cKey) => (
                          <button
                            key={cKey}
                            type="button"
                            onClick={() => onUpdateZone(zone.id, { color: cKey })}
                            className={`w-6 h-6 rounded-full cursor-pointer transition ${ZONE_COLORS[cKey].bg} ${
                              zone.color === cKey ? 'ring-2 ring-offset-2 ring-slate-800 scale-110' : 'opacity-70 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Save Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500 hidden sm:inline">
            บันทึกแล้วจะซิงก์โครงสร้างผังลงระบบและ Google Sheets ทันที
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition cursor-pointer"
            >
              ปิด
            </button>
            <button
              type="button"
              onClick={() => onSave(config)}
              disabled={isSaving}
              className="px-5 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่าผัง'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
