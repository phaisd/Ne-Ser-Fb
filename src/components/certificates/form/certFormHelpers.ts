export interface VerifiedCandidateRecord {
  id?: string;
  applicationNo?: string;
  fullName?: string;
  firstName?: string;
  lastName?: string;
  title?: string;
  major?: string;
  degreeLevel?: string;
  programType?: string;
  nationality?: string;
  country?: string;
  email?: string;
  phone?: string;
  passportNo?: string;
  idCard?: string;
  [key: string]: unknown;
}

export function toDateInputValue(raw?: string): string {
  if (!raw) return '';
  const clean = raw.trim();
  if (!clean) return '';

  const isoMatch = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    let year = parseInt(isoMatch[1], 10);
    if (year > 2400) year -= 543;
    const month = String(parseInt(isoMatch[2], 10)).padStart(2, '0');
    const day = String(parseInt(isoMatch[3], 10)).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  const dmyMatch = clean.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    let year = parseInt(dmyMatch[3], 10);
    if (year > 2400) year -= 543;
    const month = String(parseInt(dmyMatch[2], 10)).padStart(2, '0');
    const day = String(parseInt(dmyMatch[1], 10)).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  const normalized = clean.replace(/\bDCE\b/gi, 'DEC');
  const parsed = new Date(normalized);
  if (!isNaN(parsed.getTime())) {
    let year = parsed.getFullYear();
    if (year > 2400) year -= 543;
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const day = String(parsed.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  return '';
}
