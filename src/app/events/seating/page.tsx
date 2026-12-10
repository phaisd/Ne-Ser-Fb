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
import type { StudentEvent, EventSeatingConfig } from '@/types/event';
import {
  STATUS_THEMES,
  normalizeSeatCode,
  type ParticipantStatusCategory,
} from '@/services/events/seatingUtils';
import {
  type InspectedSeatInfo,
  type MatchedEmptySeatInfo,
  type MatchedParticipantInfo,
  type OccupiedSeatInfo,
} from '@/components/events/seating/seatingLookupHelpers';
import {
  InspectedSeatDialog,
  SeatingZoneGrid,
} from '@/components/events/seating/SeatingZoneGrid';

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
  const [occupiedSeats, setOccupiedSeats] = useState<OccupiedSeatInfo[]>([]);
  const [matchedParticipant, setMatchedParticipant] = useState<MatchedParticipantInfo | null>(null);
  const [matchedEmptySeat, setMatchedEmptySeat] = useState<MatchedEmptySeatInfo | null>(null);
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
  const [inspectedSeatInfo, setInspectedSeatInfo] = useState<InspectedSeatInfo | null>(null);

  // Load events list on mount
  useEffect(() => {
    fetch('/api/events')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && Array.isArray(d.events)) {
          setEvents(d.events);
          if (!selectedEventId && d.events.length > 0) {
            // Pick first active or meditation event
            const def =
            (d.events as StudentEvent[]).find((e) => e.status === 'ACTIVE') || d.events[0];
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
        setMatchedEmptySeat(data.matchedEmptySeat || null);

        // Auto-focus the exact zone/location where the matched seat is located
        const targetZoneId =
          data.matchedParticipant?.seatZoneId || data.matchedEmptySeat?.zoneId || null;
        if (targetZoneId) {
          setActiveZoneId(targetZoneId);
        } else if (!q) {
          setActiveZoneId('ALL');
        }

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

  const scrollToMatchedSeat = () => {
    if (typeof document === 'undefined') return;
    const el = document.querySelector('[data-matched-seat="true"]');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
    }
  };

  useEffect(() => {
    if (matchedParticipant?.seatNumber || matchedEmptySeat?.seatNumber) {
      const timer = setTimeout(() => {
        scrollToMatchedSeat();
      }, 180);
      return () => clearTimeout(timer);
    }
  }, [matchedParticipant, matchedEmptySeat, activeZoneId, viewMode]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId) return;
    setHasSearched(true);
    fetchSeatingData(selectedEventId, searchQuery);
  };

  const disabledSet = useMemo(() => {
    return new Set(
      (seatingConfig?.disabledSeats || []).map((s) => normalizeSeatCode(s).toUpperCase())
    );
  }, [seatingConfig]);

  const occupiedMap = useMemo(() => {
    const map = new Map<
      string,
      { isCheckedIn: boolean; groupNumber?: number; displayName: string; statusCategory?: ParticipantStatusCategory }
    >();
    occupiedSeats.forEach((s) => {
      if (s.seatNumber) {
        const upper = s.seatNumber.trim().toUpperCase();
        map.set(upper, s);
        const norm = normalizeSeatCode(upper).toUpperCase();
        if (norm) map.set(norm, s);
      }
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
            พิมพ์รหัสนิสิต, เลขเฉพาะกลุ่ม, หมายเลขที่นั่ง (เช่น VC-04, MA-01, DH-01) หรือชื่อ-ฉายา เพื่อดูสถานที่และจุดนั่งจริงบนแผนผัง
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
                  setMatchedEmptySeat(null);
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
                placeholder="พิมพ์รหัสนิสิต, เลขที่นั่ง (เช่น VC-04, MA-01), เลขกลุ่ม หรือชื่อ..."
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
                    {matchedParticipant.seatZone || seatingConfig?.roomName || 'หอประชุมใหญ่'} •{' '}
                    {seatingConfig?.venueName || eventData?.location || 'คณะพุทธศาสตร์ มจร'}
                  </span>
                </div>

                {matchedParticipant.seatNumber && (
                  <div className="pt-1 flex justify-center md:justify-start">
                    <button
                      type="button"
                      onClick={() => {
                        if (matchedParticipant.seatZoneId) {
                          setActiveZoneId(matchedParticipant.seatZoneId);
                        }
                        setTimeout(scrollToMatchedSeat, 80);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-bold transition cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-amber-400" />
                      <span>📍 ดูตำแหน่งจุดนั่ง {matchedParticipant.seatNumber} บนแผนผัง</span>
                    </button>
                  </div>
                )}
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
        ) : matchedEmptySeat ? (
          <div className="bg-slate-800/90 rounded-2xl p-5 border-2 border-cyan-500/50 text-center space-y-2 shadow-xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 text-xs font-bold">
              <MapPin className="w-3.5 h-3.5" />
              <span>พบตำแหน่งบนแผนผัง ({matchedEmptySeat.zoneName})</span>
            </div>
            <h3 className="font-black text-2xl text-cyan-300">{matchedEmptySeat.seatNumber}</h3>
            <p className="text-xs text-slate-300">
              {matchedEmptySeat.isDisabled
                ? 'ตำแหน่งนี้ถูกกำหนดเป็นทางเดิน / เสา / พื้นที่ปิดใช้งาน (ไม่มีผู้ลงนั่ง)'
                : 'ที่นั่งนี้ว่างอยู่ (ยังไม่มีนิสิตถูกจัดให้นั่งในตำแหน่งนี้)'}
            </p>
            <button
              type="button"
              onClick={scrollToMatchedSeat}
              className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 text-xs font-bold transition cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>📍 เลื่อนไปดูตำแหน่ง {matchedEmptySeat.seatNumber} บนแผนผัง</span>
            </button>
          </div>
        ) : hasSearched ? (
          <div className="bg-slate-800/80 rounded-2xl p-6 border border-slate-700 text-center space-y-2">
            <AlertCircle className="w-10 h-10 mx-auto text-amber-400" />
            <h3 className="font-extrabold text-base text-white">ไม่พบข้อมูลที่นั่งสำหรับคำค้นหา</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              กรุณาตรวจสอบรหัสนิสิต, หมายเลขที่นั่ง (เช่น VC-04, MA-01, DH-01), ชื่อ-ฉายา หรือติดต่อฝ่ายทะเบียนโครงการ ณ ทางเข้าหอประชุม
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
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition cursor-pointer shrink-0 ${
                        activeZoneId === zone.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {zone.name}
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
            <SeatingZoneGrid
              filteredZones={filteredZones}
              zoomLevel={zoomLevel}
              viewMode={viewMode}
              disabledSet={disabledSet}
              occupiedMap={occupiedMap}
              seatingConfig={seatingConfig}
              matchedParticipant={matchedParticipant}
              matchedEmptySeat={matchedEmptySeat}
              onInspectSeat={setInspectedSeatInfo}
            />
          </div>
        </section>

        {/* Inspected Seat Detail Dialog on mobile tap */}
        {inspectedSeatInfo && (
          <InspectedSeatDialog
            inspectedSeatInfo={inspectedSeatInfo}
            onClose={() => setInspectedSeatInfo(null)}
          />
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
