'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  X,
  Layers,
  LayoutGrid,
  FileText,
  Calendar,
  MapPin,
  CheckCircle2,
  Users,
  Eye,
  EyeOff,
  SlidersHorizontal,
  ChevronDown,
  Image as ImageIcon,
  Loader2,
  Download,
  RotateCcw,
  Columns3,
} from 'lucide-react';
import type { StudentEvent, EventRegistration, EventSeatingConfig, SeatZone } from '@/types/event';
import {
  detectParticipantStatus,
  normalizeSeatCode,
  STATUS_THEMES,
  type ParticipantStatusCategory,
} from '@/services/events/seatingUtils';
import {
  formatSeatCode,
  getZoneColumnSections,
  chunkRowIndices,
  formatRowLabel,
} from './seat-map';
import { formatGroupDisplay } from '@/lib/events/groupImport';
import { captureElementToCanvas } from '@/lib/utils/dom-capture';
import { getErrorMessage } from '@/lib/utils/error';

interface VipassanaSeatMapPrintModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  config: EventSeatingConfig;
  registrations: EventRegistration[];
}

type PrintMode = 'ALL_ZONES_OVERVIEW' | 'BY_ZONE' | 'ROSTER_TABLE' | 'ROSTER_BY_GROUP';
type PrintSideFilter = 'FULL' | 'SEC1' | 'SEC2' | 'SPLIT_PAGES';
type RowsPerPageOption = 'AUTO' | 'ALL' | '6' | '8' | '10' | '12' | '15';

interface ZonePrintPageItem {
  pageId: string;
  zone: SeatZone;
  sideKey: 'FULL' | 'SEC1' | 'SEC2';
  sideBadge: string;
  colRangeLabel: string;
  colIndices: number[];
  rowIndices: number[];
  pageIndexInSide: number;
  totalPagesInSide: number;
  sideCapacity: number;
  sideOccupants: number;
  sideCheckedIn: number;
}

