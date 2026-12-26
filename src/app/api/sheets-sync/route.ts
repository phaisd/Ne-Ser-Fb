import path from 'path';
import { NextResponse } from 'next/server';
import { apiErrorResponse, getErrorMessage } from '@/lib/api-error';
import { getSheetsClient } from '@/lib/google-sheets';
import { getSystemSettings, updateSystemSettings, convertGoogleDriveUrl } from '@/lib/data-store';
import { readLocalJson } from '@/services/storageHelper';
import { requireAdminOrOfficer } from '@/lib/server-auth-guard';
import { getEvents } from '@/services/eventService';
import { getEventRegistrations } from '@/services/events/eventRegistrationService';
import { getAdvisorAssignments, getAdvisingLogs } from '@/services/advisorService';
import type { InstructorAccount } from '@/types';
import {
  STUDENTS_ARCHIVE_HEADERS,
  buildAdvisorAssignmentSheetRows,
  buildAdvisingLogSheetRows,
  buildEventSheetRows,
  buildEventRegistrationSheetRows,
  buildInstructorSheetRows,
  buildSettingsSheetRows,
  readCsvRowsFromDataDir,
} from './handlers/sheetsSerializers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = requireAdminOrOfficer(request);
  if (auth.response) return auth.response;

  const client = getSheetsClient();
  if (!client) {
    return NextResponse.json({
      configured: false,
      message: 'ยังไม่ได้ตั้งค่า Google Sheets API ใน .env.local',
      envStatus: {
        GOOGLE_SHEET_ID: !!process.env.GOOGLE_SHEET_ID,
        GOOGLE_SERVICE_ACCOUNT_EMAIL: !!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
        GOOGLE_PRIVATE_KEY: !!process.env.GOOGLE_PRIVATE_KEY,
      },
    });
  }

  try {
    const meta = await client.testConnection();
    return NextResponse.json({
      configured: true,
      connected: true,
      spreadsheetTitle: meta.title,
      sheets: meta.sheets,
    });
  } catch (err: unknown) {
    return NextResponse.json({
      configured: true,
      connected: false,
      error: getErrorMessage(err),
    });
  }
}

