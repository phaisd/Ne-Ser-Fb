'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import {
  Grid,
  FileDown,
  Image as ImageIcon,
  Printer,
  Search,
  Key,
  Loader2,
  ShieldCheck,
  Phone,
  CheckSquare,
  Square,
  Users,
  IdCard,
} from 'lucide-react';
import type { SystemSettings, UserAccount } from '@/types';
import { exportMultiPagePdf } from '@/lib/utils/pdf-export';
import { captureElementToCanvas } from '@/lib/utils/dom-capture';
import { useWatermarkSettings } from '@/hooks/useWatermarkSettings';
import {
  INSTRUCTOR_ID_CARD_LAYOUTS,
  type InstructorCardRoleFilter,
  type InstructorIdCardLayout,
  buildUserLoginQrUrl,
  chunkUsersIntoIdCardPages,
  filterUsersForIdCards,
  formatUserIdCardCode,
  getUserIdCardTheme,
  resolveUserDisplayPassword,
} from './instructorCardUtils';

interface InstructorIdCardViewProps {
  users: UserAccount[];
  settings?: Partial<SystemSettings>;
}

export function InstructorIdCardView({ users, settings }: InstructorIdCardViewProps) {
  const { activeWatermark } = useWatermarkSettings({
    initialOpacity: 0.1,
    fallbackLogoUrl: settings?.logoUrl || '/uploads/logo-1793607763771.jpg',
  });

  const [cardLayout, setCardLayout] = useState<InstructorIdCardLayout>('SIX_PER_PAGE');
  const [roleFilter, setRoleFilter] = useState<InstructorCardRoleFilter>('INSTRUCTOR');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const qrMapRef = useRef<Record<string, string>>({});

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [exportProgress, setExportProgress] = useState<string | null>(null);

  // Deduplicated department list
  const departments = useMemo(() => {
    return Array.from(
      new Set(users.map((u) => (u.department || '').trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'th'));
  }, [users]);

  const filteredUsers = useMemo(
    () => filterUsersForIdCards(users, roleFilter, deptFilter, search),
    [users, roleFilter, deptFilter, search]
  );

  const selectedUsers = useMemo(() => {
    if (excludedIds.size === 0) return filteredUsers;
    return filteredUsers.filter((u) => !excludedIds.has(u.id || u.email));
  }, [filteredUsers, excludedIds]);

  const layoutConfig = INSTRUCTOR_ID_CARD_LAYOUTS[cardLayout];

  const cardPages = useMemo(
    () => chunkUsersIntoIdCardPages(selectedUsers, cardLayout),
    [selectedUsers, cardLayout]
  );

  // Generate individual login QR codes for selected users (cached across filter switches)
  useEffect(() => {
    let cancelled = false;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://ne-ser-fb.vercel.app';

    const missingUsers = selectedUsers.filter((u) => {
      const key = u.id || u.email;
      return Boolean(key) && !qrMapRef.current[key];
    });

    if (missingUsers.length === 0) return;

    const generateBatch = async () => {
      const nextEntries: Record<string, string> = {};
      for (const u of missingUsers) {
        if (cancelled) return;
        const key = u.id || u.email;
        if (!key) continue;
        const theme = getUserIdCardTheme(u);
        const loginUrl = buildUserLoginQrUrl(origin, u);
        try {
          const dataUrl = await QRCode.toDataURL(loginUrl, {
            errorCorrectionLevel: 'M',
            margin: 1,
            width: 240,
            color: {
              dark: theme.qrDarkColor,
              light: '#ffffff',
            },
          });
          nextEntries[key] = dataUrl;
        } catch (err) {
          console.error('Failed to generate user login QR:', err);
        }
      }

      if (!cancelled && Object.keys(nextEntries).length > 0) {
        qrMapRef.current = { ...qrMapRef.current, ...nextEntries };
        setQrMap(qrMapRef.current);
      }
    };

    generateBatch();
    return () => {
      cancelled = true;
    };
  }, [selectedUsers]);

  const toggleSelectUser = (key: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      filteredUsers.forEach((u) => next.delete(u.id || u.email));
      return next;
    });
  };

  const handleClearAllFiltered = () => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      filteredUsers.forEach((u) => next.add(u.id || u.email));
      return next;
    });
  };

  const handlePrintCards = () => {
    if (cardPages.length === 0) return;
    try {
      window.print();
    } catch (err) {
      console.error('Print failed:', err);
      alert('ไม่สามารถเปิดหน้าต่างสั่งพิมพ์ได้ กรุณาใช้ปุ่ม "บันทึก PDF" หรือ "บันทึก PNG" แทน');
    }
  };

  const handleExportPdf = async () => {
    if (cardPages.length === 0) return;
    setIsExportingPdf(true);
    setExportProgress('กำลังเตรียมข้อมูลเอกสาร PDF...');

    try {
      const pageElements = cardPages
        .map((_, i) => document.getElementById(`instructor-id-card-page-${i}`))
        .filter(Boolean) as HTMLElement[];

      await exportMultiPagePdf({
        pageElements,
        filename: `บัตรประจำตัวอาจารย์และบุคลากร_${layoutConfig.ratioLabel.replace(':', 'ต่อ')}_คณะพุทธศาสตร์_มจร.pdf`,
        orientation: 'portrait',
        format: 'a4',
        scale: 2,
        onProgress: (msg) => setExportProgress(msg),
      });
    } catch (err) {
      console.error('Failed to export instructor ID cards PDF:', err);
      alert('เกิดข้อผิดพลาดในการสร้างไฟล์ PDF กรุณาลองใหม่อีกครั้ง');
    } finally {
      setIsExportingPdf(false);
      setExportProgress(null);
    }
  };

  const handleExportPng = async () => {
    if (cardPages.length === 0) return;
    setIsExportingPng(true);
    setExportProgress('กำลังเตรียมรูปภาพ PNG...');

    try {
      for (let i = 0; i < cardPages.length; i++) {
        setExportProgress(
          `กำลังบันทึกรูปภาพ PNG หน้าที่ ${i + 1} จากทั้งหมด ${cardPages.length} หน้า...`
        );
        const pageEl = document.getElementById(`instructor-id-card-page-${i}`);
        if (!pageEl) continue;

        const screenHeaders = pageEl.querySelectorAll('.screen-only-header, .no-print');
        screenHeaders.forEach((h) => ((h as HTMLElement).style.display = 'none'));

        const origBorder = pageEl.style.border;
        const origShadow = pageEl.style.boxShadow;
        const origRadius = pageEl.style.borderRadius;
        pageEl.style.border = 'none';
        pageEl.style.boxShadow = 'none';
        pageEl.style.borderRadius = '0';

        let canvas: HTMLCanvasElement;
        try {
          canvas = await captureElementToCanvas(pageEl, {
            scale: 2,
            backgroundColor: '#ffffff',
          });
        } finally {
          pageEl.style.border = origBorder;
          pageEl.style.boxShadow = origShadow;
          pageEl.style.borderRadius = origRadius;
          screenHeaders.forEach((h) => ((h as HTMLElement).style.display = ''));
        }

        const imgData = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = imgData;
        const ratioTag = layoutConfig.ratioLabel.replace(':', 'ต่อ');
        link.download =
          cardPages.length === 1
            ? `บัตรประจำตัวอาจารย์และบุคลากร_${ratioTag}.png`
            : `บัตรประจำตัวอาจารย์และบุคลากร_${ratioTag}_หน้า_${i + 1}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err) {
      console.error('Failed to export instructor ID cards PNG:', err);
      alert('เกิดข้อผิดพลาดในการบันทึกภาพ PNG');
    } finally {
      setIsExportingPng(false);
      setExportProgress(null);
    }
  };

  const isCompact = cardLayout === 'SIX_PER_PAGE';
  const facultyTitle =
    settings?.facultyNameTh && settings?.universityNameTh
      ? `${settings.facultyNameTh} ${settings.universityNameTh}`
      : 'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย';

  return (
    <div className="space-y-4 print:space-y-0">
      {/* Progress Banner */}
      {exportProgress && (
        <div className="bg-gradient-to-r from-indigo-700 via-purple-700 to-indigo-800 text-white px-4 py-2.5 rounded-2xl text-xs flex items-center justify-between shadow-md animate-in fade-in no-print">
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
            <span className="font-bold">{exportProgress}</span>
          </div>
          <span className="text-[11px] text-indigo-100 hidden sm:inline">
            กำลังสร้างไฟล์ความละเอียดสูง (2x Retina) กรุณารอสักครู่...
          </span>
        </div>
      )}

      {/* Control Toolbar (Hidden on Print) */}
      <div className="bg-slate-50/90 p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 space-y-3 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Left: Ratio Selector (6:1 & 4:1) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Grid className="w-4 h-4 text-indigo-600" />
              อัตราส่วนจัดพิมพ์:
            </span>
            {(['SIX_PER_PAGE', 'FOUR_PER_PAGE'] as InstructorIdCardLayout[]).map((layoutId) => {
              const cfg = INSTRUCTOR_ID_CARD_LAYOUTS[layoutId];
              const isSelected = cardLayout === layoutId;
              return (
                <button
                  key={layoutId}
                  type="button"
                  onClick={() => setCardLayout(layoutId)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer border flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-indigo-700 text-white border-indigo-800 shadow-xs'
                      : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
                  }`}
                >
                  <span>{cfg.shortLabel}</span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                      isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {cfg.badgeText}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Export PDF / PNG / Print Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={selectedUsers.length === 0 || isExportingPdf || isExportingPng}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-xs cursor-pointer disabled:opacity-50"
              title="บันทึกบัตรประจำตัวทั้งหมดเป็นไฟล์ PDF A4"
            >
              {isExportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'บันทึก PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportPng}
              disabled={selectedUsers.length === 0 || isExportingPdf || isExportingPng}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-xs cursor-pointer disabled:opacity-50"
              title="บันทึกบัตรประจำตัวเป็นภาพ PNG ความคมชัดสูงทีละหน้า A4"
            >
              {isExportingPng ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5" />
              )}
              <span>{isExportingPng ? 'กำลังสร้างรูป...' : 'บันทึก PNG'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintCards}
              disabled={selectedUsers.length === 0 || isExportingPdf || isExportingPng}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold text-xs flex items-center gap-1.5 transition shadow-xs cursor-pointer disabled:opacity-50"
              title="สั่งพิมพ์บัตรประจำตัวออกกระดาษ A4"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>สั่งพิมพ์ A4 ({cardPages.length} หน้า)</span>
            </button>
          </div>
        </div>

        {/* Filters & Picker Row */}
        <div className="pt-2.5 border-t border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-600 shrink-0">บทบาท:</span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as InstructorCardRoleFilter)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-semibold text-slate-800 cursor-pointer"
              >
                <option value="INSTRUCTOR">👨‍🏫 อาจารย์ผู้สอน (INSTRUCTOR)</option>
                <option value="ALL">👥 ทุกบทบาททั้งหมด ({users.length} ท่าน)</option>
                <option value="ADMIN">🛡️ ผู้ดูแลระบบ (ADMIN / SUPER ADMIN)</option>
                <option value="OFFICER_STAFF">📋 เจ้าหน้าที่ &amp; ผู้ช่วยเจ้าหน้าที่</option>
                <option value="VIPASSANA_MASTER">🧘 พระวิปัสสนาจารย์</option>
              </select>
            </div>

            {departments.length > 0 && (
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-600 shrink-0">ภาควิชา:</span>
                <select
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-medium text-slate-800 cursor-pointer max-w-[180px]"
                >
                  <option value="ALL">ทุกภาควิชา/หน่วยงาน</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="relative sm:w-52">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อ, อีเมล, สังกัด..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowPicker((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                showPicker || excludedIds.size > 0
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                เลือกเฉพาะรายบุคคล ({selectedUsers.length}/{filteredUsers.length})
              </span>
            </button>
          </div>

          <span className="text-[11px] text-slate-500 font-medium">
            พร้อมออกบัตร <strong>{selectedUsers.length}</strong> ท่าน • อัตราส่วน{' '}
            <strong className="text-indigo-700">{layoutConfig.ratioLabel}</strong> (
            {cardPages.length} หน้า A4)
          </span>
        </div>

        {/* Collapsible Individual Multi-Select */}
        {showPicker && (
          <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-600">
                ติ๊กเลือกรายชื่อที่ต้องการออกบัตรประจำตัว:
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  className="text-indigo-700 hover:underline font-bold cursor-pointer"
                >
                  เลือกทั้งหมด
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={handleClearAllFiltered}
                  className="text-rose-600 hover:underline font-bold cursor-pointer"
                >
                  ล้างการเลือก
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto p-2 bg-white rounded-xl border border-slate-200">
              {filteredUsers.map((u) => {
                const key = u.id || u.email;
                const isChecked = !excludedIds.has(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleSelectUser(key)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-[11px] transition cursor-pointer border ${
                      isChecked
                        ? 'bg-indigo-50/70 border-indigo-300 text-slate-800 font-bold'
                        : 'bg-slate-50 border-transparent text-slate-400'
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className="truncate flex-1">{u.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Printable A4 Sheets Area */}
      <div className="space-y-6 print:space-y-0">
        {cardPages.length === 0 ? (
          <div className="py-14 rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center text-slate-400 text-xs space-y-2 no-print">
            <IdCard className="w-10 h-10 mx-auto text-slate-300" />
            <div className="font-bold text-slate-600">
              ไม่พบรายชื่อผู้ใช้งานตามเงื่อนไขที่เลือก
            </div>
            <div>ลองเปลี่ยนตัวกรองบทบาท ภาควิชา หรือติ๊กเลือกรายชื่อด้านบน</div>
          </div>
        ) : (
          cardPages.map((pageChunk, pageIndex) => (
            <div
              key={`instructor-card-page-${pageIndex}`}
              id={`instructor-id-card-page-${pageIndex}`}
              className="a4-print-sheet dark-custom-surface bg-white p-4 sm:p-6 rounded-2xl shadow-lg border border-slate-300 mx-auto max-w-[210mm] min-h-[297mm] flex flex-col justify-between print:border-none print:shadow-none print:rounded-none print:p-0"
              style={{
                boxSizing: 'border-box',
                backgroundColor: '#ffffff',
                color: '#0f172a',
              }}
            >
              {/* Screen-only page indicator */}
              <div className="screen-only-header no-print pb-3 mb-2 border-b border-slate-100 flex items-center justify-between text-[11px] font-bold text-slate-500">
                <span>
                  หน้า {pageIndex + 1} จากทั้งหมด {cardPages.length} หน้า (อัตราส่วน{' '}
                  {layoutConfig.ratioLabel})
                </span>
                <span className="text-indigo-700">
                  บัตรประจำตัวอาจารย์ &amp; บุคลากร • คณะพุทธศาสตร์ มจร
                </span>
              </div>

              {/* Cards Grid (6:1 = 2x3, 4:1 = 2x2) */}
              <div className={`grid gap-3 sm:gap-4 flex-1 ${layoutConfig.gridClassName}`}>
                {pageChunk.map((user, cardIdx) => {
                  const overallIndex = pageIndex * layoutConfig.cardsPerPage + cardIdx;
                  const idKey = user.id || user.email;
                  const qrData = qrMap[idKey];
                  const theme = getUserIdCardTheme(user);
                  const displayPassword = resolveUserDisplayPassword(user);
                  const cardCode = formatUserIdCardCode(user, overallIndex);

                  return (
                    <div
                      key={idKey || overallIndex}
                      className="dark-custom-surface rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between relative overflow-hidden"
                      style={{
                        minHeight: `${layoutConfig.cardMinHeightMm}mm`,
                        border: `2px solid ${theme.borderColor}`,
                        background: theme.cardGradient,
                        color: '#0f172a',
                      }}
                    >
                      {/* Watermark Emblem */}
                      {activeWatermark && (
                        <div
                          className="absolute inset-0 pointer-events-none select-none z-0"
                          style={{
                            opacity: 0.07,
                            backgroundImage: `url(${activeWatermark})`,
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'center',
                            backgroundSize: isCompact ? '44%' : '50%',
                          }}
                        />
                      )}

                      {/* Top Accent Stripe */}
                      <div
                        className="absolute top-0 inset-x-0 h-1.5 z-10"
                        style={{ background: theme.stripeGradient }}
                      />

                      {/* Card Header */}
                      <div
                        className="pt-1 pb-1.5 shrink-0 relative z-10"
                        style={{ borderBottom: `1px solid ${theme.headerBorderColor}` }}
                      >
                        <div className="flex items-center gap-2">
                          <img
                            src={activeWatermark || '/logo.png'}
                            alt="MCU Logo"
                            className={`${isCompact ? 'w-8 h-8' : 'w-10 h-10'} object-contain shrink-0`}
                            onError={(e) => {
                              (e.target as HTMLElement).style.display = 'none';
                            }}
                          />
                          <div className="flex-1 min-w-0">
                            <div
                              className={`${
                                isCompact ? 'text-[10px]' : 'text-[11.5px]'
                              } font-extrabold leading-tight`}
                              style={{ color: '#0f172a' }}
                            >
                              {facultyTitle}
                            </div>
                            <div
                              className={`${
                                isCompact ? 'text-[8.5px]' : 'text-[9.5px]'
                              } font-semibold leading-tight mt-0.5`}
                              style={{ color: theme.accentColor }}
                            >
                              {theme.subtitle}
                            </div>
                          </div>
                        </div>

                        {/* Role Badge + Card Serial */}
                        <div className="mt-1.5 flex items-center justify-between gap-1.5 flex-wrap">
                          <span
                            className={`${
                              isCompact ? 'text-[8.5px]' : 'text-[10px]'
                            } font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1`}
                            style={{
                              backgroundColor: theme.badgeBg,
                              color: theme.badgeText,
                              border: `1px solid ${theme.borderColor}`,
                            }}
                          >
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                            <span>{theme.roleLabel}</span>
                          </span>
                          <span
                            className="font-mono font-bold text-[8.5px] px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: '#fef3c7',
                              color: '#92400e',
                              border: '1px solid #fde68a',
                            }}
                          >
                            {cardCode}
                          </span>
                        </div>
                      </div>

                      {/* Identity Details */}
                      <div className="space-y-0.5 my-auto py-1 shrink-0 relative z-10">
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <h4
                            className={`font-black leading-snug tracking-tight ${
                              isCompact ? 'text-[13px]' : 'text-[16px]'
                            }`}
                            style={{ color: '#0f172a' }}
                          >
                            {user.name}
                          </h4>
                          {user.ecclesiasticalTitle && user.ecclesiasticalTitle !== '-' && (
                            <span
                              className="text-[8.5px] font-bold px-1.5 py-0.5 rounded"
                              style={{
                                backgroundColor: '#fffbeb',
                                color: '#92400e',
                                border: '1px solid #fde68a',
                              }}
                            >
                              {user.ecclesiasticalTitle}
                            </span>
                          )}
                        </div>
                        {user.nameEn && (
                          <div
                            className={`${isCompact ? 'text-[9px]' : 'text-[10.5px]'} font-medium italic`}
                            style={{ color: '#475569' }}
                          >
                            {user.nameEn}
                          </div>
                        )}
                        <div
                          className={`${
                            isCompact ? 'text-[9px]' : 'text-[10.5px]'
                          } flex items-center gap-1 flex-wrap pt-0.5`}
                          style={{ color: '#334155' }}
                        >
                          <span className="font-bold shrink-0" style={{ color: theme.accentColor }}>
                            สังกัด/ภาควิชา:
                          </span>
                          <span className="truncate">
                            {user.department || 'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'}
                          </span>
                        </div>
                        {user.phoneNumber && (
                          <div
                            className={`${
                              isCompact ? 'text-[8.5px]' : 'text-[10px]'
                            } flex items-center gap-1 font-mono`}
                            style={{ color: '#475569' }}
                          >
                            <Phone className="w-2.5 h-2.5 shrink-0" style={{ color: theme.accentColor }} />
                            <span>โทร: {user.phoneNumber}</span>
                          </div>
                        )}
                      </div>

                      {/* Duty Brief Box */}
                      <div
                        className={`rounded-xl shrink-0 relative z-10 ${
                          isCompact ? 'p-1.5 text-[8.5px]' : 'p-2.5 text-[10px]'
                        }`}
                        style={{
                          backgroundColor: theme.boxBg,
                          border: `1px solid ${theme.boxBorder}`,
                          color: theme.boxText,
                        }}
                      >
                        <div className="font-bold leading-tight">{theme.dutyTitle}</div>
                        <p className="leading-tight mt-0.5 opacity-90">{theme.dutyDetail}</p>
                      </div>

                      {/* Credentials + Individual Login QR */}
                      <div
                        className={`rounded-xl flex items-center justify-between gap-2 relative z-10 ${
                          isCompact ? 'p-1.5 mt-1' : 'p-2.5 mt-1.5'
                        }`}
                        style={{
                          backgroundColor: '#ffffff',
                          border: '1px solid #cbd5e1',
                        }}
                      >
                        <div
                          className={`space-y-1 flex-1 min-w-0 ${
                            isCompact ? 'text-[9.5px]' : 'text-[11px]'
                          }`}
                        >
                          <div
                            className="text-[8.5px] font-extrabold uppercase tracking-wider flex items-center gap-1"
                            style={{ color: '#64748b' }}
                          >
                            <Key className="w-3 h-3 shrink-0" style={{ color: '#d97706' }} />
                            <span>ข้อมูลเข้าสู่ระบบ:</span>
                          </div>
                          <div className="flex items-center gap-1 truncate">
                            <span className="font-semibold shrink-0" style={{ color: '#475569' }}>
                              ไอดี:
                            </span>
                            <span
                              className={`font-mono font-black px-1.5 py-0.5 rounded truncate ${
                                isCompact ? 'text-[9.5px]' : 'text-[11px]'
                              }`}
                              style={{
                                backgroundColor: '#eef2ff',
                                color: '#312e81',
                                border: '1px solid #c7d2fe',
                              }}
                            >
                              {user.email || user.gmail || '-'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            <span className="font-semibold shrink-0" style={{ color: '#475569' }}>
                              รหัสผ่าน:
                            </span>
                            <span
                              className={`font-mono font-extrabold px-1.5 py-0.5 rounded ${
                                isCompact ? 'text-[9.5px]' : 'text-[11px]'
                              }`}
                              style={{
                                backgroundColor: '#fffbeb',
                                color: '#92400e',
                                border: '1px solid #fde68a',
                              }}
                            >
                              {displayPassword}
                            </span>
                          </div>
                        </div>

                        {/* Individual QR Code */}
                        <div className="flex flex-col items-center shrink-0">
                          {qrData ? (
                            <div
                              className="p-0.5 sm:p-1 rounded-lg"
                              style={{
                                backgroundColor: '#ffffff',
                                border: `1px solid ${theme.borderColor}`,
                              }}
                            >
                              <img
                                src={qrData}
                                alt={`QR เข้าระบบ ${user.name}`}
                                className={`${
                                  isCompact ? 'w-13 h-13' : 'w-20 h-20'
                                } object-contain block`}
                              />
                            </div>
                          ) : (
                            <div
                              className={`${
                                isCompact ? 'w-13 h-13' : 'w-20 h-20'
                              } rounded-lg animate-pulse`}
                              style={{
                                backgroundColor: theme.boxBg,
                                border: `1px solid ${theme.boxBorder}`,
                              }}
                            />
                          )}
                          <span
                            className={`${
                              isCompact ? 'text-[7px]' : 'text-[8.5px]'
                            } font-extrabold mt-0.5 text-center leading-tight`}
                            style={{ color: theme.accentColor }}
                          >
                            สแกนเข้าระบบ
                          </span>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div
                        className="pt-1 mt-1 text-[8px] flex items-center justify-between shrink-0 relative z-10"
                        style={{
                          borderTop: '1px solid #e2e8f0',
                          color: '#64748b',
                        }}
                      >
                        <span className="font-semibold truncate">
                          ne-ser-fb.vercel.app/login • สำนักงานคณบดีคณะพุทธศาสตร์
                        </span>
                        <span
                          className="font-mono font-bold shrink-0 ml-1"
                          style={{ color: theme.accentColor }}
                        >
                          {user.role || 'INSTRUCTOR'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