export const VipassanaSeatMapPrintModal: React.FC<VipassanaSeatMapPrintModalProps> = ({
  isOpen,
  onClose,
  event,
  config,
  registrations,
}) => {
  // Print Mode State
  const [printMode, setPrintMode] = useState<PrintMode>('ALL_ZONES_OVERVIEW');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('ALL');
  const [sideFilter, setSideFilter] = useState<PrintSideFilter>('FULL');
  const [rowsPerPageMode, setRowsPerPageMode] = useState<RowsPerPageOption>('AUTO');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('ALL');
  const [customRosterDate, setCustomRosterDate] = useState<string>('วันที่.......เดือน .................... พ.ศ. ........');
  const [groupAdvisorOverrides, setGroupAdvisorOverrides] = useState<Record<string, string>>({});
  const [rosterGroupFilterSeated, setRosterGroupFilterSeated] = useState<boolean>(false);
  const [orientation, setOrientation] = useState<'LANDSCAPE' | 'PORTRAIT'>('LANDSCAPE');
  const [showNames, setShowNames] = useState<boolean>(true);
  const [showGroupCode, setShowGroupCode] = useState<boolean>(true);
  const [showStudentCode, setShowStudentCode] = useState<boolean>(true);
  const [showMajor, setShowMajor] = useState<boolean>(false);
  const [colorMode, setColorMode] = useState<'COLOR' | 'INK_SAVER'>('COLOR');
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);
  const [isExportingPng, setIsExportingPng] = useState<boolean>(false);
  const [pngProgress, setPngProgress] = useState<string | null>(null);

  // Column Visibility for Mode 3 (ROSTER_TABLE) & Mode 4 (ROSTER_BY_GROUP)
  const [visibleColumns, setVisibleColumns] = useState({
    seatNumber: true,
    groupSpecificCode: true,
    studentCode: true,
    major: true,
    status: true,
    signature: true,
  });
  const [showColumnDropdown, setShowColumnDropdown] = useState(false);

  const visibleColCount = useMemo(() => {
    return (
      1 + // 'ที่'
      (visibleColumns.seatNumber ? 1 : 0) +
      (visibleColumns.groupSpecificCode ? 1 : 0) +
      (visibleColumns.studentCode ? 1 : 0) +
      1 + // 'ชื่อ - นามสกุล'
      (visibleColumns.major ? 1 : 0) +
      (visibleColumns.status ? 1 : 0) +
      (visibleColumns.signature ? 1 : 0)
    );
  }, [visibleColumns]);

  const toggleColumn = (key: keyof typeof visibleColumns) => {
    setVisibleColumns((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const hasHiddenColumns = useMemo(() => {
    return Object.values(visibleColumns).some((v) => !v);
  }, [visibleColumns]);

  const resetAllColumns = () => {
    setVisibleColumns({
      seatNumber: true,
      groupSpecificCode: true,
      studentCode: true,
      major: true,
      status: true,
      signature: true,
    });
  };

  // Document Language: AUTO (matches program of group), TH, or EN
  const [docLanguage, setDocLanguage] = useState<'AUTO' | 'TH' | 'EN'>('AUTO');

  // Helper to determine if a group should be displayed in English
  const isGroupEnglish = (group: {
    groupId: string;
    groupNumber?: number;
    groupName: string;
    registrations: EventRegistration[];
  }) => {
    if (docLanguage === 'EN') return true;
    if (docLanguage === 'TH') return false;
    // AUTO mode:
    const gNum = group.groupNumber || parseInt(group.groupId, 10);
    const inGroup = group.registrations;
    if (inGroup.length > 0) {
      const englishCount = inGroup.filter((r) => {
        const pt = String(r.programType || '').toUpperCase();
        if (pt === 'ENGLISH' || pt === 'INTER' || pt.includes('ENG') || pt.includes('INTER')) return true;
        if (r.groupSpecificCode && (/^[A-Z]?\d*E/i.test(r.groupSpecificCode) || /^I/i.test(r.groupSpecificCode))) return true;
        const m = String(r.major || '').toLowerCase();
        if (m.includes('buddhist studies') || m.includes('english') || m.includes('international') || m.includes('inter')) return true;
        const name = String(r.studentName || '').trim();
        if (name && !/[\u0E00-\u0E7F]/.test(name) && /[a-zA-Z]/.test(name)) return true;
        return false;
      }).length;
      return englishCount >= inGroup.length / 2;
    }
    return gNum !== undefined && gNum >= 4 && gNum <= 12;
  };

  const getEnglishStatusLabel = (category: ParticipantStatusCategory) => {
    switch (category) {
      case 'MONK': return 'Monk';
      case 'BHIKKHUNI': return 'Bhikkhuni';
      case 'SAMANERA': return 'Novice';
      case 'MAECHI': return 'Maechi';
      case 'LAY_MALE': return 'Layman';
      case 'LAY_FEMALE': return 'Laywoman';
      default: return 'Participant';
    }
  };

  const getVenueText = (isEn: boolean) => {
    const raw = event.location || config.venueName || 'อาคารโพธิญาณมหาวิชชาลัย';
    if (!isEn) return raw;
    if (raw.includes('วิปัสสนาธุระ') || raw.includes('สมเด็จพระพุฒาจารย์')) {
      return 'Vipassana Dhura Building (Somdej Phra Buddhacarya Building), MCU';
    }
    if (raw.includes('โพธิญาณมหาวิชชาลัย')) {
      return 'Bodhinyana Mahavijjalaya Building, MCU';
    }
    return raw;
  };

  const getPeriodText = (isEn: boolean) => {
    if (!event.startDate) return '';
    if (!isEn) {
      const s = new Date(event.startDate).toLocaleDateString('th-TH');
      const e = event.endDate ? ` - ${new Date(event.endDate).toLocaleDateString('th-TH')}` : '';
      return `${s}${e}`;
    } else {
      const dStart = new Date(event.startDate);
      const s = dStart.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
      if (!event.endDate) return s;
      const dEnd = new Date(event.endDate);
      const e = dEnd.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
      return `${s} - ${e}`;
    }
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  // Automatically adjust orientation when print mode changes
  const handleSelectMode = (mode: PrintMode) => {
    setPrintMode(mode);
    if (mode === 'ROSTER_TABLE' || mode === 'ROSTER_BY_GROUP') {
      setOrientation('PORTRAIT');
    } else {
      setOrientation('LANDSCAPE');
    }
  };

  // Map occupant by uppercase seat number
  const seatOccupantMap = useMemo(() => {
    const map = new Map<string, EventRegistration>();
    registrations.forEach((r) => {
      if (r.seatNumber) {
        const raw = r.seatNumber.trim().toUpperCase();
        map.set(raw, r);
        const norm = normalizeSeatCode(raw);
        if (norm) {
          map.set(norm, r);
        }
      }
    });
    return map;
  }, [registrations]);

  // Set of disabled / aisle seats
  const disabledSet = useMemo(() => {
    return new Set((config.disabledSeats || []).map((s) => s.trim().toUpperCase()));
  }, [config.disabledSeats]);

  // Overall Statistics
  const stats = useMemo(() => {
    let totalSlots = 0;
    const validGridSeats = new Set<string>();
    config.zones.forEach((z) => {
      totalSlots += z.rows * z.cols;
      for (let r = 0; r < z.rows; r++) {
        for (let c = 0; c < z.cols; c++) {
          validGridSeats.add(formatSeatCode(z, r, c).toUpperCase());
        }
      }
    });

    const activeDisabledSet = new Set(
      Array.from(disabledSet).filter((s) => validGridSeats.has(s))
    );
    const activeCapacity = totalSlots - activeDisabledSet.size;
    const assignedCount = registrations.filter((r) => Boolean(r.seatNumber)).length;
    const checkedInCount = registrations.filter((r) => Boolean(r.seatNumber && r.seatCheckinAt)).length;
    const occupiedActiveSeats = new Set<string>();

    const statusCounts: Record<ParticipantStatusCategory, number> = {
      MONK: 0,
      BHIKKHUNI: 0,
      SAMANERA: 0,
      MAECHI: 0,
      LAY_MALE: 0,
      LAY_FEMALE: 0,
      UNKNOWN: 0,
    };

    registrations.forEach((r) => {
      if (r.seatNumber) {
        const cat = detectParticipantStatus(r.studentName, r.role).category;
        statusCounts[cat] = (statusCounts[cat] || 0) + 1;
        const normSeat = normalizeSeatCode(r.seatNumber).toUpperCase();
        if (validGridSeats.has(normSeat) && !activeDisabledSet.has(normSeat)) {
          occupiedActiveSeats.add(normSeat);
        }
      }
    });

    const vacantCount = Math.max(0, activeCapacity - occupiedActiveSeats.size);

    return {
      totalSlots,
      activeCapacity,
      assignedCount,
      checkedInCount,
      vacantCount,
      disabledCount: activeDisabledSet.size,
      statusCounts,
    };
  }, [config.zones, disabledSet, registrations]);

  // Zones to display in BY_ZONE mode
  const displayedZones = useMemo(() => {
    if (printMode === 'BY_ZONE' && selectedZoneId !== 'ALL') {
      return config.zones.filter((z) => z.id === selectedZoneId);
    }
    return config.zones;
  }, [config.zones, printMode, selectedZoneId]);

  const effectiveRowsPerPage = useMemo(() => {
    if (rowsPerPageMode === 'ALL') return 0;
    if (rowsPerPageMode === 'AUTO') {
      return orientation === 'LANDSCAPE' ? 8 : 12;
    }
    return parseInt(rowsPerPageMode, 10) || 8;
  }, [rowsPerPageMode, orientation]);

  // Build paginated Zone + Side pages for BY_ZONE mode (with automatic header & side repeat on overflow)
  const zonePrintPages = useMemo<ZonePrintPageItem[]>(() => {
    const pages: ZonePrintPageItem[] = [];

    displayedZones.forEach((zone) => {
      const sections = getZoneColumnSections(zone, disabledSet);
      const canSplit = sections.hasAisle || sections.section2Cols.length > 0;

      const slices: Array<{
        sideKey: 'FULL' | 'SEC1' | 'SEC2';
        sideBadge: string;
        colRangeLabel: string;
        colIndices: number[];
      }> = [];

      if (!canSplit || sideFilter === 'FULL') {
        slices.push({
          sideKey: 'FULL',
          sideBadge: '',
          colRangeLabel: `คอลัมน์ 01 - ${zone.cols < 10 ? `0${zone.cols}` : zone.cols}`,
          colIndices: Array.from({ length: zone.cols }, (_, i) => i),
        });
      } else if (sideFilter === 'SEC1') {
        slices.push({
          sideKey: 'SEC1',
          sideBadge: 'ฝั่ง I (ฝั่งซ้าย)',
          colRangeLabel: sections.section1Label,
          colIndices: sections.section1Cols,
        });
      } else if (sideFilter === 'SEC2') {
        if (sections.section2Cols.length > 0) {
          slices.push({
            sideKey: 'SEC2',
            sideBadge: 'ฝั่ง II (ฝั่งขวา)',
            colRangeLabel: sections.section2Label,
            colIndices: sections.section2Cols,
          });
        }
      } else if (sideFilter === 'SPLIT_PAGES') {
        slices.push({
          sideKey: 'SEC1',
          sideBadge: 'ฝั่ง I (ฝั่งซ้าย)',
          colRangeLabel: sections.section1Label,
          colIndices: sections.section1Cols,
        });
        if (sections.section2Cols.length > 0) {
          slices.push({
            sideKey: 'SEC2',
            sideBadge: 'ฝั่ง II (ฝั่งขวา)',
            colRangeLabel: sections.section2Label,
            colIndices: sections.section2Cols,
          });
        }
      }

      slices.forEach((slice) => {
        let sideCapacity = 0;
        let sideOccupants = 0;
        let sideCheckedIn = 0;

        for (let r = 0; r < zone.rows; r++) {
          for (const c of slice.colIndices) {
            const code = formatSeatCode(zone, r, c).toUpperCase();
            if (!disabledSet.has(code)) {
              sideCapacity++;
              const occ = seatOccupantMap.get(code);
              if (occ) {
                sideOccupants++;
                if (occ.seatCheckinAt) sideCheckedIn++;
              }
            }
          }
        }

        const rowChunks = chunkRowIndices(zone.rows, effectiveRowsPerPage);
        rowChunks.forEach((rowIndices, pIdx) => {
          pages.push({
            pageId: `seatmap-zone-page-${zone.id}-${slice.sideKey}-p${pIdx + 1}`,
            zone,
            sideKey: slice.sideKey,
            sideBadge: slice.sideBadge,
            colRangeLabel: slice.colRangeLabel,
            colIndices: slice.colIndices,
            rowIndices,
            pageIndexInSide: pIdx,
            totalPagesInSide: rowChunks.length,
            sideCapacity,
            sideOccupants,
            sideCheckedIn,
          });
        });
      });
    });

    return pages;
  }, [displayedZones, disabledSet, sideFilter, seatOccupantMap, effectiveRowsPerPage]);

  // Sorted registrations for Roster Table view
  const sortedRegistrations = useMemo(() => {
    return [...registrations]
      .filter((r) => Boolean(r.seatNumber))
      .sort((a, b) => {
        const seatA = a.seatNumber || '';
        const seatB = b.seatNumber || '';
        return seatA.localeCompare(seatB, undefined, { numeric: true, sensitivity: 'base' });
      });
  }, [registrations]);

  // Grouped registrations for ROSTER_BY_GROUP mode
  const groupDataList = useMemo(() => {
    const groupMap = new Map<
      string,
      {
        groupId: string;
        groupNumber?: number;
        groupName: string;
        registrations: EventRegistration[];
      }
    >();

    const getGroupInfo = (r: EventRegistration) => {
      let gNum = r.groupNumber;
      if (!gNum && r.groupSpecificCode) {
        const match = r.groupSpecificCode.match(/^[A-Za-z]+0*(\d+)/);
        if (match) gNum = parseInt(match[1], 10);
      }
      const groupId = gNum !== undefined ? String(gNum) : (r.groupName || 'OTHER');

      const configAssignment = event.meditationConfig?.groupAssignments?.[groupId];
      const groupName =
        configAssignment?.groupName || (gNum ? `กลุ่มที่ ${gNum}` : r.groupName || 'ไม่ระบุกลุ่ม');

      return { groupId, gNum, groupName };
    };

    registrations.forEach((r) => {
      if (rosterGroupFilterSeated && !r.seatNumber) return;

      const { groupId, gNum, groupName } = getGroupInfo(r);
      if (!groupMap.has(groupId)) {
        groupMap.set(groupId, {
          groupId,
          groupNumber: gNum,
          groupName,
          registrations: [],
        });
      }
      groupMap.get(groupId)!.registrations.push(r);
    });

    // Sort groups in ascending order (1, 2, 3...)
    const groups = Array.from(groupMap.values()).sort((a, b) => {
      if (a.groupNumber !== undefined && b.groupNumber !== undefined) {
        return a.groupNumber - b.groupNumber;
      }
      if (a.groupNumber !== undefined) return -1;
      if (b.groupNumber !== undefined) return 1;
      return a.groupName.localeCompare(b.groupName, 'th', { numeric: true });
    });

    // Within each group, sort by groupSpecificCode (e.g. B01T01, B01T02...)
    groups.forEach((g) => {
      g.registrations.sort((a, b) => {
        const codeA = a.groupSpecificCode || '';
        const codeB = b.groupSpecificCode || '';
        if (codeA && codeB) {
          return codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });
        }
        if (codeA) return -1;
        if (codeB) return 1;
        const seatA = a.seatNumber || '';
        const seatB = b.seatNumber || '';
        if (seatA && seatB) {
          return seatA.localeCompare(seatB, undefined, { numeric: true, sensitivity: 'base' });
        }
        if (seatA) return -1;
        if (seatB) return 1;
        return (a.studentName || '').localeCompare(b.studentName || '', 'th');
      });
    });

    return groups;
  }, [registrations, rosterGroupFilterSeated, event.meditationConfig?.groupAssignments]);

  // Displayed groups for ROSTER_BY_GROUP mode
  const displayedGroupRosters = useMemo(() => {
    if (printMode === 'ROSTER_BY_GROUP' && selectedGroupId !== 'ALL') {
      return groupDataList.filter((g) => g.groupId === selectedGroupId);
    }
    return groupDataList;
  }, [groupDataList, printMode, selectedGroupId]);

  // Helper to get effective advisor name for a group
  const getEffectiveAdvisor = (groupId: string, groupNumber?: number) => {
    const assignment = event.meditationConfig?.groupAssignments?.[groupId];
    let defaultAdvisor = '';
    if (assignment?.advisors && assignment.advisors.length > 0) {
      defaultAdvisor = assignment.advisors.join(' / ');
    } else {
      const legacyGroups = event.meditationConfig?.groups;
      if (Array.isArray(legacyGroups)) {
        const lg = legacyGroups.find(
          (g) => g.groupNumber === groupNumber || String(g.id) === groupId
        );
        if (lg?.advisors && lg.advisors.length > 0) defaultAdvisor = lg.advisors.join(' / ');
        else if (lg?.advisorName) defaultAdvisor = lg.advisorName;
        else if (lg?.advisor) defaultAdvisor = lg.advisor;
      }
    }
    const override = groupAdvisorOverrides[groupId];
    const effectiveAdvisor = override !== undefined ? override : defaultAdvisor;
    return { defaultAdvisor, effectiveAdvisor };
  };

  const handleTriggerPrint = () => {
    setIsPrinting(true);
    setTimeout(() => {
      window.print();
      setIsPrinting(false);
    }, 250);
  };

  // Export to PNG Image
  const handleSaveToPng = async () => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    setPngProgress('เตรียมบันทึกรูปภาพ...');

    try {
      const cleanEventTitle = event.title.replace(/[\/\\:*?"<>|]/g, '_').slice(0, 40);
      const today = new Date().toISOString().slice(0, 10);

      const captureAndDownload = async (el: HTMLElement, filename: string) => {
        const origBorder = el.style.border;
        const origShadow = el.style.boxShadow;
        const origRadius = el.style.borderRadius;
        el.style.border = 'none';
        el.style.boxShadow = 'none';
        el.style.borderRadius = '0';

        let canvas: HTMLCanvasElement;
        try {
          canvas = await captureElementToCanvas(el, {
            scale: 2,
            backgroundColor: '#ffffff',
          });
        } finally {
          el.style.border = origBorder;
          el.style.boxShadow = origShadow;
          el.style.borderRadius = origRadius;
        }

        const imgData = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = imgData;
        link.download = filename;
        link.click();
      };

      if (printMode === 'ALL_ZONES_OVERVIEW') {
        const el = document.getElementById('seatmap-all-zones-view');
        if (!el) throw new Error('ไม่พบองค์ประกอบผังที่นั่งรวม');
        setPngProgress('กำลังบันทึกภาพผังรวมทุกโซน...');
        await captureAndDownload(el, `ผังที่นั่งรวมทุกโซน_${cleanEventTitle}_${today}.png`);
      } else if (printMode === 'BY_ZONE') {
        const pagesToExport = zonePrintPages;
        for (let i = 0; i < pagesToExport.length; i++) {
          const pg = pagesToExport[i];
          const sideSuffix =
            pg.sideKey === 'SEC1' ? '_ฝั่งI' : pg.sideKey === 'SEC2' ? '_ฝั่งII' : '';
          const pageSuffix = pg.totalPagesInSide > 1 ? `_หน้า${pg.pageIndexInSide + 1}` : '';
          setPngProgress(
            `กำลังบันทึกภาพ ${pg.zone.name}${pg.sideBadge ? ` (${pg.sideBadge})` : ''}${
              pg.totalPagesInSide > 1 ? ` หน้า ${pg.pageIndexInSide + 1}/${pg.totalPagesInSide}` : ''
            } (${i + 1}/${pagesToExport.length})...`
          );
          const el = document.getElementById(pg.pageId);
          if (el) {
            await captureAndDownload(
              el,
              `ผังที่นั่ง_${pg.zone.name.replace(/[\/\\:*?"<>|\s]/g, '_')}${sideSuffix}${pageSuffix}_${today}.png`
            );
            if (pagesToExport.length > 1) {
              await new Promise((r) => setTimeout(r, 400));
            }
          }
        }
      } else if (printMode === 'ROSTER_TABLE') {
        const el = document.getElementById('seatmap-roster-table-view');
        if (!el) throw new Error('ไม่พบองค์ประกอบตารางรายชื่อ');
        setPngProgress('กำลังบันทึกภาพบัญชีรายชื่อ...');
        await captureAndDownload(el, `บัญชีรายชื่อเรียงตามที่นั่ง_${cleanEventTitle}_${today}.png`);
      } else if (printMode === 'ROSTER_BY_GROUP') {
        const groupsToExport = displayedGroupRosters;
        for (let i = 0; i < groupsToExport.length; i++) {
          const g = groupsToExport[i];
          setPngProgress(`กำลังบันทึกภาพ ${g.groupName} (${i + 1}/${groupsToExport.length})...`);
          const el = document.getElementById(`seatmap-group-page-${g.groupId}`);
          if (el) {
            await captureAndDownload(
              el,
              `บัญชีรายชื่อ_${g.groupName.replace(/[\/\\:*?"<>|\s]/g, '_')}_${cleanEventTitle}_${today}.png`
            );
            if (groupsToExport.length > 1) {
              await new Promise((r) => setTimeout(r, 400));
            }
          }
        }
      }
    } catch (err: unknown) {
      console.error('Save to PNG failed:', err);
      alert(getErrorMessage(err) || 'บันทึกรูปภาพ PNG ไม่สำเร็จ');
    } finally {
      setIsExportingPng(false);
      setPngProgress(null);
    }
  };

  if (!isOpen || !mounted) return null;

  const printDateStr = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return createPortal(
    <div
      id="vipassana-seatmap-portal-root"
      className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static print:inset-auto print:z-auto"
    >
      {/* Dynamic Print Styles for A4 Paper formatting */}
      <style>{`
        @media print {
          @page {
            size: ${orientation === 'LANDSCAPE' ? 'A4 landscape' : 'A4 portrait'};
            margin: 6mm 6mm;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            height: auto !important;
            min-height: 100% !important;
            overflow: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > *:not(#vipassana-seatmap-portal-root) {
            display: none !important;
            visibility: hidden !important;
          }
          #vipassana-seatmap-portal-root {
            display: block !important;
            position: static !important;
            width: 100% !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            visibility: visible !important;
          }
          #vipassana-seatmap-portal-root * {
            visibility: visible !important;
          }
          #vipassana-seatmap-portal-root > div {
            display: block !important;
            position: static !important;
            width: 100% !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
            max-height: none !important;
            max-width: none !important;
            border: none !important;
            box-shadow: none !important;
          }
          .no-print, .print\\:hidden {
            display: none !important;
          }
          #vipassana-seatmap-print-wrapper {
            position: static !important;
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            overflow: visible !important;
          }
          .zone-page-break {
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: ${rowsPerPageMode === 'ALL' ? 'auto' : 'avoid'} !important;
            break-inside: ${rowsPerPageMode === 'ALL' ? 'auto' : 'avoid'} !important;
          }
          .zone-page-break:last-of-type,
          .zone-page-break:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          .group-roster-page {
            page-break-after: always !important;
            break-after: page !important;
            page-break-inside: auto !important;
            break-inside: auto !important;
            height: auto !important;
            min-height: 0 !important;
          }
          .group-roster-page:last-of-type,
          .group-roster-page:last-child {
            page-break-after: auto !important;
            break-after: auto !important;
          }
          table {
            page-break-inside: auto !important;
            break-inside: auto !important;
          }
          thead {
            display: table-header-group !important;
          }
          tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Main Dialog Window */}
      <div className="bg-slate-100 rounded-2xl w-full max-w-7xl max-h-[96vh] flex flex-col shadow-2xl border border-slate-300 overflow-hidden print:max-h-none print:w-full print:rounded-none print:border-none print:shadow-none print:bg-white print:overflow-visible">
        {/* TOP TOOLBAR & CONTROLS (Hidden during print) */}
        <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0 no-print">
          {/* Title & Modes */}
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-100 text-blue-700">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-2">
                <span>พิมพ์ผังที่นั่ง & ตารางตรวจเช็ค A4</span>
                <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                  รองรับ A4 สองรูปแบบ
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                เลือกรูปแบบการพิมพ์ที่ต้องการ: แบบรวมทุกโซนใน 1 หน้า หรือ แยกโซนละ 1 หน้า A4
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            {/* Save to PNG Button */}
            <button
              type="button"
              onClick={handleSaveToPng}
              disabled={isExportingPng || isPrinting}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
              title="บันทึกผังที่นั่งหรือตารางเป็นรูปภาพ PNG ความละเอียดสูง"
            >
              {isExportingPng ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-200" />
                  <span>{pngProgress || 'กำลังบันทึก PNG...'}</span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4 text-emerald-200" />
                  <span>บันทึกเป็นรูปภาพ (Save to PNG)</span>
                </>
              )}
            </button>

            {/* Print Button */}
            <button
              type="button"
              onClick={handleTriggerPrint}
              disabled={isPrinting || isExportingPng}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              <Printer className="w-4 h-4 text-blue-200" />
              <span>พิมพ์ออกเครื่องพิมพ์ / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PRINT CONFIG BAR (Hidden during print) */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0 no-print">
          {/* Format Selection Tabs */}
          <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
            <button
              type="button"
              onClick={() => handleSelectMode('ALL_ZONES_OVERVIEW')}
              className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
                printMode === 'ALL_ZONES_OVERVIEW'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>1. ภาพรวมทุกโซน (1 หน้า A4)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectMode('BY_ZONE')}
              className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
                printMode === 'BY_ZONE'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>2. ตารางแยกตามโซน (โซนละหน้า A4)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectMode('ROSTER_TABLE')}
              className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
                printMode === 'ROSTER_TABLE'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>3. บัญชีรายชื่อเรียงตามที่นั่ง</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectMode('ROSTER_BY_GROUP')}
              className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 cursor-pointer ${
                printMode === 'ROSTER_BY_GROUP'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>4. บัญชีรายชื่อนิสิตเข้าร่วมแบบรายวัน</span>
            </button>
          </div>

          {/* Sub-options for ALL_ZONES_OVERVIEW & BY_ZONE: Left/Right Side Switcher + Rows/Page */}
          {(printMode === 'ALL_ZONES_OVERVIEW' || printMode === 'BY_ZONE') && (
            <div className="flex flex-wrap items-center gap-2">
              {printMode === 'BY_ZONE' && (
                <div className="flex items-center gap-2 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
                  <span className="font-bold text-slate-600">โซนที่พิมพ์:</span>
                  <select
                    value={selectedZoneId}
                    onChange={(e) => setSelectedZoneId(e.target.value)}
                    className="bg-transparent font-medium text-slate-800 focus:outline-hidden cursor-pointer"
                  >
                    <option value="ALL">พิมพ์ทุกโซน (แยกหน้าละ 1 โซนอัตโนมัติ)</option>
                    {config.zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        เฉพาะ {z.name} ({z.rows * z.cols} ที่)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Left/Right Side Selector (matching SeatMapCanvas view switcher) */}
              <div
                className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs"
                title="เลือกพิมพ์ผังรวมเต็ม หรือแยกพิมพ์เฉพาะฝั่งซ้าย (ฝั่ง I) / ฝั่งขวา (ฝั่ง II)"
              >
                <button
                  type="button"
                  onClick={() => setSideFilter('FULL')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    sideFilter === 'FULL'
                      ? 'bg-orange-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100 border border-slate-200/80'
                  }`}
                >
                  🏛️ ผังรวม (เต็ม)
                </button>
                <button
                  type="button"
                  onClick={() => setSideFilter('SEC1')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    sideFilter === 'SEC1'
                      ? 'bg-orange-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100 border border-slate-200/80'
                  }`}
                >
                  👈 เฉพาะฝั่ง I
                </button>
                <button
                  type="button"
                  onClick={() => setSideFilter('SEC2')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    sideFilter === 'SEC2'
                      ? 'bg-orange-600 text-white shadow-2xs'
                      : 'text-slate-700 hover:bg-slate-100 border border-slate-200/80'
                  }`}
                >
                  👉 เฉพาะฝั่ง II
                </button>
                {printMode === 'BY_ZONE' && (
                  <button
                    type="button"
                    onClick={() => setSideFilter('SPLIT_PAGES')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      sideFilter === 'SPLIT_PAGES'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-blue-700 bg-blue-50/70 hover:bg-blue-100 border border-blue-200/80'
                    }`}
                    title="พิมพ์แยกฝั่ง I และฝั่ง II ออกคนละหน้า A4 โดยอัตโนมัติ"
                  >
                    📑 แยกฝั่ง I+II (คนละหน้า)
                  </button>
                )}
              </div>

              {printMode === 'BY_ZONE' && (
                <div
                  className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs"
                  title="หากจำนวนแถวเกิน 1 หน้า A4 ระบบจะแบ่งหน้าและขึ้นหัวแถว+ชื่อฝั่งให้ใหม่ในหน้าถัดไปอัตโนมัติ"
                >
                  <span className="font-bold text-slate-600">แบ่งแถว/หน้า:</span>
                  <select
                    value={rowsPerPageMode}
                    onChange={(e) => setRowsPerPageMode(e.target.value as RowsPerPageOption)}
                    className="bg-transparent font-bold text-blue-800 focus:outline-hidden cursor-pointer"
                  >
                    <option value="AUTO">
                      อัตโนมัติ ({orientation === 'LANDSCAPE' ? '8' : '12'} แถว/หน้า)
                    </option>
                    <option value="6">6 แถว/หน้า</option>
                    <option value="8">8 แถว/หน้า</option>
                    <option value="10">10 แถว/หน้า</option>
                    <option value="12">12 แถว/หน้า</option>
                    <option value="15">15 แถว/หน้า</option>
                    <option value="ALL">ทั้งหมด (ขึ้นหัวแถวอัตโนมัติเมื่อล้นหน้า)</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Sub-options for ROSTER_BY_GROUP mode */}
          {printMode === 'ROSTER_BY_GROUP' && (
            <div className="flex flex-wrap items-center gap-2">
              {/* Group selector */}
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
                <span className="font-bold text-slate-600">กลุ่มที่พิมพ์:</span>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="bg-transparent font-medium text-slate-800 focus:outline-hidden cursor-pointer"
                >
                  <option value="ALL">พิมพ์ทุกกลุ่ม (แยกหน้าละกลุ่มอัตโนมัติ)</option>
                  {groupDataList.map((g) => (
                    <option key={g.groupId} value={g.groupId}>
                      เฉพาะ {g.groupName} ({g.registrations.length} คน)
                    </option>
                  ))}
                </select>
              </div>

              {/* Custom date input with quick actions */}
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span className="font-bold text-slate-600">วันที่ในเอกสาร:</span>
                <input
                  type="text"
                  value={customRosterDate}
                  onChange={(e) => setCustomRosterDate(e.target.value)}
                  placeholder="วันที่.......เดือน .................... พ.ศ. ........"
                  className="bg-transparent text-xs text-slate-800 border-b border-slate-300 focus:border-blue-500 focus:outline-hidden px-1 py-0.5 w-56"
                  title="ระบุวันที่ เดือน ปี ที่ต้องการพิมพ์ในเอกสาร"
                />
                <button
                  type="button"
                  onClick={() => {
                    const today = new Date();
                    const thDay = today.getDate();
                    const thMonth = today.toLocaleDateString('th-TH', { month: 'long' });
                    const thYear = today.toLocaleDateString('th-TH', { year: 'numeric' });
                    setCustomRosterDate(`วันที่ ${thDay} เดือน ${thMonth} พ.ศ. ${thYear}`);
                  }}
                  className="text-[11px] text-blue-600 hover:text-blue-800 font-medium px-1 cursor-pointer"
                  title="ใส่วันที่ปัจจุบัน"
                >
                  ใส่วันนี้
                </button>
                <button
                  type="button"
                  onClick={() => setCustomRosterDate('วันที่.......เดือน .................... พ.ศ. ........')}
                  className="text-[11px] text-slate-400 hover:text-slate-600 font-medium px-1 cursor-pointer flex items-center gap-0.5"
                  title="รีเซ็ตเป็นจุดไข่ปลา"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>รีเซ็ต</span>
                </button>
              </div>

              {/* Filter seated only vs all */}
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-xl border border-slate-200 shadow-2xs">
                <span className="font-bold text-slate-600">แสดง:</span>
                <select
                  value={rosterGroupFilterSeated ? 'SEATED_ONLY' : 'ALL'}
                  onChange={(e) => setRosterGroupFilterSeated(e.target.value === 'SEATED_ONLY')}
                  className="bg-transparent font-medium text-slate-800 focus:outline-hidden cursor-pointer"
                >
                  <option value="ALL">ทุกคนในกลุ่ม</option>
                  <option value="SEATED_ONLY">เฉพาะผู้มีที่นั่งแล้ว</option>
                </select>
              </div>
            </div>
          )}

          {/* Display & Styling Options */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Column Selector for ROSTER_TABLE & ROSTER_BY_GROUP */}
            {(printMode === 'ROSTER_TABLE' || printMode === 'ROSTER_BY_GROUP') && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowColumnDropdown(!showColumnDropdown)}
                  className={`px-2.5 py-1 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-2xs ${
                    hasHiddenColumns
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                  title="เลือกเปิด/ปิดคอลัมน์ที่ไม่ต้องการ เพื่อให้ตารางพอดีกับหน้ากระดาษแนวตั้ง"
                >
                  <Columns3 className="w-3.5 h-3.5 text-blue-600" />
                  <span>เปิด/ปิดคอลัมน์ ({visibleColCount}/8)</span>
                  {hasHiddenColumns && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  )}
                  <ChevronDown className="w-3 h-3 text-slate-400" />
                </button>

                {showColumnDropdown && (
                  <>
                    {/* Invisible backdrop to close dropdown when clicking outside */}
                    <div
                      className="fixed inset-0 z-40 cursor-default"
                      onClick={() => setShowColumnDropdown(false)}
                    />

                    {/* Popover positioned to the LEFT (left-0), completely inside screen */}
                    <div
                      className="absolute left-0 top-full mt-1.5 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 p-3 z-50 text-xs flex flex-col gap-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Header */}
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2 font-bold text-slate-800">
                        <span className="flex items-center gap-1.5 text-slate-900 font-bold">
                          <Columns3 className="w-4 h-4 text-blue-600" />
                          <span>เลือกคอลัมน์ที่ต้องการแสดง</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowColumnDropdown(false)}
                          className="w-6 h-6 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer font-bold transition"
                          title="ปิด"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-500 leading-snug">
                        ติ๊กเลือกคอลัมน์ที่ต้องการแสดงในตาราง หากตารางล้นหน้าแนวตั้ง สามารถซ่อนบางคอลัมน์ได้
                      </p>

                      {/* Options List */}
                      <div className="space-y-1 bg-slate-50/70 p-1.5 rounded-lg border border-slate-100">
                        <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                          <span className="font-medium text-slate-700">1. เลขที่นั่ง</span>
                          <input
                            type="checkbox"
                            checked={visibleColumns.seatNumber}
                            onChange={() => toggleColumn('seatNumber')}
                            className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                          <span className="font-medium text-slate-700">2. รหัสกลุ่ม (เช่น B01T01)</span>
                          <input
                            type="checkbox"
                            checked={visibleColumns.groupSpecificCode}
                            onChange={() => toggleColumn('groupSpecificCode')}
                            className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                          <span className="font-medium text-slate-700">3. รหัสนิสิต</span>
                          <input
                            type="checkbox"
                            checked={visibleColumns.studentCode}
                            onChange={() => toggleColumn('studentCode')}
                            className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                          <span className="font-medium text-slate-700">4. สาขาวิชา / ชั้นปี</span>
                          <input
                            type="checkbox"
                            checked={visibleColumns.major}
                            onChange={() => toggleColumn('major')}
                            className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                          <span className="font-medium text-slate-700">5. สถานะ (พระภิกษุ/ฆราวาส)</span>
                          <input
                            type="checkbox"
                            checked={visibleColumns.status}
                            onChange={() => toggleColumn('status')}
                            className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                          />
                        </label>
                        <label className="flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-white hover:shadow-2xs cursor-pointer transition select-none">
                          <span className="font-medium text-slate-700">6. ลายมือชื่อ / เช็คอิน</span>
                          <input
                            type="checkbox"
                            checked={visibleColumns.signature}
                            onChange={() => toggleColumn('signature')}
                            className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                          />
                        </label>
                      </div>

                      {/* Preset Action Buttons */}
                      <div className="border-t border-slate-100 pt-2 flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={resetAllColumns}
                          className="px-2.5 py-1 rounded-md text-blue-700 hover:bg-blue-50 font-bold cursor-pointer transition"
                        >
                          แสดงทั้งหมด
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVisibleColumns({
                              seatNumber: true,
                              groupSpecificCode: true,
                              studentCode: false,
                              major: false,
                              status: true,
                              signature: true,
                            });
                          }}
                          className="px-2.5 py-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold cursor-pointer transition shadow-2xs"
                          title="ซ่อนรหัสนิสิตและสาขาวิชาเพื่อให้ตารางกระชับพอดีแนวตั้ง"
                        >
                          กะทัดรัดแนวตั้ง
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Show Names */}
            {printMode !== 'ROSTER_TABLE' && printMode !== 'ROSTER_BY_GROUP' && (
              <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={showNames}
                  onChange={(e) => setShowNames(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>แสดงชื่อผู้เข้าที่นั่ง</span>
              </label>
            )}

            {/* Show Group Code */}
            {printMode !== 'ROSTER_TABLE' && printMode !== 'ROSTER_BY_GROUP' && (
              <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={showGroupCode}
                  onChange={(e) => setShowGroupCode(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>แสดงรหัสกลุ่ม</span>
              </label>
            )}

            {/* Show Student Code */}
            {printMode !== 'ROSTER_TABLE' && printMode !== 'ROSTER_BY_GROUP' && (
              <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={showStudentCode}
                  onChange={(e) => setShowStudentCode(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>แสดงรหัสนิสิต</span>
              </label>
            )}

            {/* Show Major (Hidden by default in BY_ZONE so full student code fits cleanly) */}
            {printMode === 'BY_ZONE' && (
              <label className="flex items-center gap-1.5 cursor-pointer select-none text-slate-700">
                <input
                  type="checkbox"
                  checked={showMajor}
                  onChange={(e) => setShowMajor(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>แสดงสาขาวิชา</span>
              </label>
            )}

            {/* Document Language Selector (ROSTER_TABLE & ROSTER_BY_GROUP) */}
            {(printMode === 'ROSTER_TABLE' || printMode === 'ROSTER_BY_GROUP') && (
              <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 shadow-2xs">
                <span className="text-[11px] font-bold text-slate-500 pl-1.5 pr-0.5">ภาษา:</span>
                <button
                  type="button"
                  onClick={() => setDocLanguage('AUTO')}
                  className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                    docLanguage === 'AUTO' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="ตรวจจับภาษาอัตโนมัติตามหลักสูตร (กลุ่มไทยแสดงภาษาไทย, กลุ่ม English แสดงภาษาอังกฤษ)"
                >
                  อัตโนมัติ
                </button>
                <button
                  type="button"
                  onClick={() => setDocLanguage('TH')}
                  className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                    docLanguage === 'TH' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="แสดงเป็นภาษาไทยทุกกลุ่ม"
                >
                  ไทย
                </button>
                <button
                  type="button"
                  onClick={() => setDocLanguage('EN')}
                  className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                    docLanguage === 'EN' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="แสดงเป็นภาษาอังกฤษทุกกลุ่ม"
                >
                  English
                </button>
              </div>
            )}

            {/* Color vs Ink Saver */}
            <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setColorMode('COLOR')}
                className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                  colorMode === 'COLOR' ? 'bg-amber-100 text-amber-900' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                สีสมบูรณ์
              </button>
              <button
                type="button"
                onClick={() => setColorMode('INK_SAVER')}
                className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                  colorMode === 'INK_SAVER' ? 'bg-slate-800 text-white' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                ขาวดำประหยัดหมึก
              </button>
            </div>

            {/* Orientation Toggle */}
            <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setOrientation('LANDSCAPE')}
                className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                  orientation === 'LANDSCAPE' ? 'bg-blue-100 text-blue-900' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                แนวนอน
              </button>
              <button
                type="button"
                onClick={() => setOrientation('PORTRAIT')}
                className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition ${
                  orientation === 'PORTRAIT' ? 'bg-blue-100 text-blue-900' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                แนวตั้ง
              </button>
            </div>
          </div>
        </div>

        {/* PRINT PREVIEW SCROLL CONTAINER */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 bg-slate-200/70 flex justify-center print:p-0 print:bg-white print:overflow-visible">
          {/* WRAPPER ELEMENT TARGETED BY PRINT CSS */}
          <div
            id="vipassana-seatmap-print-wrapper"
            className={`w-full flex flex-col gap-8 print:max-w-none print:w-full print:gap-0 transition-all duration-200 ${
              orientation === 'PORTRAIT' ? 'max-w-[850px]' : 'max-w-[1100px]'
            }`}
          >
            {/* ========================================================================= */}
            {/* MODE 1: ALL ZONES OVERVIEW (1 A4 PAGE)                                   */}
            {/* ========================================================================= */}
            {printMode === 'ALL_ZONES_OVERVIEW' && (
              <div
                id="seatmap-all-zones-view"
                className="bg-white border border-slate-300 p-6 sm:p-8 rounded-xl shadow-md text-slate-900 flex flex-col gap-4 print:border-none print:shadow-none print:p-0 print:rounded-none"
              >
                {/* Document Header */}
                <div className="border-b-2 border-slate-800 pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
                    </div>
                    <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                      ผังที่นั่งรวมโครงการปฏิบัติวิปัสสนากัมมัฏฐาน (Seating Master Plan - All Zones)
                    </h1>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1 mt-0.5">
                      <span className="font-bold text-slate-800">{event.title}</span>
                      <span>• สถานที่: {event.location || config.venueName || 'อาคารโพธิญาณมหาวิชชาลัย'}</span>
                      {event.startDate && (
                        <span>
                          • วันที่: {new Date(event.startDate).toLocaleDateString('th-TH')}
                          {event.endDate && ` - ${new Date(event.endDate).toLocaleDateString('th-TH')}`}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Summary Stats Box */}
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-lg p-2 text-center text-xs shrink-0">
                    <div className="px-2">
                      <div className="font-extrabold text-slate-800">{stats.activeCapacity}</div>
                      <div className="text-[10px] text-slate-500">ความจุรวม</div>
                    </div>
                    <div className="w-px h-6 bg-slate-300" />
                    <div className="px-2">
                      <div className="font-extrabold text-blue-700">{stats.assignedCount}</div>
                      <div className="text-[10px] text-slate-500">จัดแล้ว</div>
                    </div>
                    <div className="w-px h-6 bg-slate-300" />
                    <div className="px-2">
                      <div className="font-extrabold text-emerald-700">{stats.checkedInCount}</div>
                      <div className="text-[10px] text-slate-500">เข้าที่นั่ง</div>
                    </div>
                    <div className="w-px h-6 bg-slate-300" />
                    <div className="px-2">
                      <div className="font-extrabold text-amber-700">{stats.vacantCount}</div>
                      <div className="text-[10px] text-slate-500">ที่ว่าง</div>
                    </div>
                  </div>
                </div>

                {/* Stage Front Banner */}
                <div className="w-full py-1.5 px-4 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 border border-amber-600 rounded-lg text-slate-950 font-black text-center text-xs tracking-wider shadow-2xs">
                  ▲ ด้านหน้าหอประชุม / แท่นบรรยาย / พระวิปัสสนาจารย์ (STAGE FRONT) ▲
                </div>

                {/* Grid of all zones */}
                <div className="flex flex-col gap-6">
                  {config.zones.map((zone) => {
                    const sections = getZoneColumnSections(zone, disabledSet);
                    const canSplit = sections.hasAisle || sections.section2Cols.length > 0;
                    const activeCols =
                      canSplit && sideFilter === 'SEC1'
                        ? sections.section1Cols
                        : canSplit && sideFilter === 'SEC2'
                        ? sections.section2Cols
                        : Array.from({ length: zone.cols }, (_, i) => i);
                    const activeSideLabel =
                      canSplit && sideFilter === 'SEC1'
                        ? `👈 ฝั่ง I (ฝั่งซ้าย) • ${sections.section1Label}`
                        : canSplit && sideFilter === 'SEC2'
                        ? `👉 ฝั่ง II (ฝั่งขวา) • ${sections.section2Label}`
                        : '';
                    if (activeCols.length === 0) return null;

                    return (
                      <div
                        key={zone.id}
                        className="border border-slate-300 rounded-lg p-3 bg-slate-50/50 flex flex-col gap-2"
                      >
                        {/* Zone Subhead */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                          <div className="font-extrabold text-xs sm:text-sm text-slate-800 flex flex-wrap items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                            <span>{zone.name}</span>
                            {activeSideLabel && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-900 border border-orange-300">
                                {activeSideLabel}
                              </span>
                            )}
                            <span className="text-xs font-normal text-slate-500">
                              ({zone.rows} แถว × {activeCols.length} คอลัมน์ = {zone.rows * activeCols.length} ที่นั่ง)
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500">{zone.description || ''}</span>
                        </div>

                        {/* Column Numbers Header */}
                        <div className="flex items-center gap-1">
                          <div className="w-5 text-center text-[9px] font-bold text-slate-400">แถว</div>
                          <div
                            className="grid gap-1 flex-1"
                            style={{ gridTemplateColumns: `repeat(${activeCols.length}, minmax(0, 1fr))` }}
                          >
                            {activeCols.map((c) => (
                              <div
                                key={c}
                                className="text-center text-[9px] font-bold text-slate-400 py-0.5 bg-slate-100 rounded-xs"
                              >
                                {c + 1 < 10 ? `0${c + 1}` : c + 1}
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Seat Rows Matrix */}
                        <div className="flex flex-col gap-1">
                          {Array.from({ length: zone.rows }, (_, r) => {
                            const rowChar = formatRowLabel(zone, r);
                            return (
                              <div key={r} className="flex items-center gap-1">
                                <div className="w-5 text-center text-[10px] font-black text-slate-600 bg-slate-200/80 rounded-xs py-0.5">
                                  {rowChar}
                                </div>
                                <div
                                  className="grid gap-1 flex-1"
                                  style={{ gridTemplateColumns: `repeat(${activeCols.length}, minmax(0, 1fr))` }}
                                >
                                  {activeCols.map((c) => {
                                    const seatCode = formatSeatCode(zone, r, c);
                                    const isDisabled = disabledSet.has(seatCode.toUpperCase());
                                    const occupant = seatOccupantMap.get(seatCode.toUpperCase());
                                    const isCheckedIn = Boolean(occupant?.seatCheckinAt);
                                    const overviewCellHeightClass =
                                      showNames && showGroupCode && showStudentCode
                                        ? 'min-h-12 sm:min-h-[3.25rem]'
                                        : 'h-9 sm:h-11';

                                    if (isDisabled) {
                                      return (
                                        <div
                                          key={c}
                                          className={`${overviewCellHeightClass} rounded-xs bg-slate-200/60 border border-slate-300 flex items-center justify-center text-[8px] text-slate-400 font-bold`}
                                          title="ทางเดิน / เสา"
                                        >
                                          —
                                        </div>
                                      );
                                    }

                                    const cat = occupant
                                      ? detectParticipantStatus(occupant.studentName, occupant.role).category
                                      : null;
                                    const theme = cat ? STATUS_THEMES[cat] : null;

                                    let bgStyle = 'bg-white border-slate-300 text-slate-800';
                                    if (colorMode === 'COLOR' && occupant && theme) {
                                      bgStyle = `${theme.bgClass} ${theme.textClass} ${theme.borderClass}`;
                                    } else if (colorMode === 'INK_SAVER' && occupant) {
                                      bgStyle = 'bg-slate-100 border-slate-400 text-slate-900 font-bold';
                                    }

                                    return (
                                      <div
                                        key={c}
                                        className={`${overviewCellHeightClass} p-0.5 rounded-xs border text-center flex flex-col justify-between overflow-hidden relative ${bgStyle}`}
                                      >
                                        {/* Seat Code Header */}
                                        <div className="text-[9px] font-black leading-none flex items-center justify-between px-0.5">
                                          <span>{seatCode}</span>
                                          {isCheckedIn && (
                                            <span className="text-[8px] font-extrabold text-emerald-800 bg-white/90 px-0.5 rounded-xs">
                                              ✓
                                            </span>
                                          )}
                                        </div>

                                        {/* Occupant Detail */}
                                        {occupant ? (
                                          <div className="flex-1 flex flex-col justify-center leading-none overflow-hidden my-0.5">
                                            {showGroupCode &&
                                              (occupant.groupSpecificCode || occupant.groupNumber) && (
                                                <div className="text-[8px] font-black truncate opacity-90">
                                                  {occupant.groupSpecificCode ||
                                                    `กลุ่ม ${occupant.groupNumber}`}
                                                </div>
                                              )}
                                            {showStudentCode && occupant.studentCode && (
                                              <div className="text-[7px] sm:text-[7.5px] font-mono font-bold tracking-tighter truncate opacity-85">
                                                {occupant.studentCode}
                                              </div>
                                            )}
                                            {showNames && (
                                              <div className="text-[8px] font-semibold truncate leading-tight">
                                                {occupant.studentName.replace(/^(พระมหา|พระครู|พระ|สามเณร|นาย|นางสาว|นาง)/, '')}
                                              </div>
                                            )}
                                          </div>
                                        ) : (
                                          <div className="flex-1 flex items-center justify-center text-[8px] text-slate-300 font-bold">
                                            ว่าง
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Legend & Document Footer */}
                <div className="border-t border-slate-300 pt-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] text-slate-600">
                  {/* Legend badges */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-700">สัญลักษณ์สี:</span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-amber-500 text-slate-950 font-black">
                      พระภิกษุ ({stats.statusCounts.MONK})
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-yellow-900 text-amber-100 font-extrabold">
                      ภิกษุณี/Inter ({stats.statusCounts.BHIKKHUNI})
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-orange-600 text-white font-extrabold">
                      สามเณร ({stats.statusCounts.SAMANERA})
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-amber-100 text-amber-950 font-bold border border-amber-300">
                      แม่ชี ({stats.statusCounts.MAECHI})
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-blue-600 text-white font-extrabold">
                      ฆราวาสชาย ({stats.statusCounts.LAY_MALE})
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-emerald-700 text-white font-extrabold">
                      ฆราวาสหญิง ({stats.statusCounts.LAY_FEMALE})
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-white text-slate-600 border border-slate-300">
                      ว่าง ({stats.vacantCount})
                    </span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-xs bg-slate-200 text-slate-600">
                      — ทางเดิน ({stats.disabledCount})
                    </span>
                  </div>

                  {/* Timestamp & System Credit */}
                  <div className="text-right text-slate-400 shrink-0">
                    พิมพ์เมื่อ: {printDateStr} • ระบบสารสนเทศวิปัสสนากัมมัฏฐาน คณะพุทธศาสตร์ มจร
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* MODE 2: BY ZONE (ZONE BY ZONE - WITH SIDE SPLIT & MULTI-PAGE HEADERS)     */}
            {/* ========================================================================= */}
            {printMode === 'BY_ZONE' && (
              <div className="flex flex-col gap-8 print:gap-0">
                {zonePrintPages.length === 0 ? (
                  <div className="bg-white border border-slate-300 p-10 rounded-xl text-center text-slate-500 text-sm">
                    ไม่พบฝั่งที่นั่งตามเงื่อนไขที่เลือก (โซนที่เลือกอาจไม่มีการแบ่งฝั่ง II)
                  </div>
                ) : (
                  zonePrintPages.map((pg, pageIdx) => {
                    const { zone, sideKey, sideBadge, colRangeLabel, colIndices, rowIndices } = pg;
                    const firstRowChar = formatRowLabel(zone, rowIndices[0] ?? 0);
                    const lastRowChar = formatRowLabel(zone, rowIndices[rowIndices.length - 1] ?? 0);
                    const isContinuedPage = pg.pageIndexInSide > 0;
                    const isLastPageOfSide = pg.pageIndexInSide === pg.totalPagesInSide - 1;
                    const sideTitleFull = sideBadge
                      ? `${sideKey === 'SEC1' ? '👈' : '👉'} ${sideBadge} (${colRangeLabel})`
                      : colRangeLabel;

                    return (
                      <div
                        key={pg.pageId}
                        id={pg.pageId}
                        className={`zone-page-break bg-white border border-slate-300 p-5 sm:p-7 rounded-xl shadow-md text-slate-900 flex flex-col justify-between ${
                          rowsPerPageMode === 'ALL' ? '' : 'min-h-[90vh] print:min-h-[98vh]'
                        } print:border-none print:shadow-none print:p-0 print:rounded-none`}
                      >
                        {/* Top Header (Repeated on EVERY continued page with Zone + Side + Row Range) */}
                        <div className="flex flex-col gap-2.5">
                          <div className="border-b-2 border-slate-800 pb-2.5 flex items-start justify-between gap-3">
                            <div>
                              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
                              </div>
                              <h2 className="text-base sm:text-xl font-black text-slate-900 tracking-tight flex flex-wrap items-center gap-2">
                                <span>ผังที่นั่ง: {zone.name}</span>
                                {sideBadge && (
                                  <span
                                    className={`text-xs font-black px-2.5 py-0.5 rounded-full border ${
                                      sideKey === 'SEC1'
                                        ? 'bg-orange-100 text-orange-900 border-orange-300'
                                        : 'bg-indigo-100 text-indigo-900 border-indigo-300'
                                    }`}
                                  >
                                    {sideTitleFull}
                                  </span>
                                )}
                                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                                  {zone.description || 'ผังประจำโซน'}
                                </span>
                                {pg.totalPagesInSide > 1 && (
                                  <span className="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-300">
                                    แผ่นที่ {pg.pageIndexInSide + 1}/{pg.totalPagesInSide} (แถว {firstRowChar}–{lastRowChar}
                                    {isContinuedPage ? ' • ต่อ' : ''})
                                  </span>
                                )}
                              </h2>
                              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                                <span className="font-bold text-slate-800">{event.title}</span>
                                <span>
                                  • สถานที่: {event.location || config.venueName || 'อาคารโพธิญาณมหาวิชชาลัย'}
                                </span>
                                {event.startDate && (
                                  <span>
                                    • วันที่: {new Date(event.startDate).toLocaleDateString('th-TH')}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Zone / Side Summary Badges */}
                            <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg p-2 text-center text-xs shrink-0">
                              <div className="px-2">
                                <div className="font-extrabold text-slate-800">{pg.sideCapacity}</div>
                                <div className="text-[10px] text-slate-500">
                                  {sideBadge ? 'ความจุฝั่งนี้' : 'ความจุโซน'}
                                </div>
                              </div>
                              <div className="w-px h-6 bg-slate-300" />
                              <div className="px-2">
                                <div className="font-extrabold text-blue-700">{pg.sideOccupants}</div>
                                <div className="text-[10px] text-slate-500">จัดที่แล้ว</div>
                              </div>
                              <div className="w-px h-6 bg-slate-300" />
                              <div className="px-2">
                                <div className="font-extrabold text-emerald-700">{pg.sideCheckedIn}</div>
                                <div className="text-[10px] text-slate-500">เข้าที่นั่งแล้ว</div>
                              </div>
                              <div className="w-px h-6 bg-slate-300" />
                              <div className="px-2">
                                <div className="font-extrabold text-amber-700">
                                  {Math.max(0, pg.sideCapacity - pg.sideOccupants)}
                                </div>
                                <div className="text-[10px] text-slate-500">ว่าง</div>
                              </div>
                            </div>
                          </div>

                          {/* Stage Front / Continuation Banner */}
                          <div
                            className={`w-full py-1.5 px-4 rounded-lg font-black text-center text-xs tracking-wider shadow-2xs border ${
                              isContinuedPage
                                ? 'bg-amber-100 border-amber-400 text-amber-950'
                                : 'bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 border-amber-600 text-slate-950'
                            }`}
                          >
                            {isContinuedPage
                              ? `▲ ต่อจากหน้าก่อน • ${zone.name}${
                                  sideBadge ? ` • ${sideBadge} (${colRangeLabel})` : ''
                                } • แถว ${firstRowChar}–${lastRowChar} (ด้านหน้าหอประชุมอยู่ด้านบน) ▲`
                              : `▲ ทิศทางด้านหน้าเวที / แท่นบรรยาย / พระวิปัสสนาจารย์ (STAGE FRONT)${
                                  sideBadge ? ` — ${sideBadge}` : ''
                                } ▲`}
                          </div>

                          {/* Seat Matrix rendered as HTML Table so <thead> repeats side + column numbers automatically if content overflows */}
                          <div className="my-1 overflow-x-auto">
                            <table className="w-full table-fixed border-separate border-spacing-1">
                              <thead>
                                {sideBadge && (
                                  <tr>
                                    <th
                                      colSpan={colIndices.length + 1}
                                      className={`py-1 px-2 text-center text-[10px] font-black rounded-xs border ${
                                        sideKey === 'SEC1'
                                          ? 'bg-orange-50 text-orange-900 border-orange-200'
                                          : 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                      }`}
                                    >
                                      {zone.name} • {sideTitleFull}
                                    </th>
                                  </tr>
                                )}
                                <tr>
                                  <th className="w-8 text-center text-[10px] font-black text-slate-500 py-1 bg-slate-100 rounded-xs border border-slate-200">
                                    แถว
                                  </th>
                                  {colIndices.map((c) => (
                                    <th
                                      key={c}
                                      className="text-center text-[10px] font-black text-slate-600 py-1 bg-slate-100 rounded-xs border border-slate-200"
                                    >
                                      {c + 1 < 10 ? `0${c + 1}` : c + 1}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {rowIndices.map((r) => {
                                  const rowChar = formatRowLabel(zone, r);
                                  return (
                                    <tr key={r} className="break-inside-avoid">
                                      <td className="w-8 text-center align-middle text-xs font-black text-slate-700 bg-slate-200/90 rounded-xs border border-slate-300">
                                        {rowChar}
                                      </td>
                                      {colIndices.map((c) => {
                                        const seatCode = formatSeatCode(zone, r, c);
                                        const isDisabled = disabledSet.has(seatCode.toUpperCase());
                                        const occupant = seatOccupantMap.get(seatCode.toUpperCase());
                                        const isCheckedIn = Boolean(occupant?.seatCheckinAt);

                                        if (isDisabled) {
                                          return (
                                            <td key={c} className="p-0 align-top">
                                              <div className="h-16 sm:h-[4.5rem] rounded-md bg-slate-100 border border-dashed border-slate-300 flex flex-col items-center justify-center text-[9px] text-slate-400 font-bold">
                                                <span>ทางเดิน</span>
                                              </div>
                                            </td>
                                          );
                                        }

                                        const cat = occupant
                                          ? detectParticipantStatus(occupant.studentName, occupant.role)
                                              .category
                                          : null;
                                        const theme = cat ? STATUS_THEMES[cat] : null;

                                        let cellClass = 'bg-white border-slate-300 text-slate-800';
                                        if (colorMode === 'COLOR' && occupant && theme) {
                                          cellClass = `${theme.bgClass} ${theme.textClass} ${theme.borderClass}`;
                                        } else if (colorMode === 'INK_SAVER' && occupant) {
                                          cellClass =
                                            'bg-slate-50 border-slate-400 text-slate-900 font-bold';
                                        }

                                        return (
                                          <td key={c} className="p-0 align-top">
                                            <div
                                              className={`h-16 sm:h-[4.5rem] p-1 rounded-md border text-center flex flex-col justify-between overflow-hidden shadow-2xs ${cellClass}`}
                                            >
                                              {/* Seat Code & Status */}
                                              <div className="flex items-center justify-between border-b border-black/10 pb-0.5">
                                                <span className="text-[10px] font-black tracking-tight">
                                                  {seatCode}
                                                </span>
                                                {isCheckedIn ? (
                                                  <span className="text-[8px] font-extrabold px-1 rounded-xs bg-emerald-600 text-white">
                                                    ✓ เช็คแล้ว
                                                  </span>
                                                ) : (
                                                  <span className="text-[8px] font-medium opacity-60">
                                                    [ &nbsp; ]
                                                  </span>
                                                )}
                                              </div>

                                              {/* Participant Detail */}
                                              {occupant ? (
                                                <div className="flex-1 flex flex-col justify-center leading-tight my-0.5 overflow-hidden">
                                                  {showNames && (
                                                    <div className="text-[9.5px] font-black truncate">
                                                      {occupant.studentName}
                                                    </div>
                                                  )}
                                                  {showGroupCode &&
                                                    (occupant.groupSpecificCode ||
                                                      occupant.groupNumber) && (
                                                      <div className="text-[8.5px] font-extrabold opacity-95 truncate mt-0.5">
                                                        {occupant.groupSpecificCode ? (
                                                          <span className="underline">
                                                            {occupant.groupSpecificCode}
                                                          </span>
                                                        ) : (
                                                          <span>กลุ่ม {occupant.groupNumber}</span>
                                                        )}
                                                      </div>
                                                    )}
                                                  {showStudentCode && occupant.studentCode && (
                                                    <div className="text-[7.5px] sm:text-[8px] font-mono font-bold tracking-tighter whitespace-nowrap opacity-90 mt-0.5">
                                                      {occupant.studentCode}
                                                    </div>
                                                  )}
                                                  {showMajor && occupant.major && (
                                                    <div className="text-[7px] opacity-80 truncate">
                                                      {occupant.major}{' '}
                                                      {occupant.yearLevel
                                                        ? `ปี ${occupant.yearLevel}`
                                                        : ''}
                                                    </div>
                                                  )}
                                                </div>
                                              ) : (
                                                <div className="flex-1 flex items-center justify-center text-[10px] text-slate-300 font-bold">
                                                  (ว่าง)
                                                </div>
                                              )}
                                            </div>
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Bottom Sign-off Section (Full signature block on last page of side; compact footer on intermediate pages) */}
                        <div className="border-t border-slate-300 pt-2.5 mt-3 flex flex-col sm:flex-row items-end justify-between gap-4 text-xs text-slate-700">
                          <div className="space-y-0.5">
                            <div className="font-bold">
                              หมายเหตุการตรวจเช็ค:{' '}
                              {sideBadge && (
                                <span className="text-slate-600 font-semibold">
                                  ({zone.name} • {sideBadge})
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              ตรวจเช็คผู้เข้าที่นั่งประจำโซน • หากมีการสลับที่นั่งกรุณาแจ้งฝ่ายทะเบียนกลาง
                            </div>
                            <div className="text-[10px] text-slate-400">
                              พิมพ์เมื่อ: {printDateStr} • หน้า {pageIdx + 1}/{zonePrintPages.length}
                              {pg.totalPagesInSide > 1
                                ? ` (ชุด ${sideBadge || zone.name} แผ่น ${pg.pageIndexInSide + 1}/${pg.totalPagesInSide})`
                                : ''}
                            </div>
                          </div>

                          {isLastPageOfSide ? (
                            <div className="flex items-center gap-6">
                              <div className="text-center">
                                <div className="w-44 border-b border-dotted border-slate-500 pb-5 mb-1" />
                                <div className="text-[11px] font-semibold text-slate-800">
                                  ( ................................................................ )
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  อาจารย์ / เจ้าหน้าที่ผู้ดูแลโซน
                                </div>
                              </div>

                              <div className="text-center">
                                <div className="w-44 border-b border-dotted border-slate-500 pb-5 mb-1" />
                                <div className="text-[11px] font-semibold text-slate-800">
                                  ( ................................................................ )
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  พระวิปัสสนาจารย์ / ผู้ตรวจการณ์
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div className="text-[11px] font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-lg border border-blue-200">
                              มีต่อหน้าถัดไป ({pg.pageIndexInSide + 2}/{pg.totalPagesInSide}) →
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* ========================================================================= */}
            {/* MODE 3: ROSTER TABLE (ATTENDANCE & CHECKLIST TABLE)                       */}
            {/* ========================================================================= */}
            {printMode === 'ROSTER_TABLE' && (
              <div
                id="seatmap-roster-table-view"
                className="bg-white border border-slate-300 p-4 sm:p-6 rounded-xl shadow-md text-slate-900 flex flex-col gap-4 print:border-none print:shadow-none print:p-0 print:rounded-none"
              >
                {/* Header */}
                <div className="border-b-2 border-slate-800 pb-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
                    </div>
                    <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                      บัญชีรายชื่อนิสิตเรียงตามลำดับที่นั่ง (Seating Attendance Roster)
                    </h2>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1 mt-0.5">
                      <span className="font-bold text-slate-800">{event.title}</span>
                      <span>• สถานที่: {event.location || config.venueName || 'อาคารโพธิญาณมหาวิชชาลัย'}</span>
                    </div>
                  </div>

                  <div className="text-right text-xs">
                    <div className="font-bold text-slate-800">
                      จำนวนผู้จัดที่นั่ง: {sortedRegistrations.length} คน
                    </div>
                    <div className="text-[10px] text-slate-500">พิมพ์เมื่อ: {printDateStr}</div>
                  </div>
                </div>

                {/* Notice when columns are hidden */}
                {hasHiddenColumns && (
                  <div className="no-print flex items-center justify-between bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-xs text-amber-800">
                    <div className="flex items-center gap-1.5">
                      <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                      <span>มีการซ่อนบางคอลัมน์ (แสดง {visibleColCount}/8 คอลัมน์) สามารถคลิกปุ่ม × ที่หัวตารางเพื่อซ่อน หรือกดเปิดจากเมนู</span>
                    </div>
                    <button
                      type="button"
                      onClick={resetAllColumns}
                      className="text-blue-600 hover:text-blue-800 font-bold cursor-pointer underline"
                    >
                      แสดงทุกคอลัมน์
                    </button>
                  </div>
                )}

                {/* Table with horizontal scroll safety for screen preview */}
                <div className="w-full overflow-x-auto print:overflow-visible">
                  <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700 text-[10px]">
                        <th className="border-r border-slate-300 px-1 py-1.5 w-9 text-center whitespace-nowrap">ที่</th>
                        {visibleColumns.seatNumber && (
                          <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[56px]">
                            <div className="flex items-center justify-center gap-0.5 group">
                              <span className="whitespace-nowrap text-[10px] font-bold leading-none">เลขที่นั่ง</span>
                              <button
                                type="button"
                                onClick={() => toggleColumn('seatNumber')}
                                className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                title="คลิกเพื่อซ่อนคอลัมน์นี้"
                              >
                                ×
                              </button>
                            </div>
                          </th>
                        )}
                        {visibleColumns.groupSpecificCode && (
                          <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[58px]">
                            <div className="flex items-center justify-center gap-0.5 group">
                              <span className="whitespace-nowrap text-[10px] font-bold leading-none">รหัสกลุ่ม</span>
                              <button
                                type="button"
                                onClick={() => toggleColumn('groupSpecificCode')}
                                className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                title="คลิกเพื่อซ่อนคอลัมน์นี้"
                              >
                                ×
                              </button>
                            </div>
                          </th>
                        )}
                        {visibleColumns.studentCode && (
                          <th className="border-r border-slate-300 px-1 py-1.5 w-20 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-0.5 group">
                              <span className="whitespace-nowrap text-[10px] font-bold leading-none">รหัสนิสิต</span>
                              <button
                                type="button"
                                onClick={() => toggleColumn('studentCode')}
                                className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                title="คลิกเพื่อซ่อนคอลัมน์นี้"
                              >
                                ×
                              </button>
                            </div>
                          </th>
                        )}
                        <th className="border-r border-slate-300 px-2 py-1.5 whitespace-nowrap text-left min-w-[120px]">ชื่อ - นามสกุล</th>
                        {visibleColumns.major && (
                          <th className="border-r border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap w-28">
                            <div className="flex items-center justify-center gap-0.5 group">
                              <span className="whitespace-nowrap text-[10px] font-bold leading-none">สาขาวิชา / ชั้นปี</span>
                              <button
                                type="button"
                                onClick={() => toggleColumn('major')}
                                className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                title="คลิกเพื่อซ่อนคอลัมน์นี้"
                              >
                                ×
                              </button>
                            </div>
                          </th>
                        )}
                        {visibleColumns.status && (
                          <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[50px]">
                            <div className="flex items-center justify-center gap-0.5 group">
                              <span className="whitespace-nowrap text-[10px] font-bold leading-none">สถานะ</span>
                              <button
                                type="button"
                                onClick={() => toggleColumn('status')}
                                className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                title="คลิกเพื่อซ่อนคอลัมน์นี้"
                              >
                                ×
                              </button>
                            </div>
                          </th>
                        )}
                        {visibleColumns.signature && (
                          <th className="px-1.5 py-1.5 w-24 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-0.5 group">
                              <span className="whitespace-nowrap text-[10px] font-bold leading-none">ลายมือชื่อ / เช็คอิน</span>
                              <button
                                type="button"
                                onClick={() => toggleColumn('signature')}
                                className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                title="คลิกเพื่อซ่อนคอลัมน์นี้"
                              >
                                ×
                              </button>
                            </div>
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {sortedRegistrations.map((reg, idx) => {
                        const isChecked = Boolean(reg.seatCheckinAt);
                        const cat = detectParticipantStatus(reg.studentName, reg.role).category;
                        const theme = STATUS_THEMES[cat];

                        return (
                          <tr
                            key={reg.id || idx}
                            className={`border-b border-slate-200 ${idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}`}
                          >
                            <td className="border-r border-slate-300 px-1 py-1 text-center font-medium text-slate-500 text-[11px] whitespace-nowrap">
                              {idx + 1}
                            </td>
                            {visibleColumns.seatNumber && (
                              <td className="border-r border-slate-300 px-1 py-1 text-center font-black text-slate-900 whitespace-nowrap text-[11px]">
                                {reg.seatNumber}
                              </td>
                            )}
                            {visibleColumns.groupSpecificCode && (
                              <td className="border-r border-slate-300 px-1 py-1 text-center font-bold text-slate-800 whitespace-nowrap text-[11px]">
                                {reg.groupSpecificCode || (reg.groupNumber ? `กลุ่ม ${reg.groupNumber}` : '—')}
                              </td>
                            )}
                            {visibleColumns.studentCode && (
                              <td className="border-r border-slate-300 px-1 py-1 font-mono text-slate-700 whitespace-nowrap text-center text-[10px]">
                                {reg.studentCode || '—'}
                              </td>
                            )}
                            <td className="border-r border-slate-300 px-2 py-1 font-bold text-slate-900 whitespace-nowrap text-[11px]">
                              {reg.studentName}
                            </td>
                            {visibleColumns.major && (
                              <td className="border-r border-slate-300 px-1.5 py-1 text-slate-600 text-[9.5px] whitespace-nowrap leading-tight">
                                {reg.major || reg.department || '—'}{' '}
                                {reg.yearLevel ? `ปี ${reg.yearLevel}` : ''}
                              </td>
                            )}
                            {visibleColumns.status && (
                              <td className="border-r border-slate-300 px-1 py-1 text-center whitespace-nowrap">
                                <span
                                  className={`inline-block px-1 py-0.5 rounded-xs text-[8.5px] font-bold ${
                                    colorMode === 'COLOR' && theme
                                      ? theme.badgeClass
                                      : 'bg-slate-200 text-slate-800'
                                  }`}
                                >
                                  {theme ? theme.shortLabel : 'ผู้เข้าร่วม'}
                                </span>
                              </td>
                            )}
                            {visibleColumns.signature && (
                              <td className="px-1.5 py-1 text-center text-xs whitespace-nowrap">
                                {isChecked ? (
                                  <span className="text-emerald-700 font-bold text-[10px]">✓ เช็คอินแล้ว</span>
                                ) : (
                                  <span className="text-slate-300 font-mono text-[10px]">[ &nbsp; &nbsp; &nbsp; &nbsp; ]</span>
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Footer */}
                <div className="border-t border-slate-300 pt-3 flex items-center justify-between text-[11px] text-slate-500">
                  <div>รวมผู้มีที่นั่งทั้งหมด {sortedRegistrations.length} รายการ</div>
                  <div>ระบบสารสนเทศวิปัสสนากัมมัฏฐาน คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย</div>
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* MODE 4: ROSTER BY GROUP (GROUP-SPECIFIC CODE, ADVISOR SIGN-OFF ROW)      */}
            {/* ========================================================================= */}
            {printMode === 'ROSTER_BY_GROUP' && (
              <div className="flex flex-col gap-8 print:gap-0 w-full">
                {displayedGroupRosters.length === 0 ? (
                  <div className="bg-white border border-slate-300 p-8 rounded-xl shadow-md text-center text-slate-500">
                    ไม่พบข้อมูลนิสิตในกลุ่มที่เลือก
                  </div>
                ) : (
                  displayedGroupRosters.map((group, gIdx) => {
                    const { defaultAdvisor, effectiveAdvisor } = getEffectiveAdvisor(
                      group.groupId,
                      group.groupNumber
                    );
                    const groupDisplayName = formatGroupDisplay(
                      group.groupNumber || parseInt(group.groupId, 10) || 1,
                      group.registrations,
                      group.groupName
                    );
                    const isEn = isGroupEnglish(group);

                    return (
                      <div
                        key={group.groupId}
                        id={`seatmap-group-page-${group.groupId}`}
                        className="group-roster-page bg-white border border-slate-300 p-4 sm:p-6 rounded-xl shadow-md text-slate-900 flex flex-col justify-between print:border-none print:shadow-none print:p-0 print:rounded-none"
                      >
                        {/* Header */}
                        <div>
                          <div className="border-b-2 border-slate-800 pb-2.5 flex flex-col gap-2">
                            {/* Centered Document Title Block (ปรับภาษาตามหลักสูตร Thai/English) */}
                            <div className="text-center space-y-0.5">
                              {/* แถวที่ 1: คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย */}
                              <div className="text-sm sm:text-base font-bold text-slate-800 tracking-wide">
                                {isEn
                                  ? 'Faculty of Buddhism, Mahachulalongkornrajavidyalaya University'
                                  : 'คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'}
                              </div>

                              {/* แถวที่ 2: บัญชีรายชื่อนิสิตเข้าร่วมแบบรายวัน - {groupDisplayName} */}
                              <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center justify-center gap-2">
                                <span>{isEn ? 'Daily Student Attendance Roster' : 'บัญชีรายชื่อนิสิตเข้าร่วมแบบรายวัน'}</span>
                                <span className="text-xs sm:text-sm font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 border border-blue-300 print:border-slate-400 print:bg-slate-100">
                                  {groupDisplayName}
                                </span>
                              </h2>

                              {/* แถวที่ 3: โครงการปฏิบัติวิปัสสนากัมมัฏฐาน นิสิตคณะพุทธศาสตร์ */}
                              <div className="text-sm sm:text-base font-bold text-slate-900">
                                {isEn
                                  ? 'Vipassana Meditation Practicum Project, Faculty of Buddhism'
                                  : (event.title || 'โครงการปฏิบัติวิปัสสนากัมมัฏฐาน นิสิตคณะพุทธศาสตร์')}
                              </div>
                            </div>

                            {/* แถวข้อมูลสถานที่ + ช่วงเวลา และฝั่งขวา: จำนวน + วันที่ */}
                            <div className="flex flex-col sm:flex-row items-end justify-between gap-2 pt-1 text-xs text-slate-700">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 self-start sm:self-auto">
                                <span>
                                  • {isEn ? 'Venue:' : 'สถานที่:'} {getVenueText(isEn)}
                                </span>
                                {event.startDate && (
                                  <span>
                                    • {isEn ? 'Period:' : 'ช่วงเวลา:'} {getPeriodText(isEn)}
                                  </span>
                                )}
                              </div>

                              {/* ฝั่งขวาสุด: จำนวน: XX รูป/คน และ วันที่ */}
                              <div className="text-right text-xs shrink-0 flex flex-col items-end self-end font-medium">
                                <div className="font-bold text-slate-900">
                                  {isEn
                                    ? `Total: ${group.registrations.length} monks/persons`
                                    : `จำนวน: ${group.registrations.length} รูป/คน`}
                                </div>
                                <div className="text-xs text-slate-800 mt-0.5">
                                  <input
                                    type="text"
                                    value={
                                      customRosterDate === 'วันที่.......เดือน .................... พ.ศ. ........' && isEn
                                        ? 'Date: ...... Month: .................... B.E./A.D. ........'
                                        : customRosterDate
                                    }
                                    onChange={(e) => setCustomRosterDate(e.target.value)}
                                    className="text-right bg-transparent border-b border-dashed border-slate-300 hover:border-blue-400 focus:border-blue-500 focus:outline-hidden print:border-none print:p-0 text-xs text-slate-800 font-medium cursor-text"
                                    style={{
                                      width: `${Math.max(
                                        (customRosterDate === 'วันที่.......เดือน .................... พ.ศ. ........' && isEn
                                          ? 'Date: ...... Month: .................... B.E./A.D. ........'
                                          : customRosterDate
                                        ).length + 2,
                                        32
                                      )}ch`,
                                    }}
                                    title="คลิกเพื่อแก้ไขวันที่ เดือน ปี ได้โดยตรง"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Notice when columns are hidden */}
                          {hasHiddenColumns && (
                            <div className="no-print my-2 flex items-center justify-between bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-xs text-amber-800">
                              <div className="flex items-center gap-1.5">
                                <EyeOff className="w-3.5 h-3.5 text-amber-600" />
                                <span>มีการซ่อนบางคอลัมน์ (แสดง {visibleColCount}/8 คอลัมน์) สามารถคลิกปุ่ม × ที่หัวตารางเพื่อซ่อน หรือกดเปิดจากเมนู</span>
                              </div>
                              <button
                                type="button"
                                onClick={resetAllColumns}
                                className="text-blue-600 hover:text-blue-800 font-bold cursor-pointer underline"
                              >
                                แสดงทุกคอลัมน์
                              </button>
                            </div>
                          )}

                          {/* Table with horizontal scroll safety for screen preview */}
                          <div className="w-full overflow-x-auto print:overflow-visible my-2.5">
                            <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                              <thead>
                                <tr className="bg-slate-100 border-b border-slate-300 font-bold text-slate-700 text-[10px]">
                                  <th className="border-r border-slate-300 px-1 py-1.5 w-9 text-center whitespace-nowrap">
                                    {isEn ? 'No.' : 'ที่'}
                                  </th>
                                  {visibleColumns.seatNumber && (
                                    <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[56px]">
                                      <div className="flex items-center justify-center gap-0.5 group">
                                        <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                                          {isEn ? 'Seat No.' : 'เลขที่นั่ง'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => toggleColumn('seatNumber')}
                                          className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                          title="คลิกเพื่อซ่อนคอลัมน์นี้"
                                        >
                                          ×
                                        </button>
                                      </div>
                                    </th>
                                  )}
                                  {visibleColumns.groupSpecificCode && (
                                    <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[58px]">
                                      <div className="flex items-center justify-center gap-0.5 group">
                                        <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                                          {isEn ? 'Group' : 'รหัสกลุ่ม'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => toggleColumn('groupSpecificCode')}
                                          className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                          title="คลิกเพื่อซ่อนคอลัมน์นี้"
                                        >
                                          ×
                                        </button>
                                      </div>
                                    </th>
                                  )}
                                  {visibleColumns.studentCode && (
                                    <th className="border-r border-slate-300 px-1 py-1.5 w-20 text-center whitespace-nowrap">
                                      <div className="flex items-center justify-center gap-0.5 group">
                                        <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                                          {isEn ? 'Student ID' : 'รหัสนิสิต'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => toggleColumn('studentCode')}
                                          className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                          title="คลิกเพื่อซ่อนคอลัมน์นี้"
                                        >
                                          ×
                                        </button>
                                      </div>
                                    </th>
                                  )}
                                  <th className="border-r border-slate-300 px-2 py-1.5 whitespace-nowrap text-left min-w-[120px]">
                                    {isEn ? 'Full Name' : 'ชื่อ - นามสกุล'}
                                  </th>
                                  {visibleColumns.major && (
                                    <th className="border-r border-slate-300 px-1.5 py-1.5 text-center whitespace-nowrap w-28">
                                      <div className="flex items-center justify-center gap-0.5 group">
                                        <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                                          {isEn ? 'Major / Year' : 'สาขาวิชา / ชั้นปี'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => toggleColumn('major')}
                                          className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                          title="คลิกเพื่อซ่อนคอลัมน์นี้"
                                        >
                                          ×
                                        </button>
                                      </div>
                                    </th>
                                  )}
                                  {visibleColumns.status && (
                                    <th className="border-r border-slate-300 px-1 py-1.5 text-center whitespace-nowrap min-w-[50px]">
                                      <div className="flex items-center justify-center gap-0.5 group">
                                        <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                                          {isEn ? 'Status' : 'สถานะ'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => toggleColumn('status')}
                                          className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                          title="คลิกเพื่อซ่อนคอลัมน์นี้"
                                        >
                                          ×
                                        </button>
                                      </div>
                                    </th>
                                  )}
                                  {visibleColumns.signature && (
                                    <th className="px-1.5 py-1.5 w-24 text-center whitespace-nowrap">
                                      <div className="flex items-center justify-center gap-0.5 group">
                                        <span className="whitespace-nowrap text-[10px] font-bold leading-none">
                                          {isEn ? 'Signature' : 'ลายมือชื่อ / เช็คอิน'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => toggleColumn('signature')}
                                          className="no-print opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition cursor-pointer text-xs font-bold leading-none px-0.5"
                                          title="คลิกเพื่อซ่อนคอลัมน์นี้"
                                        >
                                          ×
                                        </button>
                                      </div>
                                    </th>
                                  )}
                                </tr>
                              </thead>
                              <tbody>
                                {group.registrations.map((reg, idx) => {
                                  const isChecked = Boolean(reg.seatCheckinAt);
                                  const cat = detectParticipantStatus(reg.studentName, reg.role).category;
                                  const theme = STATUS_THEMES[cat];

                                  return (
                                    <tr
                                      key={reg.id || idx}
                                      className={`border-b border-slate-200 ${idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'}`}
                                    >
                                      <td className="border-r border-slate-300 px-1 py-1 text-center font-medium text-slate-500 text-[11px] whitespace-nowrap">
                                        {idx + 1}
                                      </td>
                                      {visibleColumns.seatNumber && (
                                        <td className="border-r border-slate-300 px-1 py-1 text-center font-black text-slate-900 whitespace-nowrap text-[11px]">
                                          {reg.seatNumber || '—'}
                                        </td>
                                      )}
                                      {visibleColumns.groupSpecificCode && (
                                        <td className="border-r border-slate-300 px-1 py-1 text-center font-bold text-slate-800 whitespace-nowrap text-[11px]">
                                          {reg.groupSpecificCode ||
                                            (reg.groupNumber ? (isEn ? `Grp ${reg.groupNumber}` : `กลุ่ม ${reg.groupNumber}`) : '—')}
                                        </td>
                                      )}
                                      {visibleColumns.studentCode && (
                                        <td className="border-r border-slate-300 px-1 py-1 font-mono text-slate-700 whitespace-nowrap text-center text-[10px]">
                                          {reg.studentCode || '—'}
                                        </td>
                                      )}
                                      <td className="border-r border-slate-300 px-2 py-1 font-bold text-slate-900 whitespace-nowrap text-[11px]">
                                        {reg.studentName}
                                      </td>
                                      {visibleColumns.major && (
                                        <td className="border-r border-slate-300 px-1.5 py-1 text-slate-600 text-[9.5px] whitespace-nowrap leading-tight">
                                          {reg.major || reg.department || '—'}{' '}
                                          {reg.yearLevel ? (isEn ? `Yr ${reg.yearLevel}` : `ปี ${reg.yearLevel}`) : ''}
                                        </td>
                                      )}
                                      {visibleColumns.status && (
                                        <td className="border-r border-slate-300 px-1 py-1 text-center whitespace-nowrap">
                                          <span
                                            className={`inline-block px-1 py-0.5 rounded-xs text-[8.5px] font-bold ${
                                              colorMode === 'COLOR' && theme
                                                ? theme.badgeClass
                                                : 'bg-slate-200 text-slate-800'
                                            }`}
                                          >
                                            {isEn ? getEnglishStatusLabel(cat) : (theme ? theme.shortLabel : 'ผู้เข้าร่วม')}
                                          </span>
                                        </td>
                                      )}
                                      {visibleColumns.signature && (
                                        <td className="px-1.5 py-1 text-center text-xs whitespace-nowrap">
                                          {isChecked ? (
                                            <span className="text-emerald-700 font-bold text-[10px]">{isEn ? '✓ Checked' : '✓ เช็คอินแล้ว'}</span>
                                          ) : (
                                            <span className="text-slate-300 font-mono text-[10px]">[ &nbsp; &nbsp; &nbsp; &nbsp; ]</span>
                                          )}
                                        </td>
                                      )}
                                    </tr>
                                  );
                                })}

                                {/* แถวสุดท้าย: ชื่ออาจารย์ดูแลกลุ่ม และ ช่องสำหรับลงลายมือชื่อ (colSpan ปรับตามคอลัมน์ที่เปิด) */}
                                {(() => {
                                  const rightColSpan = visibleColumns.signature
                                    ? Math.max(1, Math.min(3, Math.floor(visibleColCount / 2.5)))
                                    : 1;
                                  const leftColSpan = Math.max(1, visibleColCount - rightColSpan);

                                  return (
                                    <tr className="border-t-2 border-slate-700 bg-slate-50 font-medium print:bg-white break-inside-avoid">
                                      <td
                                        colSpan={leftColSpan}
                                        className="border-r border-slate-300 px-2.5 py-2 text-left text-xs text-slate-800 align-middle"
                                      >
                                        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                                          <span className="font-bold text-slate-900 shrink-0 text-xs">
                                            {isEn ? 'Group Advisor / Instructor:' : 'อาจารย์ดูแลกลุ่ม:'}
                                          </span>
                                          <span className="print:hidden flex-1 min-w-[140px]">
                                            <input
                                              type="text"
                                              value={
                                                groupAdvisorOverrides[group.groupId] !== undefined
                                                  ? groupAdvisorOverrides[group.groupId]
                                                  : defaultAdvisor
                                              }
                                              onChange={(e) =>
                                                setGroupAdvisorOverrides((prev) => ({
                                                  ...prev,
                                                  [group.groupId]: e.target.value,
                                                }))
                                              }
                                              placeholder={isEn ? 'Advisor name or leave dotted line...' : 'ระบุชื่ออาจารย์ดูแลกลุ่ม หรือเว้นว่างเป็นจุดไข่ปลา...'}
                                              className="bg-transparent border-b border-dashed border-slate-300 hover:border-blue-400 focus:border-blue-500 focus:outline-hidden text-xs font-semibold text-slate-900 w-full max-w-[240px]"
                                              title={isEn ? 'Click to edit advisor name' : 'คลิกเพื่อระบุ/แก้ไขชื่ออาจารย์ดูแลกลุ่ม'}
                                            />
                                          </span>
                                          <span className="hidden print:inline font-semibold text-slate-900 text-xs">
                                            {effectiveAdvisor.trim()
                                              ? effectiveAdvisor
                                              : '....................................................................................'}
                                          </span>
                                        </div>
                                      </td>
                                      <td
                                        colSpan={rightColSpan}
                                        className="px-2.5 py-2 text-center text-xs text-slate-800 align-middle"
                                      >
                                        <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                                          <span className="font-bold text-slate-900 shrink-0 text-xs">{isEn ? 'Signature:' : 'ลงลายมือชื่อ:'}</span>
                                          <span className="inline-block border-b border-dotted border-slate-600 w-28 text-transparent select-none">
                                            ...................................
                                          </span>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })()}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {/* Footer */}
                        <div className="border-t border-slate-300 pt-2.5 mt-2 flex items-center justify-between text-[11px] text-slate-500">
                          <div>
                            {isEn
                              ? `Total in group: ${group.registrations.length} monks/persons • ${groupDisplayName}`
                              : `รวมนิสิตในกลุ่ม ${group.registrations.length} รูป/คน • ${groupDisplayName}`}
                            {displayedGroupRosters.length > 1 && (
                              <span className="ml-2 font-mono text-[10px]">
                                ({isEn ? `Group ${gIdx + 1} of ${displayedGroupRosters.length}` : `กลุ่มที่ ${gIdx + 1}/${displayedGroupRosters.length}`})
                              </span>
                            )}
                          </div>
                          <div>
                            {isEn
                              ? 'Information System of Vipassana Practicum, Faculty of Buddhism, MCU'
                              : 'ระบบสารสนเทศวิปัสสนากัมมัฏฐาน คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย'}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
