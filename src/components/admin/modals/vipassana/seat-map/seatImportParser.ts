import type { EventRegistration } from '@/types/event';
import { normalizeSeatCode } from '@/services/events/seatingUtils';

export interface ImportPreviewRow {
  studentCode: string;
  studentName: string;
  seatNumber: string;
  seatZone: string;
  vasa?: string;
  role?: string;
  seatCheckedIn?: boolean;
  checkinText?: string;
  status: 'VALID' | 'DUPLICATE_SEAT' | 'NOT_FOUND';
  statusNote?: string;
}

const normalizeName = (name: string) =>
  name
    .replace(/^(พระมหา|พระครู|พระ|สามเณร|แม่ชี|นาย|นางสาว|นาง|ดร\.)\s*/, '')
    .replace(/\s+/g, '')
    .toLowerCase();

const cleanCell = (v: unknown) =>
  String(v ?? '')
    .replace(/[\u00A0\u200B\uFEFF]+/g, ' ')
    .trim();

/**
 * Parse tab-separated (TSV) or quoted comma-separated (CSV) text into a 2D string matrix.
 */
export function parseDelimitedTextToMatrix(text: string): string[][] {
  if (!text.trim()) return [];
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => {
      if (line.includes('\t')) return line.split('\t');
      const row: string[] = [];
      let inQuotes = false;
      let current = '';
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          row.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      row.push(current.trim());
      return row;
    });
}

/**
 * Parse a 2D spreadsheet matrix into preview rows matched against event registrations,
 * detecting duplicate seats and unmatched participants.
 */
