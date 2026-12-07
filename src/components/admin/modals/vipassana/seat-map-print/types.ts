import type { EventRegistration, SeatZone } from '@/types/event';
import type { ParticipantStatusCategory } from '@/services/events/seatingUtils';

export type PrintMode = 'ALL_ZONES_OVERVIEW' | 'BY_ZONE' | 'ROSTER_TABLE' | 'ROSTER_BY_GROUP';
export type PrintSideFilter = 'FULL' | 'SEC1' | 'SEC2' | 'SPLIT_PAGES';
export type RowsPerPageOption = 'AUTO' | 'ALL' | '6' | '8' | '10' | '12' | '15';
export type DocLanguageMode = 'AUTO' | 'TH' | 'EN';
export type PrintColorMode = 'COLOR' | 'INK_SAVER';
export type PrintOrientation = 'LANDSCAPE' | 'PORTRAIT';

export interface ZonePrintPageItem {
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

export interface VisibleColumnsState {
  seatNumber: boolean;
  groupSpecificCode: boolean;
  studentCode: boolean;
  major: boolean;
  status: boolean;
  signature: boolean;
}

export interface GroupRosterItem {
  groupId: string;
  groupNumber?: number;
  groupName: string;
  registrations: EventRegistration[];
}

export interface SeatMapStats {
  totalSlots: number;
  activeCapacity: number;
  assignedCount: number;
  checkedInCount: number;
  vacantCount: number;
  disabledCount: number;
  statusCounts: Record<ParticipantStatusCategory, number>;
}
