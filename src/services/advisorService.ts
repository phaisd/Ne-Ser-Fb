import type {
  AdvisorAssignment,
  AdvisingAppointmentRequest,
  AdvisingLogEntry,
} from '@/types';
import { readLocalJson, writeLocalJson } from './storageHelper';

const ASSIGNMENTS_FILE = 'advisor_assignments.json';
const ADVISING_LOGS_FILE = 'advising_logs.json';
const APPOINTMENTS_FILE = 'advising_appointments.json';

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ----------------- ADVISOR ASSIGNMENTS -----------------

export async function getAdvisorAssignments(): Promise<AdvisorAssignment[]> {
  const list = readLocalJson<AdvisorAssignment[]>(ASSIGNMENTS_FILE, []);
  return Array.isArray(list) ? list : [];
}

export async function createAdvisorAssignment(
  input: Omit<AdvisorAssignment, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<AdvisorAssignment> {
  const list = await getAdvisorAssignments();
  const now = new Date().toISOString();
  const created: AdvisorAssignment = {
    ...input,
    id: input.id?.trim() || generateId('adv-asgn'),
    advisorIds: Array.from(new Set((input.advisorIds || []).map((id) => String(id).trim()).filter(Boolean))),
    isActive: input.isActive !== false,
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(created);
  writeLocalJson(ASSIGNMENTS_FILE, list);
  return created;
}

export async function updateAdvisorAssignment(
  id: string,
  updates: Partial<Omit<AdvisorAssignment, 'id' | 'createdAt'>>
): Promise<AdvisorAssignment | null> {
  const list = await getAdvisorAssignments();
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;

  const current = list[idx];
  const updated: AdvisorAssignment = {
    ...current,
    ...updates,
    id: current.id,
    createdAt: current.createdAt,
    advisorIds: updates.advisorIds
      ? Array.from(new Set(updates.advisorIds.map((aid) => String(aid).trim()).filter(Boolean)))
      : current.advisorIds,
    criteria: updates.criteria ? { ...current.criteria, ...updates.criteria } : current.criteria,
    updatedAt: new Date().toISOString(),
  };

  list[idx] = updated;
  writeLocalJson(ASSIGNMENTS_FILE, list);
  return updated;
}

export async function deleteAdvisorAssignment(id: string): Promise<boolean> {
  const list = await getAdvisorAssignments();
  const filtered = list.filter((item) => item.id !== id);
  if (filtered.length === list.length) return false;
  writeLocalJson(ASSIGNMENTS_FILE, filtered);
  return true;
}

// ----------------- ADVISING LOGS -----------------

export interface AdvisingLogFilter {
  studentCode?: string;
  advisorId?: string;
  academicYear?: string;
  semester?: number;
  status?: string;
}

export async function getAdvisingLogs(filter?: AdvisingLogFilter): Promise<AdvisingLogEntry[]> {
  let list = readLocalJson<AdvisingLogEntry[]>(ADVISING_LOGS_FILE, []);
  if (!Array.isArray(list)) list = [];

  if (filter?.studentCode) {
    const target = filter.studentCode.trim().toLowerCase();
    list = list.filter((l) => String(l.studentCode || '').trim().toLowerCase() === target);
  }
  if (filter?.advisorId) {
    const target = filter.advisorId.trim();
    list = list.filter((l) => l.advisorId === target);
  }
  if (filter?.academicYear) {
    list = list.filter((l) => l.academicYear === filter.academicYear);
  }
  if (filter?.semester) {
    list = list.filter((l) => Number(l.semester) === Number(filter.semester));
  }
  if (filter?.status && filter.status !== 'ALL') {
    list = list.filter((l) => l.status === filter.status);
  }

  return list.sort((a, b) => {
    const da = Date.parse(b.sessionDate || b.createdAt || '') || 0;
    const db = Date.parse(a.sessionDate || a.createdAt || '') || 0;
    return da - db;
  });
}

export async function createAdvisingLog(
  input: Omit<AdvisingLogEntry, 'id' | 'createdAt' | 'updatedAt'>
): Promise<AdvisingLogEntry> {
  const list = readLocalJson<AdvisingLogEntry[]>(ADVISING_LOGS_FILE, []);
  const now = new Date().toISOString();
  const entry: AdvisingLogEntry = {
    ...input,
    id: generateId('adv-log'),
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(entry);
  writeLocalJson(ADVISING_LOGS_FILE, list);
  return entry;
}

export async function createGroupAdvisingLogs(
  students: Array<{ studentCode: string; studentName: string }>,
  shared: Omit<AdvisingLogEntry, 'id' | 'studentCode' | 'studentNameSnapshot' | 'groupBatchId' | 'createdAt' | 'updatedAt'>
): Promise<AdvisingLogEntry[]> {
  const list = readLocalJson<AdvisingLogEntry[]>(ADVISING_LOGS_FILE, []);
  const now = new Date().toISOString();
  const groupBatchId = students.length > 1 ? generateId('adv-grp') : undefined;

  const created: AdvisingLogEntry[] = students.map((stu, idx) => ({
    ...shared,
    id: `${generateId('adv-log')}-${idx}`,
    studentCode: stu.studentCode,
    studentNameSnapshot: stu.studentName,
    groupBatchId,
    createdAt: now,
    updatedAt: now,
  }));

  list.unshift(...created);
  writeLocalJson(ADVISING_LOGS_FILE, list);
  return created;
}

export async function updateAdvisingLog(
  id: string,
  updates: Partial<Omit<AdvisingLogEntry, 'id' | 'createdAt'>>
): Promise<AdvisingLogEntry | null> {
  const list = readLocalJson<AdvisingLogEntry[]>(ADVISING_LOGS_FILE, []);
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;

  const current = list[idx];
  const updated: AdvisingLogEntry = {
    ...current,
    ...updates,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
  };

  list[idx] = updated;
  writeLocalJson(ADVISING_LOGS_FILE, list);
  return updated;
}

export async function deleteAdvisingLog(id: string): Promise<boolean> {
  const list = readLocalJson<AdvisingLogEntry[]>(ADVISING_LOGS_FILE, []);
  const filtered = list.filter((item) => item.id !== id);
  if (filtered.length === list.length) return false;
  writeLocalJson(ADVISING_LOGS_FILE, filtered);
  return true;
}

// ----------------- ADVISING APPOINTMENTS (PHASE 3) -----------------

export interface AdvisingAppointmentFilter {
  studentCode?: string;
  advisorId?: string;
  status?: string;
}

export async function getAdvisingAppointments(
  filter?: AdvisingAppointmentFilter
): Promise<AdvisingAppointmentRequest[]> {
  let list = readLocalJson<AdvisingAppointmentRequest[]>(APPOINTMENTS_FILE, []);
  if (!Array.isArray(list)) list = [];

  if (filter?.studentCode) {
    const target = filter.studentCode.trim().toLowerCase();
    list = list.filter((a) => String(a.studentCode || '').trim().toLowerCase() === target);
  }
  if (filter?.advisorId) {
    const target = filter.advisorId.trim();
    list = list.filter((a) => a.advisorId === target);
  }
  if (filter?.status && filter.status !== 'ALL') {
    list = list.filter((a) => a.status === filter.status);
  }

  return list.sort((a, b) => {
    const da = Date.parse(b.createdAt || '') || 0;
    const db = Date.parse(a.createdAt || '') || 0;
    return da - db;
  });
}

export async function createAdvisingAppointment(
  input: Omit<AdvisingAppointmentRequest, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<AdvisingAppointmentRequest> {
  const list = readLocalJson<AdvisingAppointmentRequest[]>(APPOINTMENTS_FILE, []);
  const now = new Date().toISOString();
  const created: AdvisingAppointmentRequest = {
    ...input,
    id: generateId('adv-appt'),
    status: 'PENDING',
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(created);
  writeLocalJson(APPOINTMENTS_FILE, list);
  return created;
}

export async function updateAdvisingAppointment(
  id: string,
  updates: Partial<Omit<AdvisingAppointmentRequest, 'id' | 'createdAt'>>
): Promise<AdvisingAppointmentRequest | null> {
  const list = readLocalJson<AdvisingAppointmentRequest[]>(APPOINTMENTS_FILE, []);
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;

  const current = list[idx];
  const updated: AdvisingAppointmentRequest = {
    ...current,
    ...updates,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: new Date().toISOString(),
  };

  list[idx] = updated;
  writeLocalJson(APPOINTMENTS_FILE, list);
  return updated;
}
