'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import QRCode from 'qrcode';
import {
  Search,
  MapPin,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
  Users,
  Compass,
  ZoomIn,
  ZoomOut,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  QrCode,
  AlertCircle,
  Share2,
  Smartphone,
  Layers,
} from 'lucide-react';
import type { StudentEvent, EventSeatingConfig, SeatZone } from '@/types/event';
import { STATUS_THEMES, normalizeSeatCode, type ParticipantStatusCategory } from '@/services/events/seatingUtils';

interface ZoneSections {
  hasAisle: boolean;
  aisleColIdx: number;
  section1Cols: number[];
  section2Cols: number[];
  section1Label: string;
  section2Label: string;
  section1ShortLabel: string;
  section2ShortLabel: string;
}

/**
 * Calculates left section (I) and right section (II) for a zone,
 * detecting any central aisle column or splitting down the middle.
 */
function getZoneColumnSections(zone: SeatZone, disabledSet: Set<string>): ZoneSections {
  let aisleColIdx = -1;
  let prefix = (zone.prefix ?? '').trim().toUpperCase();
  if ((prefix === 'A' || prefix === 'A-') && zone.rows <= 26) {
    prefix = '';
  }

  for (let c = 1; c < zone.cols - 1; c++) {
    let disabledCount = 0;
    for (let r = 0; r < zone.rows; r++) {
      const rowChar = String.fromCharCode(65 + r);
      const colStr = c + 1 < 10 ? `0${c + 1}` : `${c + 1}`;
      const seatCode =
        zone.rows <= 26 ? `${prefix}${rowChar}-${colStr}` : `${prefix}${r + 1}-${colStr}`;
      const normSeat = normalizeSeatCode(seatCode);
      if (disabledSet.has(normSeat)) disabledCount++;
    }
    if (disabledCount >= zone.rows * 0.7) {
      aisleColIdx = c;
      break;
    }
  }

  if (aisleColIdx !== -1) {
    const s1 = Array.from({ length: aisleColIdx }, (_, i) => i);
    const s2 = Array.from({ length: zone.cols - aisleColIdx - 1 }, (_, i) => aisleColIdx + 1 + i);
    const s1End = aisleColIdx;
    const s2Start = aisleColIdx + 2;
    return {
      hasAisle: true,
      aisleColIdx,
      section1Cols: s1,
      section2Cols: s2,
      section1Label: `คอลัมน์ 01 - ${s1End < 10 ? `0${s1End}` : s1End}`,
      section2Label: `คอลัมน์ ${s2Start < 10 ? `0${s2Start}` : s2Start} - ${zone.cols < 10 ? `0${zone.cols}` : zone.cols}`,
      section1ShortLabel: 'ฝั่ง I',
      section2ShortLabel: 'ฝั่ง II',
    };
  }

  if (zone.cols > 8) {
    const mid = Math.floor(zone.cols / 2);
    const s1 = Array.from({ length: mid }, (_, i) => i);
    const s2 = Array.from({ length: zone.cols - mid }, (_, i) => mid + i);
    return {
      hasAisle: false,
      aisleColIdx: -1,
      section1Cols: s1,
      section2Cols: s2,
      section1Label: `คอลัมน์ 01 - ${mid < 10 ? `0${mid}` : mid}`,
      section2Label: `คอลัมน์ ${mid + 1 < 10 ? `0${mid + 1}` : mid + 1} - ${zone.cols < 10 ? `0${zone.cols}` : zone.cols}`,
      section1ShortLabel: 'ฝั่ง I',
      section2ShortLabel: 'ฝั่ง II',
    };
  }

  return {
    hasAisle: false,
    aisleColIdx: -1,
    section1Cols: Array.from({ length: zone.cols }, (_, i) => i),
    section2Cols: [],
    section1Label: 'ผังทั้งหมด',
    section2Label: '',
    section1ShortLabel: 'ผังรวม',
    section2ShortLabel: '',
  };
}

