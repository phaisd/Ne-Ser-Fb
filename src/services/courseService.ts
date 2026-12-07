import { Course } from '@/types';
import { readLocalJson, writeLocalJson, getSheetsClient } from './storageHelper';
import {
  buildInstructorChangeEntry,
  cloneCourseItemsForTerm,
  CloneCoursesTermOptions,
  shouldCascadeTimetableEntry,
} from '@/lib/courses/courseHistory';

// ----------------- COURSES -----------------

export async function getCourses(): Promise<Course[]> {
  const norm = (s?: string) => String(s || '').replace(/\s+/g, '').toUpperCase();
  const localList = readLocalJson<Course[]>('courses.json', []);
  const localMap = new Map<string, Course>();
  localList.forEach((c) => {
    const yr = String(c.academicYear || '2569').trim();
    const sem = String(c.semester || 1).trim();
    localMap.set(`${c.courseCode}_${c.section || '1'}_${yr}_${sem}`, c);
    localMap.set(`${norm(c.courseCode)}_${c.section || '1'}_${yr}_${sem}`, c);
    localMap.set(`${c.courseCode}_${c.section || '1'}`, c);
    localMap.set(`${norm(c.courseCode)}_${c.section || '1'}`, c);
    if (!localMap.has(c.courseCode)) localMap.set(c.courseCode, c);
    if (!localMap.has(norm(c.courseCode))) localMap.set(norm(c.courseCode), c);
  });

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      const rows = await gClient.getValues('Courses!A2:N');
      if (rows && rows.length > 0) {
        const seen = new Set<string>();
        const uniqueCourses: Course[] = [];

        for (const r of rows) {
          const code = (r[0] || '').trim();
          if (!code) continue;
          const sec = (r[4] || '1').trim();
          const term = (r[5] || '').trim();
          const rowYear = (r[6] || term.split('/')[1] || '2569').trim();
          const rowSem = (r[7] || term.split('/')[0] || '1').trim();
          const dedupKey = `${code}_${sec}_${rowYear}_${rowSem}`;
          if (seen.has(dedupKey)) continue;
          seen.add(dedupKey);

          const local =
            localMap.get(`${code}_${sec}_${rowYear}_${rowSem}`) ||
            localMap.get(`${norm(code)}_${sec}_${rowYear}_${rowSem}`) ||
            localMap.get(`${code}_${sec}`) ||
            localMap.get(code) ||
            localMap.get(`${norm(code)}_${sec}`) ||
            localMap.get(norm(code));
          const isEn = sec === 'EN' || (r[2] && r[2] === r[1]) || /^[A-Za-z0-9\s:,-]+$/.test(r[1] || '');

          let parsedHistory = local?.instructorHistory;
          if (r[13]) {
            try {
              parsedHistory = JSON.parse(r[13]);
            } catch {
              // ignore invalid JSON
            }
          }

          uniqueCourses.push({
            id: local?.id || `crs-${code}-${sec}-${rowYear}-${rowSem}-${uniqueCourses.length}`,
            courseCode: code,
            courseName: r[1] || '',
            courseNameEn: r[2] || '',
            credits: r[3] ? parseInt(r[3], 10) : (local?.credits || 3),
            section: sec,
            term: r[5] || `${rowSem}/${rowYear}`,
            academicYear: rowYear,
            semester: parseInt(rowSem, 10) || (local?.semester || 1),
            room: r[8] || local?.room || '',
            dayOfWeek: r[9] ? parseInt(r[9], 10) : (local?.dayOfWeek || 1),
            startTime: r[10] || local?.startTime || '',
            endTime: r[11] || local?.endTime || '',
            programType: local?.programType || (isEn ? 'ENGLISH' : 'THAI'),
            degreeLevel: local?.degreeLevel || 'ปริญญาตรี',
            instructor: r[12] || local?.instructor || '',
            instructorHistory: parsedHistory,
            major: local?.major || '',
            yearLevel: local?.yearLevel || 1,
            description: local?.description || '',
          });
        }
        return uniqueCourses;
      }
    } catch (err) {
      console.warn('Google Sheets read error for Courses, falling back to local file:', err);
    }
  }

  const seenLocal = new Set<string>();
  return localList.filter((c) => {
    const key = `${c.courseCode || ''}_${c.section || '1'}_${c.academicYear || ''}_${c.semester || ''}_${c.programType || ''}`;
    if (seenLocal.has(key)) return false;
    seenLocal.add(key);
    return true;
  });
}

