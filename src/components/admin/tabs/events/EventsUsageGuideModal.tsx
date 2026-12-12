'use client';

import React, { useState } from 'react';
import {
  X,
  HelpCircle,
  Camera,
  MapPin,
  Award,
  Smartphone,
  Sparkles,
  FileText,
  Edit3,
  CheckCircle2,
  Users,
  Calendar,
  BookOpen,
} from 'lucide-react';

export interface EventsUsageGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = 'MENUS' | 'WORKFLOW' | 'ROLES';

export const EventsUsageGuideModal: React.FC<EventsUsageGuideModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<GuideTab>('MENUS');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in duration-150 print:hidden"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-indigo-900 via-purple-900 to-amber-900 text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-white/10 rounded-xl border border-white/15 shrink-0">
              <HelpCircle className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-sm sm:text-base leading-tight truncate">
                คู่มือการใช้งานระบบโครงการ/กิจกรรม & วิปัสสนากัมมัฏฐาน
              </h3>
              <p className="text-[11px] text-amber-200/90 truncate">
                สรุปหน้าที่ของแต่ละเมนู • ลำดับการทำงานตั้งแต่ก่อนงานจนจบโครงการ • และสิทธิ์แต่ละบทบาท
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer shrink-0"
            title="ปิดคู่มือ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-Tabs Navigation */}
        <div className="px-3 sm:px-5 py-2 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('MENUS')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'MENUS'
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>1. หน้าที่ของแต่ละปุ่ม (8 เมนู)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('WORKFLOW')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'WORKFLOW'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>2. ลำดับการทำงานจริง (4 ระยะ)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('ROLES')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'ROLES'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-white text-slate-700 hover:bg-slate-200 border border-slate-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>3. แยกหน้าที่ตามบทบาท</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4 text-xs text-slate-700">
          {activeTab === 'MENUS' && (
            <div className="space-y-4">
              {/* Zone 1: Live Operations */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 font-black text-slate-900 text-xs sm:text-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                  <span>โซนที่ 1: จุดปฏิบัติงานสด (หน้างาน & สแกนเนอร์)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border-2 border-emerald-200 bg-emerald-50/40 p-3 space-y-1">
                    <div className="flex items-center gap-2 font-extrabold text-emerald-950">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[11px] inline-flex items-center gap-1">
                        <Camera className="w-3 h-3" />
                        จุดสแกนสด
                      </span>
                      <span className="text-[10.5px] text-emerald-700 font-bold">เช็คชื่อ 4 รอบ + พิธีเปิด/บรรยาย</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      เปิดกล้องมือถือหรือใช้ปืนสแกน USB ส่อง <strong>QR บนป้ายคล้องคอนิสิต</strong> เพื่อบันทึกเวลาเข้าปฏิบัติ 4 รอบ (เช้ามืด/เช้า/บ่าย/ค่ำ) และกดปุ่มด้านบนสลับเป็นโหมด{' '}
                      <strong>🙏 พิธีเปิด/บรรยายพิเศษ</strong> เพื่อสแกนรับบัตรวันแรกหรือบรรยายพิเศษผู้บริหารได้ทันที (รองรับออฟไลน์)
                    </p>
                  </div>

                  <div className="rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-3 space-y-1">
                    <div className="flex items-center gap-2 font-extrabold text-indigo-950">
                      <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[11px] inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-amber-300" />
                        ผังที่นั่ง & เช็คอิน
                      </span>
                      <span className="text-[10.5px] text-indigo-700 font-bold">จัดผัง + ตรวจที่นั่งรายวัน</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      ใช้จัดการผังที่นั่ง 2D (จัดอัตโนมัติ/นำเข้า Excel/เว้นทางเดิน/พิมพ์ A4) และใช้แถบสีน้ำเงินเข้ม{' '}
                      <strong>ตรวจรายวัน (วัน 1–10) + รอบ</strong> สำหรับเดินตรวจในห้องว่านิสิตนั่งประจำที่หรือไม่ พร้อมรายงาน{' '}
                      <strong className="text-rose-700">🚨 สแกนแต่ไม่อยู่</strong>
                    </p>
                  </div>

                  <div className="rounded-xl border-2 border-amber-200 bg-amber-50/40 p-3 space-y-1">
                    <div className="flex items-center gap-2 font-extrabold text-amber-950">
                      <span className="px-2 py-0.5 rounded-md bg-amber-600 text-white text-[11px] inline-flex items-center gap-1">
                        <Award className="w-3 h-3 text-amber-200" />
                        สอบอารมณ์ 4
                      </span>
                      <span className="text-[10.5px] text-amber-700 font-bold">สำหรับพระวิปัสสนาจารย์</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      บันทึกผลการสอบอารมณ์สติปัฏฐาน 4 (กาย เวทนา จิต ธรรม) แยกตามครั้งที่สอบ (ครั้งที่ 1–3) รองรับการสแกนป้ายชื่อนิสิตด่วนเพื่อเปิดหน้านิสิตคนนั้นทันที พร้อมพิมพ์ใบสอบอารมณ์ A4
                    </p>
                  </div>

                  <div className="rounded-xl border-2 border-purple-200 bg-purple-50/40 p-3 space-y-1">
                    <div className="flex items-center gap-2 font-extrabold text-purple-950">
                      <span className="px-2 py-0.5 rounded-md bg-purple-600 text-white text-[11px] inline-flex items-center gap-1">
                        <Smartphone className="w-3 h-3 text-purple-200" />
                        QR มือถือ
                      </span>
                      <span className="text-[10.5px] text-purple-700 font-bold">ศูนย์รวม QR ครบ 7 ใบ + LINE</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      สร้าง QR และลิงก์ส่ง LINE ครบ 7 ใบ: (1) อัตโนมัติตามสิทธิ์, (2) สแกน 4 รอบ, (3) <strong>พิธีเปิด/บรรยายพิเศษ</strong>, (4) สอบอารมณ์ 4, (5) <strong>ตรวจที่นั่งรายวัน</strong>, (6) สแกนเข้าที่นั่ง, (7) นิสิตค้นหาที่นั่งตนเอง พร้อมสั่งพิมพ์ A4 แบบ 1:1 แยกแผ่นได้
                    </p>
                  </div>
                </div>
              </div>

              {/* Zone 2: Documents, Evaluation & Admin */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 font-black text-slate-900 text-xs sm:text-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-600 inline-block" />
                  <span>โซนที่ 2: เอกสาร ประมวลผล & การจัดการโครงการ</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-purple-200 bg-white p-3 space-y-1 shadow-2xs">
                    <div className="flex items-center gap-2 font-extrabold text-purple-900">
                      <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-200 text-[11px] inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        พิมพ์ป้าย
                      </span>
                      <span className="text-[10.5px] text-slate-500 font-semibold">ป้ายคล้องคอ QR Code</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      ออกแบบและพิมพ์ป้ายชื่อคล้องคอนิสิต (แนวตั้ง/แนวนอน) พร้อม QR Code สำหรับสแกนเข้าปฏิบัติทุกกิจกรรม รองรับการพิมพ์ 2 หน้า (Duplex), เลือกพิมพ์เฉพาะกลุ่ม, หรือเลือกพิมพ์ซ่อมหลายกลุ่มลงแผ่น A4 เดียวกัน
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-300 bg-white p-3 space-y-1 shadow-2xs">
                    <div className="flex items-center gap-2 font-extrabold text-slate-900">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-300 text-[11px] inline-flex items-center gap-1">
                        <FileText className="w-3 h-3" />
                        เช็คชื่อ 4 รอบ
                      </span>
                      <span className="text-[10.5px] text-slate-500 font-semibold">ศูนย์กลางบันทึก & เอกสาร A4</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      ตารางเช็คชื่อรายวัน 4 รอบ, <strong>แท็บ &quot;พิธีเปิด/บรรยาย&quot;</strong> (เช็ครับบัตรวันแรก + เพิ่มหัวข้อบรรยายพิเศษแก้ชื่อ/วันที่/สถานที่ได้), <strong>แบบฟอร์ม A4</strong> สำหรับพิมพ์ใบเซ็นชื่อทางการ, และเมนู <strong>เครื่องมือ → มอบหมายอาจารย์และพระวิปัสสนาจารย์ประจำกลุ่ม</strong>
                    </p>
                  </div>

                  <div className="rounded-xl border border-teal-200 bg-white p-3 space-y-1 shadow-2xs">
                    <div className="flex items-center gap-2 font-extrabold text-teal-900">
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] inline-flex items-center gap-1">
                        <Award className="w-3 h-3" />
                        วุฒิบัตร
                      </span>
                      <span className="text-[10.5px] text-slate-500 font-semibold">ประเมินผล 2 มิติ & ออกวุฒิบัตร</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      สรุปผลการปฏิบัติครบ 2 มิติ (เวลาปฏิบัติ 4 รอบ + ผลสอบอารมณ์สติปัฏฐาน 4), ปรับดุลยพินิจผ่าน/ไม่ผ่าน, ออกเลขที่วุฒิบัตรดิจิทัลพร้อม QR ตรวจสอบความถูกต้อง และส่งออกรายงานผู้บริหาร
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1 shadow-2xs">
                    <div className="flex items-center gap-2 font-extrabold text-slate-900">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-300 text-[11px] inline-flex items-center gap-1">
                        <Edit3 className="w-3 h-3" />
                        แก้ไข / ตารางรายชื่อด้านล่าง
                      </span>
                      <span className="text-[10.5px] text-slate-500 font-semibold">ตั้งค่า & นำเข้าข้อมูล</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      ปุ่ม <strong>แก้ไข</strong> ใช้ปรับชื่อโครงการ วันที่ เวลา 4 รอบ จำนวนชั่วโมงกิจกรรม และสถานที่ ส่วนตารางผู้เข้าร่วมด้านล่างใช้ <strong>นำเข้ารายชื่อแบบกลุ่ม (Excel/CSV)</strong>, ค้นหากรองตามสาขา/ชั้นปี และส่งออก Excel
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'WORKFLOW' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11.5px]">
                💡 <strong>แนะนำลำดับการใช้งานจริงทั้งโครงการ</strong> เพื่อให้ข้อมูลทุกส่วนเชื่อมโยงกันอย่างสมบูรณ์ตั้งแต่ต้นจนจบ:
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    step: 'ระยะที่ 1',
                    title: 'เตรียมการก่อนวันเปิดโครงการ (Admin / เจ้าหน้าที่)',
                    color: 'border-indigo-200 bg-indigo-50/50',
                    badge: 'bg-indigo-600 text-white',
                    items: [
                      'กด "แก้ไข" เพื่อตรวจสอบชื่อโครงการ วันที่เริ่ม-สิ้นสุด เวลา 4 รอบ สถานที่ และชั่วโมงกิจกรรม',
                      'นำเข้ารายชื่อนิสิตแยกกลุ่ม (ที่ตารางด้านล่าง → นำเข้ากลุ่ม/Excel)',
                      'เข้า "เช็คชื่อ 4 รอบ" → ปุ่ม "เครื่องมือ" → มอบหมายอาจารย์ผู้ดูแลและพระวิปัสสนาจารย์ประจำกลุ่ม',
                      'เข้า "ผังที่นั่ง & เช็คอิน" เพื่อจัดที่นั่งอัตโนมัติ/นำเข้า Excel และพิมพ์ผังติดหน้าห้อง',
                      'เข้า "พิมพ์ป้าย" เพื่อพิมพ์ป้ายคล้องคอ QR Code และเข้า "QR มือถือ" เพื่อพิมพ์ป้าย QR 7 ใบ (หรือคัดลอกส่ง LINE)',
                    ],
                  },
                  {
                    step: 'ระยะที่ 2',
                    title: 'วันแรกของโครงการ — รายงานตัว รับบัตรคล้องคอ & พิธีเปิด',
                    color: 'border-orange-200 bg-orange-50/50',
                    badge: 'bg-orange-600 text-white',
                    items: [
                      'โต๊ะลงทะเบียนเปิด "เช็คชื่อ 4 รอบ" → แท็บ "พิธีเปิด/บรรยาย" เพื่อเช็ครับบัตรคล้องคอและเช็คเข้าพิธีเปิด (กดปุ่ม "ทั้งคู่" ได้ใน 1 คลิก)',
                      'หรือสแกน QR ใบที่ 3 ("สแกนพิธีเปิด รับบัตร & บรรยายพิเศษ") เพื่อเปิดกล้องมือถือสแกนป้ายชื่อนิสิตเข้าพิธีเปิดทันที',
                      'นิสิตที่ยังไม่รู้ที่นั่ง ให้สแกน QR ใบที่ 7 ("จุดค้นหาผังที่นั่งตนเอง") หน้าหอประชุมได้ทันทีโดยไม่ต้องล็อกอิน',
                    ],
                  },
                  {
                    step: 'ระยะที่ 3',
                    title: 'ระหว่างปฏิบัติธรรม (วันที่ 1 – 10)',
                    color: 'border-emerald-200 bg-emerald-50/50',
                    badge: 'bg-emerald-600 text-white',
                    items: [
                      'เช็คชื่อ 4 รอบ: เจ้าหน้าที่/อาจารย์สแกน QR ใบที่ 2 ("จุดสแกนสด") เลือกรอบเวลาและส่องป้ายคล้องคอนิสิต',
                      'เดินตรวจที่นั่งในห้อง: อาจารย์สแกน QR ใบที่ 5 ("ตรวจที่นั่งรายวัน") → กด "อยู่ครบ" → แตะเฉพาะที่นั่งว่าง เพื่อจับเคสสแกนแล้วไม่อยู่',
                      'วันที่มีผู้บริหารบรรยายพิเศษ: เข้าแท็บ "พิธีเปิด/บรรยาย" → กด "+ เพิ่มบรรยายพิเศษ" กำหนดหัวข้อ/วิทยากร/วันที่/สถานที่ แล้วสแกนด้วย QR ใบที่ 3 หรือพิมพ์ใบเซ็นชื่อ A4',
                      'สอบอารมณ์สติปัฏฐาน 4: พระวิปัสสนาจารย์สแกน QR ใบที่ 4 ("สอบอารมณ์ 4") เพื่อบันทึกผลสอบรายกลุ่ม',
                    ],
                  },
                  {
                    step: 'ระยะที่ 4',
                    title: 'วันสุดท้าย & สรุปผลปิดโครงการ',
                    color: 'border-teal-200 bg-teal-50/50',
                    badge: 'bg-teal-700 text-white',
                    items: [
                      'เปิดปุ่ม "วุฒิบัตร" เพื่อตรวจสอบผลการประเมิน 2 มิติ (เวลาเข้าปฏิบัติ + ผลสอบอารมณ์)',
                      'พิจารณาปรับสถานะเฉพาะรายกรณี (ถ้ามี) แล้วกดอนุมัติและออกวุฒิบัตรดิจิทัลพร้อม QR Code',
                      'พิมพ์ใบลงชื่อทางการ A4 และรายงานสรุปผลโครงการสำหรับผู้บริหาร',
                    ],
                  },
                ].map((phase) => (
                  <div key={phase.step} className={`rounded-2xl border p-3.5 space-y-2 ${phase.color}`}>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${phase.badge}`}>
                        {phase.step}
                      </span>
                      <h4 className="font-extrabold text-slate-900 text-xs sm:text-sm">{phase.title}</h4>
                    </div>
                    <ul className="space-y-1 pl-1">
                      {phase.items.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 text-[11.5px] text-slate-700 leading-relaxed">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'ROLES' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-2xl border-2 border-purple-200 bg-purple-50/40 p-4 space-y-2">
                  <div className="font-black text-purple-950 text-sm">🛡️ ผู้ดูแลระบบ (Admin)</div>
                  <p className="text-[11px] text-slate-600">เข้าถึงและจัดการได้ทุกเมนูครบวงจร</p>
                  <ul className="space-y-1 text-[11px] text-slate-700 list-disc pl-4">
                    <li>สร้าง/แก้ไข/ลบโครงการและเวลา 4 รอบ</li>
                    <li>นำเข้ารายชื่อนิสิตและจัดการกลุ่ม</li>
                    <li>มอบหมายอาจารย์และพระวิปัสสนาจารย์</li>
                    <li>จัดผังที่นั่ง, พิมพ์ป้ายคล้องคอ, พิมพ์ QR 7 ใบ</li>
                    <li>ประเมินผล 2 มิติและอนุมัติออกวุฒิบัตร</li>
                  </ul>
                </div>

                <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4 space-y-2">
                  <div className="font-black text-emerald-950 text-sm">👨‍🏫 อาจารย์ / เจ้าหน้าที่ผู้ดูแล</div>
                  <p className="text-[11px] text-slate-600">ดูแลการเช็คชื่อและตรวจความเรียบร้อยในห้อง</p>
                  <ul className="space-y-1 text-[11px] text-slate-700 list-disc pl-4">
                    <li><strong>จุดสแกนสด:</strong> สแกนเช็คชื่อ 4 รอบ และโหมดพิธีเปิด/บรรยายพิเศษ</li>
                    <li><strong>เช็คชื่อ 4 รอบ:</strong> แก้ไขสถานะ มา/สาย/ป่วย/ขาด, เช็ครับบัตรวันแรก และพิมพ์ใบเซ็นชื่อ A4</li>
                    <li><strong>ผังที่นั่ง & เช็คอิน:</strong> ใช้แถบตรวจรายวัน (หรือ QR ใบที่ 5) เดินตรวจจับสแกนแล้วไม่อยู่</li>
                  </ul>
                </div>

                <div className="rounded-2xl border-2 border-amber-200 bg-amber-50/40 p-4 space-y-2">
                  <div className="font-black text-amber-950 text-sm">🧘 พระวิปัสสนาจารย์</div>
                  <p className="text-[11px] text-slate-600">ดูแลการสอบอารมณ์สติปัฏฐาน 4</p>
                  <ul className="space-y-1 text-[11px] text-slate-700 list-disc pl-4">
                    <li><strong>สอบอารมณ์ 4:</strong> บันทึกเช็กลิสต์ กาย-เวทนา-จิต-ธรรม, ให้คำแนะนำสภาวะธรรม และสรุปผลผ่าน/ไม่ผ่าน</li>
                    <li>ใช้ปุ่มสแกน QR ป้ายชื่อในหน้าสอบอารมณ์เพื่อเปิดประวัตินิสิตได้รวดเร็ว</li>
                    <li><strong>ผังที่นั่ง:</strong> ตรวจสอบตำแหน่งที่นั่งของนิสิตในกลุ่มที่ดูแล</li>
                  </ul>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                💡 <strong>เคล็ดลับสำหรับการใช้งานหน้างานบนมือถือ:</strong> ให้ส่งข้อความจากปุ่ม <strong>QR มือถือ → คัดลอกข้อความสรุปสำหรับ LINE</strong> ลงกลุ่มอาจารย์และเจ้าหน้าที่ แต่ละท่านสามารถกดลิงก์ตามหน้าที่ของตนเองเพื่อเข้าหน้าปฏิบัติงานได้ทันทีโดยไม่ต้องกดหาเมนูหลายชั้นครับ
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <span className="text-[11px] text-slate-500">
            เปิดดูคู่มือนี้ได้ทุกเมื่อจากปุ่ม <strong>คู่มือการใช้งาน</strong> ด้านบนหน้าโครงการ/กิจกรรม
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