const ZONE_COLORS: Record<string, { bg: string; border: string; text: string; lightBg: string }> = {
  amber: { bg: 'bg-amber-500', border: 'border-amber-400', text: 'text-amber-900', lightBg: 'bg-amber-50' },
  blue: { bg: 'bg-blue-600', border: 'border-blue-400', text: 'text-blue-900', lightBg: 'bg-blue-50' },
  emerald: { bg: 'bg-emerald-600', border: 'border-emerald-400', text: 'text-emerald-900', lightBg: 'bg-emerald-50' },
  purple: { bg: 'bg-purple-600', border: 'border-purple-400', text: 'text-purple-900', lightBg: 'bg-purple-50' },
  rose: { bg: 'bg-rose-600', border: 'border-rose-400', text: 'text-rose-900', lightBg: 'bg-rose-50' },
  teal: { bg: 'bg-teal-600', border: 'border-teal-400', text: 'text-teal-900', lightBg: 'bg-teal-50' },
  indigo: { bg: 'bg-indigo-600', border: 'border-indigo-400', text: 'text-indigo-900', lightBg: 'bg-indigo-50' },
};

function SeatingLookupContent() {
  const searchParams = useSearchParams();
  const initialEventId = searchParams?.get('eventId') || '';
  const initialQuery = searchParams?.get('query') || searchParams?.get('code') || '';

  const [events, setEvents] = useState<StudentEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>(initialEventId);
  const [searchQuery, setSearchQuery] = useState<string>(initialQuery);
  const [loading, setLoading] = useState<boolean>(true);
  const [searching, setSearching] = useState<boolean>(false);

  // Loaded seating data
  const [eventData, setEventData] = useState<Partial<StudentEvent> | null>(null);
  const [seatingConfig, setSeatingConfig] = useState<EventSeatingConfig | null>(null);
  const [occupiedSeats, setOccupiedSeats] = useState<
    Array<{
      seatNumber: string;
      isCheckedIn: boolean;
      groupNumber?: number;
      displayName: string;
      statusCategory?: ParticipantStatusCategory;
    }>
  >([]);
  const [matchedParticipant, setMatchedParticipant] = useState<any>(null);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Map view controls
  const [activeZoneId, setActiveZoneId] = useState<string>('ALL');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'SPLIT' | 'FULL' | 'SEC1' | 'SEC2'>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768 ? 'SPLIT' : 'FULL';
    }
    return 'SPLIT';
  });
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768; // Auto-collapse on mobile to save vertical screen space!
    }
    return false;
  });
  const [inspectedSeatInfo, setInspectedSeatInfo] = useState<{
    seatCode: string;
    occupant?: any;
    statusCategory?: ParticipantStatusCategory;
    designated?: ParticipantStatusCategory;
  } | null>(null);

  // Load events list on mount
  useEffect(() => {
    fetch('/api/events')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.events)) {
          setEvents(d.events);
          if (!selectedEventId && d.events.length > 0) {
            // Pick first active or meditation event
            const def = d.events.find((e: any) => e.status === 'ACTIVE') || d.events[0];
            setSelectedEventId(def.id);
          }
        }
      })
      .catch((err) => console.error('Failed to load events:', err))
      .finally(() => setLoading(false));
  }, []);

  // Fetch seating data when selectedEventId changes or search is triggered
  const fetchSeatingData = async (eventId: string, queryStr?: string) => {
    if (!eventId) return;
    setSearching(true);
    try {
      const q = queryStr !== undefined ? queryStr : searchQuery;
      const url = `/api/events?action=public_seating&eventId=${encodeURIComponent(eventId)}${
        q ? `&query=${encodeURIComponent(q)}` : ''
      }`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setEventData(data.event);
        setSeatingConfig(data.seatingConfig);
        setOccupiedSeats(data.occupiedSeats || []);
        setMatchedParticipant(data.matchedParticipant || null);

        // Generate QR Code for participant badge check-in
        if (data.matchedParticipant) {
          const qrPayload = data.matchedParticipant.groupSpecificCode || data.matchedParticipant.studentCode;
          QRCode.toDataURL(qrPayload, {
            width: 256,
            margin: 1,
            color: { dark: '#0f172a', light: '#ffffff' },
          }).then(setQrDataUrl).catch(() => {});
        } else {
          setQrDataUrl('');
        }
      }
    } catch (err) {
      console.error('Fetch seating data error:', err);
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (selectedEventId) {
      fetchSeatingData(selectedEventId, initialQuery);
      if (initialQuery) setHasSearched(true);
    }
  }, [selectedEventId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId) return;
    setHasSearched(true);
    fetchSeatingData(selectedEventId, searchQuery);
  };

  const disabledSet = useMemo(() => {
    return new Set((seatingConfig?.disabledSeats || []).map((s) => s.trim().toUpperCase()));
  }, [seatingConfig]);

  const occupiedMap = useMemo(() => {
    const map = new Map<
      string,
      { isCheckedIn: boolean; groupNumber?: number; displayName: string; statusCategory?: ParticipantStatusCategory }
    >();
    occupiedSeats.forEach((s) => {
      map.set(s.seatNumber.trim().toUpperCase(), s);
    });
    return map;
  }, [occupiedSeats]);

  const filteredZones = useMemo(() => {
    if (!seatingConfig?.zones) return [];
    if (activeZoneId === 'ALL') return seatingConfig.zones;
    return seatingConfig.zones.filter((z) => z.id === activeZoneId);
  }, [seatingConfig, activeZoneId]);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans pb-16">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link
            href="/events"
            className="flex items-center gap-2 text-xs font-bold text-amber-400 hover:text-amber-300 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>กลับหน้ารายการโครงการ</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-xs font-extrabold text-slate-200">
              ระบบสืบค้นผังที่นั่งอัตโนมัติ
            </span>
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <section className="bg-gradient-to-b from-slate-900 via-amber-950/40 to-slate-900 py-6 px-4 border-b border-slate-800">
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold">
            <Compass className="w-3.5 h-3.5" />
            <span>ค้นหาจุดที่นั่งของคุณ (Self-Service Seat Finder)</span>
          </div>

          <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight">
            ผังที่นั่ง & ตรวจสอบจุดปฏิบัติธรรม
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto">
            พิมพ์รหัสนิสิต หรือชื่อ-ฉายา เพื่อดูหมายเลขที่นั่ง โซนที่จัด และจุดนั่งจริงบนแผนผัง
          </p>

          {/* Event Picker if multiple events */}
          {events.length > 1 && (
            <div className="pt-2 max-w-md mx-auto">
              <label className="text-[11px] text-amber-200 block mb-1 font-medium">
                เลือกโครงการกิจกรรม:
              </label>
              <select
                value={selectedEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value);
                  setHasSearched(false);
                  setMatchedParticipant(null);
                }}
                className="w-full p-2 bg-slate-800 border border-slate-700 rounded-xl text-xs font-bold text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.academicYear || '2569'})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Search Bar */}
          <form onSubmit={handleSearchSubmit} className="pt-3 max-w-lg mx-auto flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="พิมพ์รหัสนิสิต (เช่น 6601201001) หรือชื่อ..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-3 py-2.5 bg-slate-800/90 border-2 border-amber-500/50 rounded-xl text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-amber-400 focus:border-amber-400 font-medium"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs sm:text-sm rounded-xl transition shadow-lg cursor-pointer shrink-0 disabled:opacity-50"
            >
              {searching ? 'กำลังค้นหา...' : 'ค้นหาที่นั่ง'}
            </button>
          </form>
        </div>
      </section>

      {/* Main Body */}
      <main className="max-w-5xl mx-auto w-full px-4 py-6 space-y-6 flex-1">
        {/* Participant Matched Seat Card */}
        {matchedParticipant ? (
          <div className="bg-gradient-to-br from-amber-900/90 via-slate-800 to-slate-900 rounded-3xl p-5 sm:p-6 border-2 border-amber-400/80 shadow-2xl relative overflow-hidden animate-in zoom-in-95">
            {/* Background Glow */}
            <div className="absolute -right-16 -top-16 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="relative flex flex-col md:flex-row items-center justify-between gap-6">
              {/* Left Column: Participant Details */}
              <div className="space-y-3 flex-1 text-center md:text-left">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    {matchedParticipant.seatCheckinAt ? 'เช็คอินเข้าที่นั่งแล้ว' : 'พบข้อมูลที่นั่งของคุณแล้ว'}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-black text-white">
                  {matchedParticipant.studentName}
                </h2>

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs text-slate-300 font-medium">
                  <span className="bg-slate-700/80 px-2.5 py-1 rounded-lg font-mono">
                    รหัส: {matchedParticipant.studentCode}
                    {matchedParticipant.groupSpecificCode && ` (${matchedParticipant.groupSpecificCode})`}
                  </span>
                  <span className="bg-amber-500/20 text-amber-300 px-2.5 py-1 rounded-lg font-bold border border-amber-500/30">
                    กลุ่มที่ {matchedParticipant.groupNumber || '-'}
                  </span>
                  {matchedParticipant.major && (
                    <span className="bg-slate-700/80 px-2.5 py-1 rounded-lg">
                      {matchedParticipant.major}
                    </span>
                  )}
                </div>

                <div className="text-xs text-slate-300 pt-1 flex items-center justify-center md:justify-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    {seatingConfig?.venueName || eventData?.location || 'คณะพุทธศาสตร์ มจร'} •{' '}
                    {seatingConfig?.roomName || 'หอประชุมใหญ่'}
                  </span>
                </div>
              </div>

              {/* Center / Right: Huge Seat Number Display */}
              <div className="flex flex-col sm:flex-row items-center gap-4 bg-slate-950/60 p-4 rounded-2xl border border-amber-400/30 shrink-0">
                <div className="text-center px-4">
                  <div className="text-[11px] font-bold text-amber-300 tracking-wider uppercase mb-1">
                    หมายเลขที่นั่งของคุณ
                  </div>
                  <div className="text-5xl sm:text-6xl font-black text-amber-400 tracking-tight drop-shadow-md animate-pulse">
                    {matchedParticipant.seatNumber || 'รอจัดที่นั่ง'}
                  </div>
                  <div className="text-xs font-bold text-slate-200 mt-1">
                    {matchedParticipant.seatZone || 'โซนห้องประชุม'}
                  </div>
                </div>

                {/* QR Code for Fast Staff Check-in */}
                {qrDataUrl && (
                  <div className="p-2 bg-white rounded-xl shadow-md flex flex-col items-center">
                    <img
                      src={qrDataUrl}
                      alt="Badge QR"
                      className="w-24 h-24 sm:w-28 sm:h-28 object-contain"
                    />
                    <span className="text-[9px] font-bold text-slate-700 mt-1">
                      ยื่น QR ให้เจ้าหน้าที่
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : hasSearched ? (
          <div className="bg-slate-800/80 rounded-2xl p-6 border border-slate-700 text-center space-y-2">
            <AlertCircle className="w-10 h-10 mx-auto text-amber-400" />
            <h3 className="font-extrabold text-base text-white">ไม่พบข้อมูลที่นั่งสำหรับคำค้นหา</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              กรุณาตรวจสอบรหัสนิสิต หรือติดต่อฝ่ายทะเบียนโครงการ ณ ทางเข้าหอประชุม
            </p>
          </div>
        ) : null}

        {/* 2D Hall Seating Map */}
        <section className="bg-slate-800/90 rounded-3xl p-3 sm:p-6 border border-slate-700 shadow-xl space-y-3 sm:space-y-4">
          {/* Map Header & Toolbar */}
          <div className="flex flex-col gap-2.5 pb-3 border-b border-slate-700">
            {/* Top row: Title + Collapse Toggle + Zoom */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base sm:text-lg text-white flex items-center gap-2">
                  <span>แผนผังห้องจริง</span>
                  <span className="text-xs bg-amber-500 text-slate-950 font-black px-2 py-0.5 rounded-full">
                    STAGE MAP
                  </span>
                </h3>
              </div>

              {/* Action Buttons: Collapse/Expand + Zoom */}
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Collapse / Expand Toggle Button (ยุบ/คลี่ เพื่อไม่กินเนื้อที่) */}
                <button
                  type="button"
                  onClick={() => setIsHeaderCollapsed((prev) => !prev)}
                  className={`flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-xl transition cursor-pointer border ${
                    isHeaderCollapsed
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                      : 'bg-slate-700/80 hover:bg-slate-700 text-amber-300 border-slate-600'
                  }`}
                  title={
                    isHeaderCollapsed
                      ? 'คลี่แถบคำอธิบายและชุดเมนูออก'
                      : 'ยุบแถบคำอธิบายและเมนู เพื่อเพิ่มพื้นที่ดูผังที่นั่ง'
                  }
                >
                  {isHeaderCollapsed ? (
                    <>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-950" />
                      <span>คลี่เมนู & คำอธิบาย</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-3.5 h-3.5 text-amber-400" />
                      <span>ยุบเมนู (ประหยัดพื้นที่)</span>
                    </>
                  )}
                </button>

                {/* Zoom Controls */}
                <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-0.5">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.1))}
                    className="p-1 sm:p-1.5 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
                    title="ย่อขนาดผัง"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[10px] font-bold px-1 text-slate-300">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(1.5, z + 0.1))}
                    className="p-1 sm:p-1.5 text-slate-400 hover:text-white rounded-lg transition cursor-pointer"
                    title="ขยายขนาดผัง"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Description (Hidden when collapsed) */}
            {!isHeaderCollapsed && (
              <p className="text-xs text-slate-400 -mt-1">
                {seatingConfig?.roomName || 'หอประชุมใหญ่'} • จุดสีทองกระพริบคือที่นั่งที่คุณได้รับมอบหมาย
              </p>
            )}

            {/* Zone Filter Buttons */}
            {seatingConfig?.zones && seatingConfig.zones.length > 1 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-slate-400">โซน:</span>
                <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-700 overflow-x-auto max-w-full">
                  <button
                    type="button"
                    onClick={() => setActiveZoneId('ALL')}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer shrink-0 ${
                      activeZoneId === 'ALL'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    ทุกโซน
                  </button>
                  {seatingConfig.zones.map((zone) => (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => setActiveZoneId(zone.id)}
                      className={`px-2 py-1 text-xs font-bold rounded-lg transition cursor-pointer shrink-0 ${
                        activeZoneId === zone.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {zone.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* View Mode Switcher Pills (📱 มุมมองผัง: แยก 2 การ์ด / ผังรวม / เฉพาะฝั่ง I / II) */}
            <div className="w-full flex flex-wrap items-center justify-between gap-1.5 bg-slate-900/90 p-1.5 sm:p-2 rounded-xl border border-slate-700 text-xs shrink-0">
              <div className="flex items-center gap-1.5 font-bold text-slate-300">
                <Smartphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>มุมมองผัง:</span>
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setViewMode('SPLIT')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                    viewMode === 'SPLIT'
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-600'
                  }`}
                  title="แยกแสดงเป็น 2 การ์ด (ฝั่ง I และ ฝั่ง II) พอดีกับหน้าจอมือถือ ไม่ต้องเลื่อนแนวนอน"
                >
                  📑 แยก 2 การ์ด (I & II)
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('FULL')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                    viewMode === 'FULL'
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-600'
                  }`}
                  title="แสดงผังรวมเต็มห้อง (เลื่อนซ้ายขวาได้โดยไม่ตัดแถว 1)"
                >
                  🏛️ ผังรวม (เดิม)
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('SEC1')}
                  className={`px-2 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                    viewMode === 'SEC1'
                      ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-600'
                  }`}
                  title="แสดงเฉพาะฝั่ง I (คอลัมน์ช่วงแรก)"
                >
                  👈 เฉพาะฝั่ง I
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('SEC2')}
                  className={`px-2 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                    viewMode === 'SEC2'
                      ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-600'
                  }`}
                  title="แสดงเฉพาะฝั่ง II (คอลัมน์ช่วงหลัง)"
                >
                  👉 เฉพาะฝั่ง II
                </button>
              </div>
            </div>

            {/* Public Status Legend (Hidden when collapsed to save space) */}
            {!isHeaderCollapsed && (
              <div className="w-full flex items-center justify-center gap-1.5 flex-wrap pt-2 border-t border-slate-800 text-[10px]">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
                  พระภิกษุ
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-yellow-900 text-amber-100 font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300" />
                  ภิกษุณี/Inter
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-600 text-white font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  สามเณร
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-950 font-black">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                  แม่ชี
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-600 text-white font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  ฆราวาสชาย
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-700 text-white font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  ฆราวาสหญิง
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black ring-2 ring-amber-300 animate-pulse">
                  ★ ที่นั่งของคุณ
                </span>
              </div>
            )}
          </div>

          {/* Map Canvas (Scroll Container: items-start prevents cutting off Column 1 / Row 1 on mobile!) */}
          <div className="overflow-x-auto overflow-y-auto max-h-[70vh] p-2 sm:p-4 bg-slate-950/60 rounded-2xl border border-slate-800 flex flex-col items-start sm:items-center">
            {/* Front Stage Graphic (Compact when collapsed) */}
            <div className="w-full max-w-2xl mb-3 sm:mb-5 flex flex-col items-center shrink-0">
              <div
                className={`w-full bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 text-slate-950 rounded-xl shadow-md text-center font-black tracking-wider border border-amber-400 transition-all ${
                  isHeaderCollapsed ? 'py-1 text-[11px]' : 'py-2 text-xs sm:text-sm'
                }`}
              >
                🏛️ ด้านหน้าห้อง / พระวิปัสสนาจารย์ (STAGE FRONT)
              </div>
              <div className="w-24 sm:w-32 h-1 bg-amber-400/50 rounded-full mt-1" />
            </div>

            {/* Zones Grid */}
            <div
              className="flex flex-col gap-5 sm:gap-6 transition-transform duration-150 origin-top w-full items-start sm:items-center"
              style={{ transform: `scale(${zoomLevel})` }}
            >
              {filteredZones.map((zone) => {
                const zoneColor = ZONE_COLORS[zone.color] || ZONE_COLORS.amber;
                const sections = getZoneColumnSections(zone, disabledSet);
                const canSplit = sections.hasAisle || sections.section2Cols.length > 0;
                const activeView = canSplit ? viewMode : 'FULL';

                let prefix = (zone.prefix ?? '').trim().toUpperCase();
                if ((prefix === 'A' || prefix === 'A-') && zone.rows <= 26) {
                  prefix = '';
                }

                const renderGridCard = (
                  cols: number[],
                  title?: string,
                  badge?: string
                ) => {
                  return (
                    <div className="w-full flex flex-col items-start sm:items-center">
                      {title && (
                        <div className="w-full flex items-center justify-between pb-1.5 mb-2 border-b border-slate-800/80 text-xs">
                          <span className="font-bold text-amber-300">{title}</span>
                          {badge && (
                            <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full border border-slate-700">
                              {badge}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Columns header (Always starts at column 1 from left edge!) */}
                      <div className="flex items-center gap-1.5 mb-1">
                        <div className="w-6 text-center text-[10px] font-bold text-slate-500">แถว</div>
                        <div
                          className="grid gap-1.5"
                          style={{
                            gridTemplateColumns: `repeat(${cols.length}, minmax(32px, 1fr))`,
                          }}
                        >
                          {cols.map((cIdx) => (
                            <div
                              key={cIdx}
                              className="text-center text-[9px] font-bold text-slate-400 bg-slate-800/70 py-0.5 rounded"
                            >
                              {cIdx + 1 < 10 ? `0${cIdx + 1}` : `${cIdx + 1}`}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Rows */}
                      <div className="flex flex-col gap-1.5">
                        {Array.from({ length: zone.rows }, (_, rIdx) => {
                          const rowChar = String.fromCharCode(65 + rIdx);
                          return (
                            <div key={rIdx} className="flex items-center gap-1.5">
                              <div className="w-6 text-center text-xs font-bold text-slate-400 bg-slate-800 py-1 rounded">
                                {rowChar}
                              </div>
                              <div
                                className="grid gap-1.5"
                                style={{
                                  gridTemplateColumns: `repeat(${cols.length}, minmax(32px, 1fr))`,
                                }}
                              >
                                {cols.map((cIdx) => {
                                  const colStr = cIdx + 1 < 10 ? `0${cIdx + 1}` : `${cIdx + 1}`;
                                  const seatCode =
                                    zone.rows <= 26
                                      ? `${prefix}${rowChar}-${colStr}`
                                      : `${prefix}${rIdx + 1}-${colStr}`;
                                  const normSeat = normalizeSeatCode(seatCode);
                                  const isDisabled = disabledSet.has(normSeat);
                                  const isMatchedUserSeat =
                                    Boolean(matchedParticipant?.seatNumber) &&
                                    normalizeSeatCode(matchedParticipant.seatNumber) === normSeat;
                                  const occupantInfo = occupiedMap.get(normSeat);

                                  const designatedCategory = (seatingConfig?.seatDesignations || {})[
                                    normSeat
                                  ] as ParticipantStatusCategory;
                                  const designatedTheme = designatedCategory
                                    ? STATUS_THEMES[designatedCategory]
                                    : null;

                                  if (isDisabled) {
                                    return (
                                      <div
                                        key={cIdx}
                                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-950 border border-dashed border-slate-800 flex items-center justify-center text-slate-700 text-[8px] select-none"
                                      >
                                        —
                                      </div>
                                    );
                                  }

                                  if (isMatchedUserSeat) {
                                    return (
                                      <button
                                        key={cIdx}
                                        type="button"
                                        onClick={() =>
                                          setInspectedSeatInfo({
                                            seatCode,
                                            occupant: matchedParticipant,
                                            statusCategory: occupantInfo?.statusCategory,
                                            designated: designatedCategory,
                                          })
                                        }
                                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-amber-400 text-slate-950 font-black flex flex-col items-center justify-center ring-4 ring-amber-300 ring-offset-2 ring-offset-slate-900 scale-110 z-10 shadow-lg animate-pulse cursor-pointer"
                                        title="ที่นั่งของคุณ!"
                                      >
                                        <span className="text-[10px] leading-tight font-black">
                                          {seatCode}
                                        </span>
                                        <span className="text-[7px] font-black uppercase">คุณ</span>
                                      </button>
                                    );
                                  }

                                  if (occupantInfo) {
                                    const occCategory = occupantInfo.statusCategory || 'UNKNOWN';
                                    const theme = STATUS_THEMES[occCategory] || STATUS_THEMES.UNKNOWN;

                                    return (
                                      <button
                                        key={cIdx}
                                        type="button"
                                        onClick={() =>
                                          setInspectedSeatInfo({
                                            seatCode,
                                            occupant: occupantInfo,
                                            statusCategory: occCategory,
                                            designated: designatedCategory,
                                          })
                                        }
                                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg ${theme.bgClass} ${theme.textClass} border ${theme.borderClass} font-bold flex flex-col items-center justify-center shadow-xs cursor-pointer active:scale-95 transition`}
                                        title={`ที่นั่ง ${seatCode}: ${theme.label}`}
                                      >
                                        <span className="text-[9px] leading-tight">{seatCode}</span>
                                        <span className="text-[7px] opacity-95 truncate max-w-[28px]">
                                          {theme.shortLabel}
                                        </span>
                                      </button>
                                    );
                                  }

                                  if (designatedTheme) {
                                    return (
                                      <button
                                        key={cIdx}
                                        type="button"
                                        onClick={() =>
                                          setInspectedSeatInfo({
                                            seatCode,
                                            designated: designatedCategory,
                                          })
                                        }
                                        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg ${designatedTheme.designatedBgClass} ${designatedTheme.designatedBorderClass} ${designatedTheme.designatedTextClass} font-bold flex flex-col items-center justify-center cursor-pointer active:scale-95 transition`}
                                        title={`ที่นั่ง ${seatCode}: สงวนสำหรับ ${designatedTheme.label}`}
                                      >
                                        <span className="text-[9px] leading-tight">{seatCode}</span>
                                        <span className="text-[7px] opacity-90 truncate max-w-[28px]">
                                          {designatedTheme.shortLabel}
                                        </span>
                                      </button>
                                    );
                                  }

                                  return (
                                    <button
                                      key={cIdx}
                                      type="button"
                                      onClick={() =>
                                        setInspectedSeatInfo({
                                          seatCode,
                                        })
                                      }
                                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-slate-900 border border-slate-800 text-slate-500 font-medium flex items-center justify-center hover:border-slate-600 active:scale-95 transition cursor-pointer"
                                      title={`ที่นั่ง ${seatCode} (ว่าง)`}
                                    >
                                      <span className="text-[9px]">{seatCode}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                };

                return (
                  <div
                    key={zone.id}
                    className="bg-slate-900/90 rounded-2xl p-3 sm:p-5 border border-slate-800 flex flex-col items-start sm:items-center w-full max-w-4xl"
                  >
                    {/* Zone Title */}
                    <div className="w-full flex items-center justify-between pb-2 mb-3 border-b border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${zoneColor.bg}`} />
                        <span className="font-extrabold text-sm text-white">{zone.name}</span>
                      </div>
                      <span className="text-xs text-slate-400">{zone.description || ''}</span>
                    </div>

                    {/* Grid Views */}
                    {activeView === 'SPLIT' && canSplit ? (
                      <div className="w-full flex flex-col gap-5 items-start sm:items-center">
                        {/* Card 1: Section I */}
                        <div className="w-full max-w-xl p-2.5 sm:p-4 rounded-xl border border-amber-500/30 bg-amber-950/10 shadow-2xs flex flex-col items-start sm:items-center overflow-x-auto">
                          {renderGridCard(
                            sections.section1Cols,
                            `🏛️ ${zone.name} • ฝั่ง I (${sections.section1Label})`,
                            `${sections.section1Cols.length} คอลัมน์`
                          )}
                        </div>

                        {/* Card 2: Section II */}
                        <div className="w-full max-w-xl p-2.5 sm:p-4 rounded-xl border border-blue-500/30 bg-blue-950/10 shadow-2xs flex flex-col items-start sm:items-center overflow-x-auto">
                          {renderGridCard(
                            sections.section2Cols,
                            `🏛️ ${zone.name} • ฝั่ง II (${sections.section2Label})`,
                            `${sections.section2Cols.length} คอลัมน์`
                          )}
                        </div>
                      </div>
                    ) : activeView === 'SEC1' && canSplit ? (
                      <div className="w-full max-w-xl p-2.5 sm:p-4 rounded-xl border border-amber-500/30 bg-amber-950/10 shadow-2xs flex flex-col items-start sm:items-center overflow-x-auto">
                        {renderGridCard(
                          sections.section1Cols,
                          `🏛️ ${zone.name} • ฝั่ง I (${sections.section1Label})`,
                          `${sections.section1Cols.length} คอลัมน์`
                        )}
                      </div>
                    ) : activeView === 'SEC2' && canSplit ? (
                      <div className="w-full max-w-xl p-2.5 sm:p-4 rounded-xl border border-blue-500/30 bg-blue-950/10 shadow-2xs flex flex-col items-start sm:items-center overflow-x-auto">
                        {renderGridCard(
                          sections.section2Cols,
                          `🏛️ ${zone.name} • ฝั่ง II (${sections.section2Label})`,
                          `${sections.section2Cols.length} คอลัมน์`
                        )}
                      </div>
                    ) : (
                      /* Full Unified Grid (with Section headers if splittable) */
                      <div className="w-full overflow-x-auto flex flex-col items-start sm:items-center pb-2">
                        {canSplit && (
                          <div className="flex items-center gap-1.5 mb-1.5">
                            <div className="w-6 shrink-0" />
                            <div
                              className="grid gap-1.5 text-center font-black text-[10px]"
                              style={{
                                gridTemplateColumns: `repeat(${zone.cols}, minmax(32px, 1fr))`,
                              }}
                            >
                              <div
                                style={{ gridColumn: `span ${sections.section1Cols.length}` }}
                                className="bg-amber-900/40 text-amber-300 border border-amber-600/40 rounded py-0.5"
                              >
                                🏛️ ฝั่ง I ({sections.section1Label})
                              </div>
                              {sections.hasAisle && (
                                <div className="bg-slate-800 text-slate-400 rounded py-0.5 text-[9px] flex items-center justify-center font-bold">
                                  ทางเดิน
                                </div>
                              )}
                              {sections.section2Cols.length > 0 && (
                                <div
                                  style={{ gridColumn: `span ${sections.section2Cols.length}` }}
                                  className="bg-blue-900/40 text-blue-300 border border-blue-600/40 rounded py-0.5"
                                >
                                  🏛️ ฝั่ง II ({sections.section2Label})
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {renderGridCard(Array.from({ length: zone.cols }, (_, i) => i))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Inspected Seat Detail Dialog on mobile tap */}
        {inspectedSeatInfo && (
          <div className="fixed inset-x-0 bottom-0 z-50 p-4 bg-slate-900/95 border-t border-slate-700 backdrop-blur-md shadow-2xl animate-in slide-in-from-bottom duration-200">
            <div className="max-w-md mx-auto flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-black text-amber-400">
                    ที่นั่ง: {inspectedSeatInfo.seatCode}
                  </span>
                  {inspectedSeatInfo.occupant?.isCheckedIn && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-700 text-white">
                      ✓ เช็คอินแล้ว
                    </span>
                  )}
                </div>
                {inspectedSeatInfo.occupant ? (
                  <div className="text-xs text-slate-300 mt-1 space-y-0.5">
                    <div className="font-bold text-white text-sm">
                      {inspectedSeatInfo.occupant.displayName || inspectedSeatInfo.occupant.studentName}
                    </div>
                    {inspectedSeatInfo.occupant.groupNumber && (
                      <div className="text-amber-300 font-medium">
                        กลุ่มที่ {inspectedSeatInfo.occupant.groupNumber}
                      </div>
                    )}
                    {inspectedSeatInfo.statusCategory && (
                      <div className="text-[11px] text-slate-400">
                        สถานะ: {STATUS_THEMES[inspectedSeatInfo.statusCategory]?.label}
                      </div>
                    )}
                  </div>
                ) : inspectedSeatInfo.designated ? (
                  <div className="text-xs text-slate-300 mt-1">
                    สงวนสำหรับ:{' '}
                    <span className="text-amber-300 font-bold">
                      {STATUS_THEMES[inspectedSeatInfo.designated]?.label}
                    </span>
                  </div>
                ) : (
                  <div className="text-xs text-slate-500 mt-1">(ที่นั่งว่าง ยังไม่มีการจัดที่นั่ง)</div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setInspectedSeatInfo(null)}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-lg border border-slate-700 transition cursor-pointer"
              >
                ปิด
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function SeatingLookupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center">
          <p className="text-sm font-medium animate-pulse">กำลังโหลดแผนผังที่นั่ง...</p>
        </div>
      }
    >
      <SeatingLookupContent />
    </Suspense>
  );
}