export async function createCourse(data: Omit<Course, 'id' | 'createdAt' | 'updatedAt'>): Promise<Course> {
  const localList = readLocalJson<Course[]>('courses.json', []);
  const now = new Date().toISOString();
  const newCourse: Course = {
    ...data,
    id: 'crs-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
    credits: Number(data.credits) || 3,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  localList.unshift(newCourse);
  writeLocalJson('courses.json', localList);

  const gClient = getSheetsClient();
  if (gClient) {
    try {
      await gClient.appendValues('Courses!A:L', [[
        newCourse.courseCode,
        newCourse.courseName,
        newCourse.courseNameEn || '',
        String(newCourse.credits || 3),
        newCourse.section || '1',
        newCourse.term || `${newCourse.semester || 1}/${newCourse.academicYear || '2569'}`,
        newCourse.academicYear || '2569',
        String(newCourse.semester || 1),
        newCourse.room || '',
        String(newCourse.dayOfWeek || 1),
        newCourse.startTime || '',
        newCourse.endTime || '',
      ]]);
    } catch (err) {
      console.warn('Google Sheets append course failed:', err);
    }
  }

  return newCourse;
}

export async function updateCourse(
  idOrCode: string,
  updates: Partial<Course>,
  auditMeta?: { changedBy?: string; reason?: string },
): Promise<Course | null> {
  const localList = readLocalJson<Course[]>('courses.json', []);
  const norm = (s?: string) => String(s || '').replace(/\s+/g, '').toUpperCase();

  const cleanId = String(idOrCode || '').trim();
  const targetCode = String(updates.courseCode || '').trim();
  const targetSec = String(updates.section || '').trim();
  const targetName = String(updates.courseName || '').trim();
  const targetYear = updates.academicYear ? String(updates.academicYear).trim() : '';
  const targetSem = updates.semester !== undefined ? Number(updates.semester) : undefined;

  // 1. Exact ID match
  let idx = localList.findIndex((c) => c.id && c.id === cleanId);

  // 2. Match by courseCode (+ optional academicYear/semester & section)
  if (idx === -1 && (targetCode || cleanId)) {
    const codeToSearch = targetCode || cleanId;
    if (targetYear && targetSem !== undefined) {
      idx = localList.findIndex(
        (c) =>
          norm(c.courseCode) === norm(codeToSearch) &&
          String(c.academicYear || '2569').trim() === targetYear &&
          (Number(c.semester) || 1) === targetSem &&
          (!targetSec || String(c.section || '1') === targetSec),
      );
    }
    if (idx === -1 && targetSec) {
      idx = localList.findIndex(
        (c) => norm(c.courseCode) === norm(codeToSearch) && String(c.section || '1') === targetSec
      );
    }
    if (idx === -1) {
      idx = localList.findIndex((c) => norm(c.courseCode) === norm(codeToSearch));
    }
  }

  // 3. Match if cleanId starts with crs- and contains normalized courseCode
  if (idx === -1 && cleanId.startsWith('crs-')) {
    idx = localList.findIndex((c) => norm(cleanId).includes(norm(c.courseCode)));
  }

  // 4. Match by courseName
  if (idx === -1 && targetName) {
    idx = localList.findIndex(
      (c) => c.courseName?.trim() === targetName || (c.courseNameEn && c.courseNameEn.trim() === targetName)
    );
  }

  // 5. If not found in localList (e.g. came from Google Sheets only), create it!
  if (idx === -1) {
    const newCourse: Course = {
      id: cleanId.startsWith('crs-') ? cleanId : `crs-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      courseCode: targetCode || cleanId,
      courseName: targetName || 'รายวิชาใหม่',
      credits: Number(updates.credits) || 3,
      section: targetSec || '1',
      term: updates.term || `${updates.semester || 1}/${updates.academicYear || '2569'}`,
      academicYear: updates.academicYear || '2569',
      semester: Number(updates.semester) || 1,
      room: updates.room || '',
      dayOfWeek: Number(updates.dayOfWeek) || 1,
      startTime: updates.startTime || '09.00',
      endTime: updates.endTime || '11.30',
      instructor: updates.instructor || '',
      primaryTeacherName: updates.primaryTeacherName || updates.instructor || '',
      degreeLevel: updates.degreeLevel || 'ปริญญาตรี',
      programType: updates.programType || 'THAI',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...updates,
    };
    localList.unshift(newCourse);
    writeLocalJson('courses.json', localList);
    idx = 0;
  }

  const current = localList[idx];
  const nextAcademicYear = String(updates.academicYear ?? current.academicYear ?? '2569').trim();
  const nextSemester = Number(updates.semester ?? current.semester ?? 1);
  const nextInstructor = updates.instructor !== undefined ? updates.instructor : current.instructor;

  const changeEntry =
    updates.instructor !== undefined
      ? buildInstructorChangeEntry({
          academicYear: nextAcademicYear,
          semester: nextSemester,
          previousInstructor: current.instructor || current.primaryTeacherName || '',
          newInstructor: nextInstructor || '',
          changedBy: auditMeta?.changedBy,
          reason: auditMeta?.reason,
        })
      : null;

  const existingHistory = Array.isArray(current.instructorHistory) ? current.instructorHistory : [];
  const mergedHistory = changeEntry ? [changeEntry, ...existingHistory] : existingHistory;

  const updated: Course = {
    ...current,
    ...updates,
    academicYear: nextAcademicYear,
    semester: nextSemester,
    term: updates.term || `${nextSemester}/${nextAcademicYear}`,
    credits: updates.credits !== undefined ? Number(updates.credits) : current.credits,
    instructorHistory: mergedHistory,
    updatedAt: new Date().toISOString(),
  };

  localList[idx] = updated;
  writeLocalJson('courses.json', localList);

  // Cascade update ONLY to timetables matching the same academicYear & semester so past years stay intact
  try {
    const timetables = readLocalJson<Array<{
      academicYear?: string | number;
      semester?: number | string;
      updatedAt?: string;
      scheduleData?: Array<{
        id?: string;
        courseCode?: string;
        courseName?: string;
        instructor?: string;
        room?: string;
        dayOfWeek?: number | string;
        startTime?: string;
        endTime?: string;
      }>;
    }>>('timetables.json', []);
    let ttChanged = false;
    const curNorm = norm(current.courseCode);
    const updNorm = norm(updated.courseCode);

    timetables.forEach((tt) => {
      if (!shouldCascadeTimetableEntry(tt.academicYear !== undefined ? String(tt.academicYear) : undefined, tt.semester, updated.academicYear, updated.semester)) {
        return;
      }
      if (Array.isArray(tt.scheduleData)) {
        tt.scheduleData.forEach((s: { courseCode?: string; courseName?: string; instructor?: string; room?: string; dayOfWeek?: number | string; startTime?: string; endTime?: string }) => {
          const sNorm = norm(s.courseCode);
          const isCodeMatch = sNorm === curNorm || sNorm === updNorm;
          const isNameMatch =
            s.courseName &&
            (s.courseName.trim() === current.courseName?.trim() ||
              s.courseName.trim() === updated.courseName?.trim());

          if (isCodeMatch || isNameMatch) {
            if (updates.instructor !== undefined) {
              s.instructor = updates.instructor;
            }
            if (updates.room !== undefined) {
              s.room = updates.room;
            }
            if (updates.dayOfWeek !== undefined) {
              s.dayOfWeek = Number(updates.dayOfWeek);
            }
            if (updates.startTime !== undefined) {
              s.startTime = updates.startTime;
            }
            if (updates.endTime !== undefined) {
              s.endTime = updates.endTime;
            }
            if (updates.courseName !== undefined) {
              s.courseName = updates.courseName;
            }
            ttChanged = true;
          }
        });
      }
    });

    if (ttChanged) {
      writeLocalJson('timetables.json', timetables);
    }
  } catch (err) {
    console.warn('Failed to cascade update to timetables:', err);
  }

  const gClient = getSheetsClient();
  if (gClient) {
    // 1. Update Courses sheet (matching courseCode + academicYear + semester so past terms are preserved)
    try {
      const rows = await gClient.getValues('Courses!A2:H');
      if (rows && rows.length > 0) {
        const curNorm = norm(current.courseCode);
        const updYear = String(updated.academicYear || '2569').trim();
        const updSem = String(updated.semester || 1).trim();

        let rowIndex = rows.findIndex(
          (r) =>
            norm(r[0]) === curNorm &&
            String(r[6] || '2569').trim() === updYear &&
            String(r[7] || '1').trim() === updSem
        );
        if (rowIndex === -1) {
          rowIndex = rows.findIndex((r) => norm(r[0]) === curNorm);
        }

        if (rowIndex !== -1) {
          const sheetRowNum = rowIndex + 2;
          await gClient.updateValues(`Courses!A${sheetRowNum}:N${sheetRowNum}`, [toCourseSheetRow(updated)]);
        }
      }
    } catch (err) {
      console.warn('Google Sheets update course failed:', err);
    }

    // 2. Cascade update to Timetables sheet in Google Sheets ONLY for matching academicYear & semester
    try {
      if (updates.instructor !== undefined || updates.room !== undefined) {
        const ttRows = await gClient.getValues('Timetables!A2:K');
        if (ttRows && ttRows.length > 0) {
          const curNorm = norm(current.courseCode);
          for (let i = 0; i < ttRows.length; i++) {
            const rYear = ttRows[i][0];
            const rSem = ttRows[i][1];
            const rCode = norm(ttRows[i][4]); // Column E is courseCode
            if (
              rCode === curNorm &&
              shouldCascadeTimetableEntry(rYear, rSem, updated.academicYear, updated.semester)
            ) {
              const rowNum = i + 2;
              if (updates.instructor !== undefined) {
                await gClient.updateValues(`Timetables!K${rowNum}`, [[updates.instructor]]);
              }
              if (updates.room !== undefined) {
                await gClient.updateValues(`Timetables!J${rowNum}`, [[updates.room]]);
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn('Google Sheets update timetables failed:', err);
    }
  }

  return updated;
}

export async function deleteCourse(idOrCode: string): Promise<boolean> {
  const localList = readLocalJson<Course[]>('courses.json', []);
  const initialLen = localList.length;

  const target = localList.find((c) => c.id === idOrCode) || localList.find((c) => c.courseCode === idOrCode);
  if (!target) return false;

  const targetId = target.id;
  const targetCode = target.courseCode;

  // Filter out: prioritize matching by ID if targetId is defined, otherwise by courseCode
  const filtered = localList.filter((c) => (targetId ? c.id !== targetId : c.courseCode !== targetCode));
  if (filtered.length === initialLen) return false;

  writeLocalJson('courses.json', filtered);

  // Cascade delete from timetables if schedule item matches
  try {
    const timetables = readLocalJson<Array<{
      academicYear?: string | number;
      semester?: number | string;
      updatedAt?: string;
      scheduleData?: Array<{
        id?: string;
        courseCode?: string;
        courseName?: string;
        instructor?: string;
        room?: string;
        dayOfWeek?: number | string;
        startTime?: string;
        endTime?: string;
      }>;
    }>>('timetables.json', []);
    let ttChanged = false;
    timetables.forEach((tt) => {
      if (Array.isArray(tt.scheduleData)) {
        const prevLen = tt.scheduleData.length;
        tt.scheduleData = tt.scheduleData.filter((s: { courseCode?: string; id?: string }) => s.courseCode !== targetCode && s.id !== targetId);
        if (tt.scheduleData.length !== prevLen) {
          ttChanged = true;
          tt.updatedAt = new Date().toISOString();
        }
      }
    });
    if (ttChanged) {
      writeLocalJson('timetables.json', timetables);
    }
  } catch (err) {
    console.warn('Failed to cascade delete from timetables:', err);
  }

  // Google Sheets sync
  const gClient = getSheetsClient();
  if (gClient && targetCode) {
    try {
      const rows = await gClient.getValues('Courses!A2:A');
      if (rows && rows.length > 0) {
        const rowIndex = rows.findIndex((r) => r[0] === targetCode);
        if (rowIndex !== -1) {
          const sheetRowNum = rowIndex + 2;
          await gClient.clearValues(`Courses!A${sheetRowNum}:L${sheetRowNum}`);
        }
      }
    } catch (err) {
      console.warn('Google Sheets delete course failed:', err);
    }
  }

  return true;
}

export async function importCoursesBatch(
  newCourses: Partial<Course>[],
  mode: 'APPEND' | 'UPSERT' = 'UPSERT'
): Promise<{ added: number; updated: number; total: number }> {
  const localList = readLocalJson<Course[]>('courses.json', []);
  const now = new Date().toISOString();
  let added = 0;
  let updated = 0;

  for (const item of newCourses) {
    if (!item.courseCode || !item.courseName) continue;
    const cleanCode = item.courseCode.trim();
    const cleanSec = (item.section || '1').trim();
    const itemYear = String(item.academicYear || '2569').trim();
    const itemSem = Number(item.semester) || 1;

    const existingIdx = mode === 'UPSERT'
      ? localList.findIndex(
          (c) =>
            c.courseCode === cleanCode &&
            (c.section || '1') === cleanSec &&
            String(c.academicYear || '2569').trim() === itemYear &&
            (Number(c.semester) || 1) === itemSem,
        )
      : -1;

    const courseObj: Course = {
      id: existingIdx !== -1 && localList[existingIdx].id ? localList[existingIdx].id : 'crs-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
      courseCode: cleanCode,
      courseName: item.courseName.trim(),
      courseNameEn: item.courseNameEn?.trim() || '',
      credits: Number(item.credits) || 3,
      programType: item.programType === 'ENGLISH' || cleanSec === 'EN' ? 'ENGLISH' : 'THAI',
      degreeLevel: item.degreeLevel || 'ปริญญาตรี',
      faculty: item.faculty || 'คณะพุทธศาสตร์',
      department: item.department || '',
      major: item.major || 'พระพุทธศาสนา',
      yearLevel: Number(item.yearLevel) || 1,
      section: cleanSec,
      term: item.term || `${item.semester || 1}/${item.academicYear || '2569'}`,
      academicYear: item.academicYear || '2569',
      semester: Number(item.semester) || 1,
      room: item.room || '',
      dayOfWeek: Number(item.dayOfWeek) || 1,
      startTime: item.startTime || '09.00',
      endTime: item.endTime || '11.30',
      instructor: item.instructor || '',
      description: item.description || '',
      isActive: true,
      createdAt: existingIdx !== -1 && localList[existingIdx].createdAt ? localList[existingIdx].createdAt : now,
      updatedAt: now,
    };

    if (existingIdx !== -1) {
      localList[existingIdx] = { ...localList[existingIdx], ...courseObj };
      updated++;
    } else {
      localList.push(courseObj);
      added++;
    }
  }

  writeLocalJson('courses.json', localList);

  // Sync to Google Sheets if available
  const gClient = getSheetsClient();
  if (gClient && added > 0) {
    try {
      const rowsToAppend = localList.slice(-added).map(toCourseSheetRow);
      await gClient.appendValues('Courses!A:L', rowsToAppend);
    } catch (err) {
      console.warn('Google Sheets append batch failed:', err);
    }
  }

  return { added, updated, total: localList.length };
}

function toCourseSheetRow(c: Course): string[] {
  return [
    c.courseCode,
    c.courseName,
    c.courseNameEn || '',
    String(c.credits || 3),
    c.section || '1',
    c.term || `${c.semester || 1}/${c.academicYear || '2569'}`,
    c.academicYear || '2569',
    String(c.semester || 1),
    c.room || '',
    String(c.dayOfWeek || 1),
    c.startTime || '',
    c.endTime || '',
    c.instructor || '',
    Array.isArray(c.instructorHistory) && c.instructorHistory.length > 0
      ? JSON.stringify(c.instructorHistory)
      : '',
  ];
}

/**
 * Clone all courses from one academic year/semester into a target academic year/semester
 * without altering historical records, skipping duplicates that already exist in target term.
 */
export async function cloneCoursesTerm(options: CloneCoursesTermOptions): Promise<{
  cloned: number;
  skipped: number;
  totalSource: number;
  total: number;
  courses: Course[];
}> {
  const allCurrentCourses = await getCourses();
  const localList = readLocalJson<Course[]>('courses.json', []);
  const sourceBase = allCurrentCourses.length > 0 ? allCurrentCourses : localList;
  const result = cloneCourseItemsForTerm(sourceBase, options);

  if (result.clonedCourses.length > 0) {
    const nextList = [...result.clonedCourses, ...localList];
    writeLocalJson('courses.json', nextList);

    const gClient = getSheetsClient();
    if (gClient) {
      try {
        const rowsToAppend = result.clonedCourses.map(toCourseSheetRow);
        await gClient.appendValues('Courses!A:N', rowsToAppend);
      } catch (err) {
        console.warn('Google Sheets clone term append failed:', err);
      }
    }

    return {
      cloned: result.clonedCourses.length,
      skipped: result.skippedCount,
      totalSource: result.sourceCount,
      total: nextList.length,
      courses: result.clonedCourses,
    };
  }

  return {
    cloned: 0,
    skipped: result.skippedCount,
    totalSource: result.sourceCount,
    total: sourceBase.length,
    courses: [],
  };
}

// Re-export timetable & instructor directory functions from timetableService for backward compatibility
export {
  formatTimeSlotString,
  parseTimetableMetadata,
  getTimetables,
  getInstructors,
} from './timetableService';