export async function POST(request: Request) {
  const auth = requireAdminOrOfficer(request);
  if (auth.response) return auth.response;

  const client = getSheetsClient();
  if (!client) {
    return NextResponse.json(
      { success: false, error: 'Google Sheets ยังไม่ได้กำหนดค่าใน .env.local' },
      { status: 400 }
    );
  }

  try {
    let body: { action?: string; sheetName?: string } = {};
    try {
      body = (await request.json()) as { action?: string; sheetName?: string };
    } catch {
      body = {};
    }

    // Action 1: Pull Settings from Google Sheets (Settings tab)
    if (body.action === 'pull-settings' || body.action === 'pull') {
      const rows = await client.getValues('Settings!A2:C20');
      if (!rows || rows.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: 'ไม่พบข้อมูลในแท็บ Settings (ตรวจสอบว่ามีแท็บ Settings ใน Google Sheets)',
          },
          { status: 404 }
        );
      }

      const updates: Record<string, string> = {};
      for (const row of rows) {
        const key = row[0]?.trim();
        let val = (row[1] || '').trim();
        if (!key) continue;
        if (key === 'logoUrl' && val) {
          val = convertGoogleDriveUrl(val);
        }
        updates[key] = val;
      }

      const updated = await updateSystemSettings(updates);
      return NextResponse.json({
        success: true,
        data: updated,
        message: 'ดึงการตั้งค่าและโลโก้จากแท็บ Settings ใน Google Sheets เรียบร้อยแล้ว!',
      });
    }

    // Action 1.5: Ensure and Initialize Students_Archive Tab
    if (body.action === 'init-archive' || body.action === 'ensure-archive') {
      await client.ensureSheetsExist(['Students_Archive']);
      const archiveRows = await client.getValues('Students_Archive!A1:A2');
      if (!archiveRows || archiveRows.length === 0 || !archiveRows[0] || archiveRows[0].length === 0) {
        await client.updateValues('Students_Archive!A1:R1', [STUDENTS_ARCHIVE_HEADERS]);
      }
      return NextResponse.json({
        success: true,
        message: 'สร้างและตั้งค่าหัวตารางแท็บ Students_Archive บน Google Sheets เรียบร้อยแล้ว!',
      });
    }

    // Action 1.6: Specific Sync for Events & Vipassana Meditation Groups (Non-destructive)
    if (body.sheetName === 'Events') {
      await client.ensureSheetsExist(['Events', 'EventRegistrations']);
      const localEvents = await getEvents();
      if (localEvents.length > 0) {
        await client.updateValues('Events!A1', buildEventSheetRows(localEvents));
      }

      const localRegs = await getEventRegistrations();
      if (localRegs.length > 0) {
        await client.updateValues('EventRegistrations!A1', buildEventRegistrationSheetRows(localRegs));
      }

      return NextResponse.json({
        success: true,
        message:
          'ซิงค์ข้อมูลกิจกรรม โครงการวิปัสสนา และการมอบหมายกลุ่มกับ Google Sheets สำเร็จเรียบร้อยแล้ว (ไม่สูญหาย)',
      });
    }

    // Action 2: Standard Initial Export to Google Sheets
    const requiredTabs = [
      'Students',
      'Students_Archive',
      'Admissions',
      'Courses',
      'Timetables',
      'CertificateRequests',
      'Attendance',
      'Instructors',
      'Settings',
      'Events',
      'EventRegistrations',
      'AdvisorAssignments',
      'AdvisingLogs',
    ];
    await client.ensureSheetsExist(requiredTabs);

    const dataDir = path.join(process.cwd(), 'data');
    const csvSyncTargets: Array<[string, string]> = [
      ['students.csv', 'Students!A1'],
      ['courses.csv', 'Courses!A1'],
      ['timetables.csv', 'Timetables!A1'],
      ['certificate_requests.csv', 'CertificateRequests!A1'],
      ['attendance_records.csv', 'Attendance!A1'],
    ];

    for (const [csvFile, targetRange] of csvSyncTargets) {
      const rows = readCsvRowsFromDataDir(dataDir, csvFile);
      if (rows.length > 0) {
        await client.updateValues(targetRange, rows);
      }
    }

    const localInstructors = readLocalJson<InstructorAccount[]>('instructors.json', []);
    if (localInstructors.length > 0) {
      await client.updateValues('Instructors!A1', buildInstructorSheetRows(localInstructors));
    }

    const localEvents = await getEvents();
    if (localEvents.length > 0) {
      await client.updateValues('Events!A1', buildEventSheetRows(localEvents));
    }

    const localRegs = await getEventRegistrations();
    if (localRegs.length > 0) {
      await client.updateValues('EventRegistrations!A1', buildEventRegistrationSheetRows(localRegs));
    }

    const localAdvisorAssignments = await getAdvisorAssignments();
    if (localAdvisorAssignments.length > 0) {
      await client.updateValues(
        'AdvisorAssignments!A1',
        buildAdvisorAssignmentSheetRows(localAdvisorAssignments)
      );
    }

    const localAdvisingLogs = await getAdvisingLogs();
    if (localAdvisingLogs.length > 0) {
      await client.updateValues(
        'AdvisingLogs!A1',
        buildAdvisingLogSheetRows(localAdvisingLogs)
      );
    }

    const currentSettings = await getSystemSettings();
    await client.updateValues('Settings!A1', buildSettingsSheetRows(currentSettings));

    return NextResponse.json({
      success: true,
      message: 'ซิงค์ข้อมูลเริ่มต้นทั้งหมดรวมแท็บ Settings เข้าสู่ Google Sheets สำเร็จเรียบร้อยแล้ว!',
      syncedTabs: [
        'Students',
        'Courses',
        'Timetables',
        'CertificateRequests',
        'Attendance',
        'Instructors',
        'Settings',
        'Events',
        'EventRegistrations',
        'AdvisorAssignments',
        'AdvisingLogs',
      ],
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}
