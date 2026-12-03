import { NextResponse } from 'next/server';
import { apiErrorResponse, getErrorMessage } from '@/lib/api-error';
import { getSheetsClient } from '@/lib/google-sheets';
import { getSystemSettings, updateSystemSettings, convertGoogleDriveUrl } from '@/lib/data-store';
import { readLocalJson } from '@/services/storageHelper';
import { requireAdminOrOfficer } from '@/lib/server-auth-guard';
import { getEvents } from '@/services/eventService';
import { getEventRegistrations } from '@/services/events/eventRegistrationService';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const auth = requireAdminOrOfficer(request);
  if (auth.response) return auth.response;

  const client = getSheetsClient();
  const configured = !!client;

  if (!configured) {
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
  // Only Admin / Officer can trigger full synchronization with Google Sheets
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
      body = (await request.json()) as { action?: string };
    } catch {
      body = {};
    }

    // Action 1: Pull Settings from Google Sheets (Settings tab)
    if (body.action === 'pull-settings' || body.action === 'pull') {
      const rows = await client.getValues('Settings!A2:C20');
      if (!rows || rows.length === 0) {
        return NextResponse.json({
          success: false,
          error: 'ไม่พบข้อมูลในแท็บ Settings (ตรวจสอบว่ามีแท็บ Settings ใน Google Sheets)',
        }, { status: 404 });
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
        await client.updateValues('Students_Archive!A1:R1', [[
          'รหัสนิสิต',
          'คำนำหน้า',
          'ชื่อ',
          'นามสกุล',
          'ชื่อ-นามสกุล',
          'ชั้นปี',
          'ระดับการศึกษา',
          'ภาควิชา',
          'สาขาวิชา',
          'สถานภาพเดิม',
          'คณะ',
          'เบอร์โทรศัพท์',
          'อีเมล',
          'หลักสูตร',
          'หมายเหตุเดิม',
          'วัน-เวลาที่ย้ายเข้าแฟ้มประวัติ (Deleted At)',
          'ผู้ดำเนินการลบ (Deleted By)',
          'เหตุผลการลบ (Reason)',
        ]]);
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
        const eventHeader = [
          'id',
          'title',
          'eventType',
          'startDate',
          'endDate',
          'eventTime',
          'location',
          'academicYear',
          'semester',
          'maxParticipants',
          'status',
          'targetDegree',
          'targetProgram',
          'coordinatorName',
          'showCoordinator',
          'meditationConfig',
          'seatingConfig',
        ];
        const eventRows = [
          eventHeader,
          ...localEvents.map((evt) => {
            const meditationConfigWithSeating = {
              ...(evt.meditationConfig || {}),
              seatingConfig: evt.seatingConfig || (evt.meditationConfig as any)?.seatingConfig,
            };
            return [
              evt.id || '',
              evt.title || '',
              evt.eventType || 'SPECIAL',
              evt.startDate || '',
              evt.endDate || '',
              evt.eventTime || '',
              evt.location || '',
              evt.academicYear || '2569',
              String(evt.semester || 1),
              String(evt.maxParticipants || 100),
              evt.status || 'ACTIVE',
              evt.targetDegree || 'ALL',
              evt.targetProgram || 'ALL',
              evt.coordinatorName || '',
              evt.showCoordinator !== false ? 'TRUE' : 'FALSE',
              JSON.stringify(meditationConfigWithSeating),
              JSON.stringify(evt.seatingConfig || {}),
            ];
          }),
        ];
        await client.updateValues('Events!A1', eventRows);
      }

      const localRegs = await getEventRegistrations();
      if (localRegs.length > 0) {
        const regHeader = [
          'id',
          'eventId',
          'studentCode',
          'studentName',
          'status',
          'role',
          'major',
          'yearLevel',
          'department',
          'groupName',
          'createdAt',
          'groupNumber',
          'groupSpecificCode',
          'degreeLevel',
          'programType',
          'remarks',
          'attendedAt',
          'dailyAttendance',
          'vipassanaInterviews',
          'attendedDays',
          'extraMeta',
        ];
        const regRows = [
          regHeader,
          ...localRegs.map((r) => {
            const extraMeta: Record<string, unknown> = {};
            if (r.age !== undefined) extraMeta.age = r.age;
            if (r.vasa !== undefined && r.vasa !== '') extraMeta.vasa = r.vasa;
            if (r.seatZone) extraMeta.seatZone = r.seatZone;
            if (r.seatNumber) extraMeta.seatNumber = r.seatNumber;
            if (r.seatCheckinAt) extraMeta.seatCheckinAt = r.seatCheckinAt;
            if (r.seatCheckinBy) extraMeta.seatCheckinBy = r.seatCheckinBy;
            if (r.passedMeditation !== undefined) extraMeta.passedMeditation = r.passedMeditation;
            if (r.finalMeditationResult) extraMeta.finalMeditationResult = r.finalMeditationResult;
            if (r.certificateIssued !== undefined) extraMeta.certificateIssued = r.certificateIssued;
            if (r.certificateDocNo) extraMeta.certificateDocNo = r.certificateDocNo;
            if (r.certificateIssuedAt) extraMeta.certificateIssuedAt = r.certificateIssuedAt;
            if (r.updatedAt) extraMeta.updatedAt = r.updatedAt;
            return [
              r.id || '',
              r.eventId || '',
              r.studentCode || '',
              r.studentName || '',
              r.status || 'REGISTERED',
              r.role || 'STUDENT',
              r.major || '',
              String(r.yearLevel || 1),
              r.department || '',
              r.groupName || '',
              r.createdAt || new Date().toISOString(),
              r.groupNumber !== undefined ? String(r.groupNumber) : '',
              r.groupSpecificCode || '',
              r.degreeLevel || '',
              r.programType || 'THAI',
              r.remarks || '',
              r.attendedAt || '',
              typeof r.dailyAttendance === 'object' ? JSON.stringify(r.dailyAttendance) : (r.dailyAttendance || '{}'),
              typeof r.vipassanaInterviews === 'object' ? JSON.stringify(r.vipassanaInterviews) : (r.vipassanaInterviews || '{}'),
              typeof r.attendedDays === 'object' ? JSON.stringify(r.attendedDays) : (r.attendedDays || '[]'),
              JSON.stringify(extraMeta),
            ];
          }),
        ];
        await client.updateValues('EventRegistrations!A1', regRows);
      }

      return NextResponse.json({
        success: true,
        message: 'ซิงค์ข้อมูลกิจกรรม โครงการวิปัสสนา และการมอบหมายกลุ่มกับ Google Sheets สำเร็จเรียบร้อยแล้ว (ไม่สูญหาย)',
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
    ];
    await client.ensureSheetsExist(requiredTabs);

    const dataDir = path.join(process.cwd(), 'data');

    // Helper to read CSV lines
    const readCsvRows = (filename: string): string[][] => {
      const p = path.join(dataDir, filename);
      if (!fs.existsSync(p)) return [];
      const content = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
      return content
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          return line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        });
    };

    const studentsRows = readCsvRows('students.csv');
    if (studentsRows.length > 0) {
      await client.updateValues('Students!A1', studentsRows);
    }

    const coursesRows = readCsvRows('courses.csv');
    if (coursesRows.length > 0) {
      await client.updateValues('Courses!A1', coursesRows);
    }

    const timetablesRows = readCsvRows('timetables.csv');
    if (timetablesRows.length > 0) {
      await client.updateValues('Timetables!A1', timetablesRows);
    }

    const certRows = readCsvRows('certificate_requests.csv');
    if (certRows.length > 0) {
      await client.updateValues('CertificateRequests!A1', certRows);
    }

    const attRows = readCsvRows('attendance_records.csv');
    if (attRows.length > 0) {
      await client.updateValues('Attendance!A1', attRows);
    }

    const localInstructors = readLocalJson<any[]>('instructors.json', []);
    if (localInstructors.length > 0) {
      const instructorHeader = [
        'id',
        'name',
        'nameEn',
        'email',
        'gmail',
        'department',
        'instructorType',
        'role',
        'isActive',
        'isSuspended',
        'aliases',
        'updatedAt',
      ];
      const instRows = [
        instructorHeader,
        ...localInstructors.map((inst) => [
          inst.id || '',
          inst.name || '',
          inst.nameEn || '',
          inst.email || '',
          inst.gmail || '',
          inst.department || 'คณะพุทธศาสตร์ มจร',
          inst.instructorType || 'อาจารย์ประจำ',
          inst.role || 'INSTRUCTOR',
          inst.isActive !== false ? 'TRUE' : 'FALSE',
          inst.isSuspended ? 'TRUE' : 'FALSE',
          Array.isArray(inst.aliases) ? inst.aliases.join(';') : (inst.aliases || ''),
          inst.updatedAt || inst.createdAt || new Date().toISOString(),
        ]),
      ];
      await client.updateValues('Instructors!A1', instRows);
    }

    const localEvents = await getEvents();
    if (localEvents.length > 0) {
      const eventHeader = [
        'id',
        'title',
        'eventType',
        'startDate',
        'endDate',
        'eventTime',
        'location',
        'academicYear',
        'semester',
        'maxParticipants',
        'status',
        'targetDegree',
        'targetProgram',
        'coordinatorName',
        'showCoordinator',
        'meditationConfig',
        'seatingConfig',
      ];
      const eventRows = [
        eventHeader,
        ...localEvents.map((evt) => {
          const meditationConfigWithSeating = {
            ...(evt.meditationConfig || {}),
            seatingConfig: evt.seatingConfig || (evt.meditationConfig as any)?.seatingConfig,
          };
          return [
            evt.id || '',
            evt.title || '',
            evt.eventType || 'SPECIAL',
            evt.startDate || '',
            evt.endDate || '',
            evt.eventTime || '',
            evt.location || '',
            evt.academicYear || '2569',
            String(evt.semester || 1),
            String(evt.maxParticipants || 100),
            evt.status || 'ACTIVE',
            evt.targetDegree || 'ALL',
            evt.targetProgram || 'ALL',
            evt.coordinatorName || '',
            evt.showCoordinator !== false ? 'TRUE' : 'FALSE',
            JSON.stringify(meditationConfigWithSeating),
            JSON.stringify(evt.seatingConfig || {}),
          ];
        }),
      ];
      await client.updateValues('Events!A1', eventRows);
    }

    const localRegs = await getEventRegistrations();
    if (localRegs.length > 0) {
      const regHeader = [
        'id',
        'eventId',
        'studentCode',
        'studentName',
        'major',
        'yearLevel',
        'department',
        'status',
        'groupName',
        'groupNumber',
        'groupSpecificCode',
        'degreeLevel',
        'programType',
        'dailyAttendance',
        'vipassanaInterviews',
        'attendedDays',
        'role',
        'registeredAt',
      ];
      const regRows = [
        regHeader,
        ...localRegs.map((r) => [
          r.id || '',
          r.eventId || '',
          r.studentCode || '',
          r.studentName || '',
          r.major || '',
          String(r.yearLevel || 1),
          r.department || '',
          r.status || 'REGISTERED',
          r.groupName || '',
          String(r.groupNumber || ''),
          r.groupSpecificCode || '',
          r.degreeLevel || '',
          r.programType || '',
          typeof r.dailyAttendance === 'object' ? JSON.stringify(r.dailyAttendance) : (r.dailyAttendance || '{}'),
          typeof r.vipassanaInterviews === 'object' ? JSON.stringify(r.vipassanaInterviews) : (r.vipassanaInterviews || '{}'),
          typeof r.attendedDays === 'object' ? JSON.stringify(r.attendedDays) : (r.attendedDays || '[]'),
          r.role || 'STUDENT',
          r.createdAt || new Date().toISOString(),
        ]),
      ];
      await client.updateValues('EventRegistrations!A1', regRows);
    }

    // Export System Settings & Logo to 'Settings' tab
    const currentSettings = await getSystemSettings();
    const settingsRows: string[][] = [
      ['Key (ชื่อตัวแปร)', 'Value (ค่าที่กำหนด)', 'Description (คำอธิบาย)'],
      ['logoUrl', currentSettings.logoUrl || '', 'URL รูปภาพโลโก้ หรือ ลิงก์แชร์จาก Google Drive'],
      ['logoEmoji', currentSettings.logoEmoji || '☸️', 'Emoji สัญลักษณ์สำรอง'],
      ['universityNameTh', currentSettings.universityNameTh || '', 'ชื่อมหาวิทยาลัย (ภาษาไทย)'],
      ['universityNameEn', currentSettings.universityNameEn || '', 'ชื่อมหาวิทยาลัย (ภาษาอังกฤษ)'],
      ['facultyNameTh', currentSettings.facultyNameTh || '', 'ชื่อคณะ (ภาษาไทย)'],
      ['facultyNameEn', currentSettings.facultyNameEn || '', 'ชื่อคณะ (ภาษาอังกฤษ)'],
      ['signerNameTh', currentSettings.signerNameTh || '', 'ชื่อคณบดี/ผู้ลงนาม (ภาษาไทย)'],
      ['signerTitleTh', currentSettings.signerTitleTh || '', 'ตำแหน่งผู้ลงนาม (ภาษาไทย)'],
      ['signerNameEn', currentSettings.signerNameEn || '', 'ชื่อคณบดี/ผู้ลงนาม (ภาษาอังกฤษ)'],
      ['signerTitleEn', currentSettings.signerTitleEn || '', 'ตำแหน่งผู้ลงนาม (ภาษาอังกฤษ)'],
      ['contactPhone', currentSettings.contactPhone || '', 'เบอร์โทรศัพท์ติดต่อ'],
      ['contactEmail', currentSettings.contactEmail || '', 'อีเมลติดต่อสถาบัน'],
      ['announcementText', currentSettings.announcementText || '', 'ข้อความประกาศต้อนรับ'],
    ];
    await client.updateValues('Settings!A1', settingsRows);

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
      ],
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}
