import type { EventRegistration } from '@/types/event';

export interface ResolveInterviewMasterParams {
  selectedGroup: number | 'ALL';
  groupMasters: string[];
  loggedInUserName?: string | null;
  groupSavedMasterName?: string | null;
}

/**
 * Resolve the default Vipassana Master (ผู้สอบอารมณ์) for the currently selected group.
 *
 * Priority when a specific group is selected:
 * 1. If the group has assigned Vipassana Masters in meditationConfig.groupAssignments:
 *    - Prefer the master whose name matches the currently logged-in user (useful when a group has 2+ masters).
 *    - Otherwise use the group's primary assigned master (first entry).
 * 2. Otherwise, fall back to a previously saved meditationMasterName from THIS group's session records.
 * 3. Otherwise, fall back to the logged-in user's clean name.
 */
export function resolveInterviewMasterForGroup({
  selectedGroup,
  groupMasters,
  loggedInUserName,
  groupSavedMasterName,
}: ResolveInterviewMasterParams): string {
  const cleanUser = String(loggedInUserName || '')
    .replace(/\s*\(.*?\)\s*$/, '')
    .trim();
  const cleanedMasters = (groupMasters || [])
    .map((m) => String(m || '').trim())
    .filter(Boolean);

  if (selectedGroup !== 'ALL' && cleanedMasters.length > 0) {
    if (cleanUser) {
      const matched = cleanedMasters.find(
        (m) => m.includes(cleanUser) || cleanUser.includes(m)
      );
      if (matched) return matched;
    }
    return cleanedMasters[0];
  }

  if (groupSavedMasterName && groupSavedMasterName.trim()) {
    return groupSavedMasterName.trim();
  }

  return cleanUser;
}

/**
 * Find a previously saved meditationMasterName scoped strictly to the selected group and session.
 */
export function findSavedMasterNameForGroup(
  registrations: EventRegistration[],
  selectedGroup: number | 'ALL',
  selectedSession: number
): string | null {
  const sessionKey = `s${selectedSession}`;
  for (const r of registrations) {
    const gNum =
      r.groupNumber || (r.groupName ? parseInt(r.groupName.replace(/\D/g, ''), 10) : undefined);
    if (selectedGroup !== 'ALL' && gNum !== selectedGroup) continue;
    const savedName = r.vipassanaInterviews?.[sessionKey]?.meditationMasterName?.trim();
    if (savedName) return savedName;
  }
  return null;
}

/**
 * Filter interview rows to save so saving a single group never overwrites other groups' master names.
 */
export function filterInterviewRowsForSave<T extends { groupNumber?: number }>(
  rows: T[],
  selectedGroup: number | 'ALL'
): T[] {
  if (selectedGroup === 'ALL') return rows;
  return rows.filter((r) => r.groupNumber === selectedGroup);
}