export function parseSeatingImportMatrix(
  matrix: string[][],
  registrations: EventRegistration[]
): ImportPreviewRow[] {
  if (matrix.length === 0) return [];

  let headerIdx = 0;
  let codeCol = -1;
  let groupCodeCol = -1;
  let seatCol = -1;
  let zoneCol = -1;
  let nameCol = -1;
  let checkinCol = -1;
  let vasaCol = -1;
  let roleCol = -1;

  for (let i = 0; i < Math.min(6, matrix.length); i++) {
    const row = matrix[i].map((c) => String(c || '').trim().toLowerCase());
    const cIdx = row.findIndex(
      (cell) =>
        cell === 'รหัสนิสิต' ||
        cell === 'studentcode' ||
        cell === 'code' ||
        cell === 'รหัส' ||
        (cell.includes('รหัส') && !cell.includes('กลุ่ม'))
    );
    const gIdx = row.findIndex(
      (cell) =>
        cell.includes('เลขเฉพาะกลุ่ม') ||
        cell.includes('รหัสเฉพาะกลุ่ม') ||
        cell.includes('รหัสกลุ่ม') ||
        cell.includes('groupspecificcode') ||
        cell.includes('groupcode')
    );
    const sIdx = row.findIndex(
      (cell) =>
        cell.includes('หมายเลขที่นั่ง') ||
        cell.includes('seatnumber') ||
        cell.includes('ที่นั่ง') ||
        cell === 'seat'
    );
    if ((cIdx !== -1 || gIdx !== -1) && sIdx !== -1) {
      headerIdx = i;
      codeCol = cIdx !== -1 ? cIdx : gIdx;
      groupCodeCol = gIdx;
      seatCol = sIdx;
      zoneCol = row.findIndex((cell) => cell.includes('โซน') || cell.includes('zone'));
      nameCol = row.findIndex((cell) => cell.includes('ชื่อ') || cell.includes('name'));
      checkinCol = row.findIndex(
        (cell) =>
          cell.includes('ตรวจเช็ค') ||
          cell.includes('เช็คอิน') ||
          cell.includes('checkin') ||
          cell.includes('เข้าที่นั่ง')
      );
      vasaCol = row.findIndex(
        (cell) =>
          cell.includes('พรรษา') || cell === 'vasa' || cell === 'vassa' || cell.includes('vassa')
      );
      roleCol = row.findIndex(
        (cell) =>
          cell.includes('สถานภาพ') || cell.includes('เพศ') || cell === 'role' || cell === 'status'
      );
      break;
    }
  }

  if (codeCol === -1 || seatCol === -1) {
    codeCol = 1;
    groupCodeCol = matrix[0] && matrix[0].length >= 3 ? 2 : -1;
    seatCol = matrix[0] && matrix[0].length >= 10 ? 9 : matrix[0] ? matrix[0].length - 1 : -1;
    headerIdx = 0;
  }

  const regMap = new Map<string, EventRegistration>();
  registrations.forEach((r) => {
    if (r.studentCode) regMap.set(r.studentCode.trim().toLowerCase(), r);
    if (r.groupSpecificCode) regMap.set(r.groupSpecificCode.trim().toLowerCase(), r);
    if (r.studentName) {
      regMap.set(`name:${normalizeName(r.studentName)}`, r);
    }
  });

  const parsed: ImportPreviewRow[] = [];
  const usedSeats = new Map<string, string>();

  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const row = matrix[i];
    if (!row || row.length === 0) continue;

    const rawCode = codeCol !== -1 ? cleanCell(row[codeCol]) : '';
    const rawGroupCode = groupCodeCol !== -1 ? cleanCell(row[groupCodeCol]) : '';
    const rawName = nameCol !== -1 ? cleanCell(row[nameCol]) : '';
    let rawSeat = seatCol !== -1 && row[seatCol] ? cleanCell(row[seatCol]).toUpperCase() : '';
    if (rawSeat) {
      rawSeat = normalizeSeatCode(rawSeat);
    }
    const rawZone = zoneCol !== -1 && row[zoneCol] ? cleanCell(row[zoneCol]) : '';

    let rawVasa: string | undefined = undefined;
    if (vasaCol !== -1) {
      const v = cleanCell(row[vasaCol]).replace(/\s*พรรษา$/g, '').trim();
      rawVasa = v === '-' ? '' : v;
    }
    const rawRole = roleCol !== -1 && row[roleCol] ? cleanCell(row[roleCol]) : undefined;

    if (!rawCode && !rawGroupCode && !rawSeat) continue;
    if (rawCode.includes('รหัส') || rawCode.toLowerCase().includes('student')) continue;

    let seatCheckedIn: boolean | undefined = undefined;
    let checkinText = '';
    if (checkinCol !== -1 && row[checkinCol] !== undefined) {
      checkinText = String(row[checkinCol] || '').trim();
      const rawChk = checkinText.toLowerCase();
      if (
        rawChk.includes('เช็คอินแล้ว') ||
        rawChk.includes('เข้าที่นั่งแล้ว') ||
        rawChk === 'y' ||
        rawChk === 'yes' ||
        rawChk === '1' ||
        rawChk === 'true' ||
        rawChk === 'checked' ||
        rawChk === 'attended' ||
        rawChk === 'pass'
      ) {
        seatCheckedIn = true;
      } else if (
        rawChk.includes('ยังไม่') ||
        rawChk === 'n' ||
        rawChk === 'no' ||
        rawChk === '0' ||
        rawChk === 'false'
      ) {
        seatCheckedIn = false;
      }
    }

    let matchedReg = rawCode ? regMap.get(rawCode.toLowerCase()) : undefined;
    if (!matchedReg && rawGroupCode) {
      matchedReg = regMap.get(rawGroupCode.toLowerCase());
    }
    if (!matchedReg && rawName) {
      matchedReg = regMap.get(`name:${normalizeName(rawName)}`);
    }

    let status: 'VALID' | 'DUPLICATE_SEAT' | 'NOT_FOUND' = 'VALID';
    let statusNote = '';

    if (!matchedReg) {
      status = 'NOT_FOUND';
      statusNote = 'ไม่พบรหัสในโครงการนี้';
    } else if (rawSeat) {
      if (usedSeats.has(rawSeat)) {
        status = 'DUPLICATE_SEAT';
        statusNote = `ที่นั่งซ้ำกับรหัส ${usedSeats.get(rawSeat)}`;
      } else {
        usedSeats.set(rawSeat, rawCode || rawGroupCode);
      }
    }

    parsed.push({
      studentCode: matchedReg?.studentCode || rawCode || rawGroupCode,
      studentName: matchedReg?.studentName || (nameCol !== -1 ? row[nameCol] : '') || '-',
      seatNumber: rawSeat,
      seatZone: rawZone || matchedReg?.seatZone || '',
      vasa: rawVasa,
      role: rawRole || matchedReg?.role,
      seatCheckedIn,
      checkinText,
      status,
      statusNote,
    });
  }

  return parsed;
}
