import type { EventRegistration, StudentEvent } from '@/types';

export const EVENT_PARTICIPANT_EXPORT_HEADERS: string[] = [
  'กลุ่ม',
  'เลขเฉพาะกลุ่ม',
  'รหัสนิสิต',
  'ชื่อ-นามสกุล',
  'หลักสูตร',
  'หลักสูตรภาษา',
  'สาขาวิชา',
  'ชั้นปี',
  'สถานภาพ/เพศ',
  'พรรษา(ถ้ามี)',
  'สถานะการเข้าร่วม',
  'โครงการ/กิจกรรม',
  'วันที่เข้าร่วม',
  'หมายเหตุ',
];

export const EVENT_PARTICIPANT_COLUMN_WIDTHS: number[] = [
  8, 14, 16, 30, 14, 14, 22, 10, 16, 12, 16, 32, 14, 18,
];

export function deduplicateEventRegistrations(
  rawRegistrations: EventRegistration[]
): EventRegistration[] {
  const seen = new Set<string>();
  return (rawRegistrations || []).filter((r) => {
    const sCode = (r.studentCode || r.id || '').trim().toLowerCase();
    const key = `${r.eventId || ''}_${sCode}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function computeSelectedEventStats(
  selectedEvent: StudentEvent | null,
  registrationsList: EventRegistration[]
) {
  if (!selectedEvent) return null;
  const regs = registrationsList.filter((r) => r.eventId === selectedEvent.id);
  const total = regs.length;
  const attended = regs.filter((r) => r.status === 'ATTENDED').length;
  const pending = total - attended;
  const seated = regs.filter((r) => Boolean(r.seatNumber)).length;
  const evaluated = regs.filter(
    (r) =>
      r.passedMeditation === true ||
      r.finalMeditationResult === 'PASS' ||
      Boolean(r.vipassanaInterviews && Object.keys(r.vipassanaInterviews).length > 0)
  ).length;
  const capacity = selectedEvent.capacity || selectedEvent.maxParticipants || 0;
  const fillPercent = capacity > 0 ? Math.min(100, Math.round((total / capacity) * 100)) : 0;
  const attendedPercent = total > 0 ? Math.round((attended / total) * 100) : 0;

  return {
    total,
    attended,
    pending,
    seated,
    evaluated,
    capacity,
    fillPercent,
    attendedPercent,
  };
}

export function filterEventRegistrations(params: {
  registrationsList: EventRegistration[];
  filteredEvents: StudentEvent[];
  academicYearFilter: string;
  search: string;
  selectedEventId: string;
  statusFilter: string;
  degreeFilter: string;
  programFilter: string;
  yearLevelFilter: string;
  majorFilter: string;
}): EventRegistration[] {
  const {
    registrationsList,
    filteredEvents,
    academicYearFilter,
    search,
    selectedEventId,
    statusFilter,
    degreeFilter,
    programFilter,
    yearLevelFilter,
    majorFilter,
  } = params;

  const allowedEventIds = new Set(filteredEvents.map((e) => e.id));
  return registrationsList.filter((r) => {
    if (academicYearFilter !== 'ALL' && r.eventId && !allowedEventIds.has(r.eventId)) {
      return false;
    }

    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.studentCode?.toLowerCase().includes(q) ||
      r.studentName?.toLowerCase().includes(q) ||
      r.eventTitle?.toLowerCase().includes(q) ||
      r.groupName?.toLowerCase().includes(q) ||
      r.groupSpecificCode?.toLowerCase().includes(q);

    const matchEvent = selectedEventId === 'ALL' || r.eventId === selectedEventId;
    const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
    const matchDegree =
      degreeFilter === 'ALL' ||
      (r.degreeLevel && r.degreeLevel.includes(degreeFilter)) ||
      (degreeFilter === 'ปริญญาตรี' && (!r.degreeLevel || r.degreeLevel.includes('ตรี')));
    const matchProgram =
      programFilter === 'ALL' ||
      (programFilter === 'THAI' && (r.programType === 'THAI' || !r.programType)) ||
      (programFilter === 'ENGLISH' &&
        (r.programType === 'ENGLISH' || r.programType === 'INTER'));
    const matchYear = yearLevelFilter === 'ALL' || String(r.yearLevel) === yearLevelFilter;
    const matchMajor = majorFilter === 'ALL' || (r.major && r.major.trim() === majorFilter);

    return (
      matchSearch &&
      matchEvent &&
      matchStatus &&
      matchDegree &&
      matchProgram &&
      matchYear &&
      matchMajor
    );
  });
}

export function buildEventParticipantExportRows(
  registrations: EventRegistration[]
): (string | number)[][] {
  return registrations.map((r) => [
    r.groupNumber || (r.groupName ? r.groupName.replace(/\D/g, '') : '-'),
    r.groupSpecificCode || '-',
    r.studentCode,
    r.studentName,
    r.degreeLevel || '-',
    r.programType || '-',
    r.major || '-',
    r.yearLevel ? `ปี ${r.yearLevel}` : '-',
    r.role || '-',
    r.vasa || '-',
    r.status === 'ATTENDED' ? 'ผ่านเข้าร่วมแล้ว' : 'รอเช็คชื่อ',
    r.eventTitle || '-',
    r.attendedAt ? new Date(r.attendedAt).toLocaleDateString('th-TH') : '-',
    r.remarks || '-',
  ]);
}
