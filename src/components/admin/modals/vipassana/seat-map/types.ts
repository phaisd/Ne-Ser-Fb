import type { StudentEvent, EventRegistration, EventSeatingConfig, SeatZone } from '@/types/event';
import type { ParticipantStatusCategory } from '@/services/events/seatingUtils';
import { computeEventDayDateInfo, parseEventDateLocal } from '../attendanceEvalHelpers';

export const INSPECTION_PERIODS = [
  { id: 'p1', nameTh: 'ภาคเช้ามืด', time: '04.00 - 04.30 น.', icon: '🌅' },
  { id: 'p2', nameTh: 'ภาคเช้า', time: '08.00 - 08.30 น.', icon: '☀️' },
  { id: 'p3', nameTh: 'ภาคบ่าย', time: '12.30 - 13.00 น.', icon: '🌤️' },
  { id: 'p4', nameTh: 'ภาคค่ำ', time: '17.30 - 18.00 น.', icon: '🌙' },
] as const;

export type InspectionPeriodKey = 'p1' | 'p2' | 'p3' | 'p4';

export const ZONE_COLORS: Record<string, { bg: string; border: string; text: string; lightBg: string; ring: string }> = {
  amber: { bg: 'bg-amber-500', border: 'border-amber-400', text: 'text-amber-900', lightBg: 'bg-amber-50', ring: 'ring-amber-500' },
  blue: { bg: 'bg-blue-600', border: 'border-blue-400', text: 'text-blue-900', lightBg: 'bg-blue-50', ring: 'ring-blue-500' },
  emerald: { bg: 'bg-emerald-600', border: 'border-emerald-400', text: 'text-emerald-900', lightBg: 'bg-emerald-50', ring: 'ring-emerald-500' },
  purple: { bg: 'bg-purple-600', border: 'border-purple-400', text: 'text-purple-900', lightBg: 'bg-purple-50', ring: 'ring-purple-500' },
  rose: { bg: 'bg-rose-600', border: 'border-rose-400', text: 'text-rose-900', lightBg: 'bg-rose-50', ring: 'ring-rose-500' },
  teal: { bg: 'bg-teal-600', border: 'border-teal-400', text: 'text-teal-900', lightBg: 'bg-teal-50', ring: 'ring-teal-500' },
  indigo: { bg: 'bg-indigo-600', border: 'border-indigo-400', text: 'text-indigo-900', lightBg: 'bg-indigo-50', ring: 'ring-indigo-500' },
};

export interface VipassanaSeatMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  event: StudentEvent;
  registrations: EventRegistration[];
  onRefresh: () => void;
  onPatchRegistrations?: (updatedRegs: EventRegistration[]) => void;
  initialInspectionDay?: number | 'ALL';
  onOpenSeatScanner?: (event: StudentEvent) => void;
  onOpenEventQr?: (event: StudentEvent) => void;
}

export function computeCurrentEventDayNumber(
  startDate?: string,
  totalDays: number = 10
): number {
  const maxDays = Math.max(1, totalDays || 10);
  if (!startDate) return 1;
  const match = String(startDate).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return 1;
  const startUtc = Date.UTC(
    parseInt(match[1], 10),
    parseInt(match[2], 10) - 1,
    parseInt(match[3], 10)
  );
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.floor((todayUtc - startUtc) / 86400000) + 1;
  if (diffDays < 1) return 1;
  if (diffDays > maxDays) return maxDays;
  return diffDays;
}

/**
 * Formats Day N (1-based) of an event into Thai short date e.g. "12 ธ.ค."
 */
export function formatEventDayShortDate(
  startDate: string | undefined,
  dayNumber: number | string
): string {
  const num = typeof dayNumber === 'number' ? dayNumber : parseInt(String(dayNumber), 10);
  if (!Number.isFinite(num) || num < 1) return '';
  const info = computeEventDayDateInfo(startDate, num);
  return `${info.dayOfMonth} ${info.monthShortTh}`;
}

/**
 * Returns true if Day N (1-based) matches today's local calendar date.
 */
export function isEventDayToday(
  startDate: string | undefined,
  dayNumber: number
): boolean {
  const base = parseEventDateLocal(startDate);
  if (!base || !Number.isFinite(dayNumber) || dayNumber < 1) return false;
  const target = new Date(base.getFullYear(), base.getMonth(), base.getDate() + (dayNumber - 1));
  const now = new Date();
  return (
    target.getFullYear() === now.getFullYear() &&
    target.getMonth() === now.getMonth() &&
    target.getDate() === now.getDate()
  );
}

export interface SeatMapStudentInfo {
  seatCode: string;
  studentCode: string;
  name: string;
  gender: string;
  degree: string;
  program: string;
  faculty: string;
  major: string;
  yearLevel: string;
  registrationStatus: string;
}
