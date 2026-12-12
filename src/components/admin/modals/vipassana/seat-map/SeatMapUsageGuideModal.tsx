import React from 'react';
import {
  X,
  HelpCircle,
  Calendar,
  Camera,
  Smartphone,
  CheckCheck,
  AlertOctagon,
  LayoutGrid,
  Sparkles,
  ArrowRight,
} from 'lucide-react';

export interface SeatMapUsageGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  inspectionDay: number | 'ALL' | string;
  totalDays: number;
  onJumpToDailyInspection?: (day: number) => void;
}

export const SeatMapUsageGuideModal: React.FC<SeatMapUsageGuideModalProps> = ({
  isOpen,
  onClose,
  inspectionDay,
  totalDays,
  onJumpToDailyInspection,
}) => {
  if (!isOpen) return null;

  const isDailyMode = inspectionDay !== 'ALL';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-indigo-900 via-slate-900 to-amber-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-xl border border-white/15">
              <HelpCircle className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base leading-tight">
                คู่มือการใช้งานระบบแผนผังที่นั่ง & ตรวจเช็คผู้เข้าที่นั่ง
              </h3>
              <p className="text-[11px] text-amber-200/90">
                วิธีเดินตรวจว่านิสิตนั่งประจำที่หรือไม่ • การสแกนเข้าที่นั่ง • และการจัดผังห้อง
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
            title="ปิดคู่มือ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4 text-xs text-slate-700">
          {/* Section 1: Daily Seat Inspection (Primary highlighted workflow) */}
          <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-white to-purple-50/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-200/70 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-indigo-600 text-white">
                  <Calendar className="w-4 h-4" />
                </span>
                <div>
                  <h4 className="font-black text-sm text-indigo-950">
                    1. วิธีตรวจเช็คว่านิสิตนั่งอยู่ที่นั่งของตนเองหรือไม่ (ตรวจรายวัน/รายรอบ)
                  </h4>
                  <p className="text-[11px] text-indigo-700">
                    ใช้สำหรับอาจารย์/เจ้าหน้าที่เดินตรวจในห้อง เพื่อจับเคส &quot;สแกนเข้าแล้วแต่ไม่อยู่ที่นั่ง&quot;
                  </p>
                </div>
              </div>

              {onJumpToDailyInspection && !isDailyMode && totalDays > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onJumpToDailyInspection(1);
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-[11px] flex items-center gap-1.5 shadow-xs transition cursor-pointer shrink-0"
                >
                  <span>เปิดโหมดตรวจวันที่ 1 ทันที</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {isDailyMode && (
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px] shrink-0">
                  ✓ กำลังอยู่ในโหมดตรวจวันที่ {inspectionDay}
                </span>
              )}
            </div>

            <ol className="space-y-2 leading-relaxed">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <div>
                  <strong className="text-slate-900">สลับจาก &quot;ผังรวม&quot; เป็นรายวัน:</strong> ที่แถบสีน้ำเงินเข้มด้านบนคำว่า{' '}
                  <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 font-bold text-[11px]">
                    ตรวจรายวัน:
                  </span>{' '}
                  ให้กดเลือก{' '}
                  <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white font-bold text-[11px]">
                    วัน 1
                  </span>{' '}
                  ถึง <span className="font-bold">วัน {totalDays}</span> (ค่าเริ่มต้นตอนเปิดเข้ามาจะเป็น &quot;ผังรวม&quot; ซึ่งยังไม่แสดงปุ่มตรวจที่นั่ง)
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <div>
                  <strong className="text-slate-900">เลือกรอบปฏิบัติธรรม:</strong> กดเลือก 1 ใน 4 รอบที่แถบ{' '}
                  <span className="font-bold text-indigo-900">รอบ:</span> (ภาคเช้ามืด / ภาคเช้า / ภาคบ่าย / ภาคค่ำ) สีของผังจะเปลี่ยนเป็นสถานะการสแกนและการเข้านั่งทันที
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <div>
                  <strong className="text-slate-900">วิธีเดินตรวจให้เร็วที่สุด (แนะนำ):</strong> กดปุ่ม{' '}
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold text-[11px]">
                    <CheckCheck className="w-3 h-3" />
                    ถือว่าสแกนแล้วอยู่ครบ
                  </span>{' '}
                  ก่อน เพื่อให้คนที่สแกนทุกคนเป็นสีเขียว จากนั้นเดินดูตามแถวแล้ว{' '}
                  <strong className="text-rose-700">คลิก/แตะเฉพาะเก้าอี้ที่ว่าง (ไม่มีคนนั่ง)</strong>
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  4
                </span>
                <div>
                  <strong className="text-slate-900">บันทึกผลที่นั่ง:</strong> ในหน้าต่างรายละเอียดที่เด้งขึ้นมา กดปุ่ม{' '}
                  <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 font-bold text-[11px]">
                    🪑 ที่นั่งว่าง (ไม่อยู่)
                  </span>{' '}
                  หรือ{' '}
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px]">
                    ✅ นั่งอยู่ปกติ
                  </span>{' '}
                  ระบบจะบันทึกลงฐานข้อมูลของรอบนั้นทันที
                </div>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                  5
                </span>
                <div>
                  <strong className="text-slate-900">ดูสรุปรายชื่อคนสแกนแต่ไม่นั่ง:</strong> กดปุ่มสีแดง{' '}
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600 text-white font-bold text-[11px]">
                    <AlertOctagon className="w-3 h-3" />
                    🚨 สแกนแต่ไม่อยู่ X คน
                  </span>{' '}
                  เพื่อดูตารางรายชื่อ รหัส กลุ่ม และเวลาสแกน (สามารถกดเปลี่ยนสถานะกลับเป็นอยู่ได้จากในตาราง)
                </div>
              </li>
            </ol>

            {/* Color meaning summary in Daily mode */}
            <div className="bg-white rounded-xl p-2.5 border border-indigo-100 space-y-1.5">
              <div className="text-[11px] font-bold text-slate-700">ความหมายของสีที่นั่งในโหมดตรวจรายวัน:</div>
              <div className="flex flex-wrap gap-1.5 text-[10.5px]">
                <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-bold">
                  🔵 สแกนแล้วรอตรวจ
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-bold">
                  🟢 นั่งอยู่ปกติ
                </span>
                <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white font-black">
                  🚨 สแกนแต่ที่นั่งว่าง (ไม่อยู่)
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 font-semibold">
                  ⚪ ยังไม่สแกน (ขาด)
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 font-bold">
                  ⚠️ นั่งอยู่แต่ไม่สแกน
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Comparison of the 3 check-in/seating tools */}
          <div className="space-y-2">
            <h4 className="font-black text-sm text-slate-900 flex items-center gap-1.5">
              <span>2. ความแตกต่างของเครื่องมือตรวจเช็คทั้ง 3 ส่วน</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-3 space-y-1">
                <div className="flex items-center gap-1.5 font-extrabold text-indigo-900">
                  <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>แถบ &quot;ตรวจรายวัน&quot;</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  <strong>เดินตรวจในห้องปฏิบัติธรรม</strong> เพื่อตรวจว่านิสิตนั่งตรงที่นั่งตนเองจริงหรือไม่ และรายงานผู้ที่สแกนเข้าแล้วแต่ไม่อยู่ที่นั่ง
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 space-y-1">
                <div className="flex items-center gap-1.5 font-extrabold text-emerald-900">
                  <Camera className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>ปุ่ม &quot;เปิดจุดสแกนที่นั่ง&quot;</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  <strong>จุดสแกนหน้าประตูห้อง</strong> ใช้กล้องหรือปืนสแกนส่องป้ายคล้องคอนิสิต เพื่อเช็คอินเข้าที่นั่งและแจ้งเลขที่นั่งทันที
                </p>
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-3 space-y-1">
                <div className="flex items-center gap-1.5 font-extrabold text-blue-900">
                  <Smartphone className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>ปุ่ม &quot;QR มือถือ&quot;</span>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  แชร์ QR 2 แบบ: ฝั่งซ้ายสำหรับเจ้าหน้าที่เปิดสแกนบนมือถือ / ฝั่งขวาพิมพ์ติดหน้าห้องให้ <strong>นิสิตสแกนหาที่นั่งตนเอง</strong> (ไม่ต้องล็อกอิน)
                </p>
              </div>
            </div>
          </div>

          {/* Section 3: Layout & Management Tools */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
            <h4 className="font-black text-sm text-slate-900 flex items-center gap-1.5">
              <LayoutGrid className="w-4 h-4 text-amber-600" />
              <span>3. เครื่องมือจัดผังที่นั่ง (ใช้งานในโหมด &quot;ผังรวม&quot;)</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600">
              <div className="flex items-start gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800">จัดที่นั่งอัตโนมัติ / นำเข้า Excel:</strong> กดคลี่แถบ <em>🛠️ เครื่องมือจัดที่นั่ง &amp; คำสั่ง</em> เพื่อจัดเรียงตามพรรษา/สถานภาพ/กลุ่ม หรือนำเข้าจากไฟล์ Excel
                </span>
              </div>
              <div className="flex items-start gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-slate-800">เว้นทางเดิน/เสา &amp; พิมพ์ A4:</strong> ใช้ <em>เลือกหลายที่นั่ง</em> หรือ <em>เลือกเป็นช่วง</em> เพื่อเว้นช่องทางเดิน และกด <em>พิมพ์ตารางที่นั่ง A4</em> เพื่อออกผังติดหน้าห้อง
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500">
            สามารถเปิดดูคู่มือนี้ได้ตลอดเวลาจากปุ่ม <strong>คู่มือ</strong> ที่แถบด้านบน
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs transition cursor-pointer"
          >
            เข้าใจแล้ว / ปิด
          </button>
        </div>
      </div>
    </div>
  );
};
