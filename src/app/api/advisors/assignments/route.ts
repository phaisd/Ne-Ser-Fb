import { NextResponse } from 'next/server';
import { apiErrorResponse } from '@/lib/api-error';
import {
  getAdvisorAssignments,
  createAdvisorAssignment,
  updateAdvisorAssignment,
  deleteAdvisorAssignment,
  getStudents,
  getInstructorAccounts,
} from '@/lib/data-store';
import {
  requireAdminOnly,
  requireAdminOrOfficer,
  requireStaffOrInstructor,
  isServerAdminOrOfficer,
} from '@/lib/server-auth-guard';
import {
  buildInstructorLookup,
  findUnassignedActiveStudents,
  isStudentInactiveForAdvising,
  previewAssignmentMatches,
  resolveAdvisorsForStudent,
} from '@/lib/advisor';
import type { AdvisorAssignment } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const auth = requireStaffOrInstructor(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const includeStats = searchParams.get('includeStats') === 'true';
    const includeStudentMap = searchParams.get('includeStudentMap') === 'true';

    const assignments = await getAdvisorAssignments();

    if (!includeStats && !includeStudentMap) {
      return NextResponse.json({
        success: true,
        count: assignments.length,
        data: assignments,
      });
    }

    const [students, instructors] = await Promise.all([
      getStudents(),
      getInstructorAccounts(),
    ]);
    const instructorsById = buildInstructorLookup(instructors);
    const isAdmin = isServerAdminOrOfficer(auth.user);

    const activeStudents = students.filter((s) => !isStudentInactiveForAdvising(s));

    // Resolve per student once so stats & studentMap are 100% consistent
    const studentAdvisorMap: Record<
      string,
      Array<{
        advisorId: string;
        name: string;
        roleType: string;
        mode: string;
        assignmentId: string;
        assignmentTitle: string;
      }>
    > = {};

    const assignmentEffectiveCounts = new Map<string, number>();
    const assignmentInactiveCounts = new Map<string, number>();
    const advisorLoadMap = new Map<string, { advisorId: string; name: string; studentCodes: Set<string> }>();

    for (const stu of students) {
      const inactive = isStudentInactiveForAdvising(stu);
      const summary = resolveAdvisorsForStudent(stu, assignments, instructorsById, {
        includePrivatePhone: isAdmin,
      });

      if (includeStudentMap) {
        studentAdvisorMap[stu.studentCode] = summary.advisors.map((a) => ({
          advisorId: a.advisorId,
          name: a.name,
          roleType: a.roleType,
          mode: a.mode,
          assignmentId: a.assignmentId,
          assignmentTitle: a.assignmentTitle,
        }));
      }

      for (const asgnId of summary.matchedAssignmentIds) {
        if (inactive) {
          assignmentInactiveCounts.set(asgnId, (assignmentInactiveCounts.get(asgnId) || 0) + 1);
        } else {
          assignmentEffectiveCounts.set(asgnId, (assignmentEffectiveCounts.get(asgnId) || 0) + 1);
        }
      }

      if (!inactive) {
        for (const adv of summary.advisors) {
          if (!advisorLoadMap.has(adv.advisorId)) {
            advisorLoadMap.set(adv.advisorId, {
              advisorId: adv.advisorId,
              name: adv.name,
              studentCodes: new Set(),
            });
          }
          advisorLoadMap.get(adv.advisorId)!.studentCodes.add(stu.studentCode);
        }
      }
    }

    const unassignedStudents = findUnassignedActiveStudents(students, assignments, instructorsById).map(
      (s) => ({
        studentCode: s.studentCode,
        fullName: s.fullName || `${s.title || ''} ${s.firstName} ${s.lastName}`.trim(),
        degree: s.degree,
        major: s.major,
        yearLevel: s.yearLevel,
        programType: s.programType,
      })
    );

    const enrichedAssignments = assignments.map((a) => ({
      ...a,
      effectiveStudentCount: assignmentEffectiveCounts.get(a.id) || 0,
      inactiveStudentCount: assignmentInactiveCounts.get(a.id) || 0,
    }));

    const advisorLoad = Array.from(advisorLoadMap.values())
      .map((entry) => ({
        advisorId: entry.advisorId,
        name: entry.name,
        studentCount: entry.studentCodes.size,
      }))
      .sort((a, b) => b.studentCount - a.studentCount);

    return NextResponse.json({
      success: true,
      count: enrichedAssignments.length,
      data: enrichedAssignments,
      ...(includeStats
        ? {
            stats: {
              totalActiveStudents: activeStudents.length,
              assignedActiveStudents: activeStudents.length - unassignedStudents.length,
              unassignedActiveStudentsCount: unassignedStudents.length,
              unassignedStudents: isAdmin ? unassignedStudents : [],
              activeAssignmentsCount: assignments.filter((a) => a.isActive).length,
              fixedYearCount: assignments.filter((a) => a.isActive && a.mode === 'FIXED_YEAR').length,
              cohortCount: assignments.filter((a) => a.isActive && a.mode === 'COHORT_UNTIL_GRAD').length,
              individualCount: assignments.filter((a) => a.isActive && a.mode === 'INDIVIDUAL').length,
              advisorLoad,
            },
          }
        : {}),
      ...(includeStudentMap ? { studentAdvisorMap } : {}),
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const auth = requireAdminOrOfficer(request);
    if (auth.response) return auth.response;

    const body = await request.json();

    // Live Preview Mode (does not persist)
    if (body?.action === 'preview' && body.assignment) {
      const [students, instructors, existing] = await Promise.all([
        getStudents(),
        getInstructorAccounts(),
        getAdvisorAssignments(),
      ]);
      const candidate: AdvisorAssignment = {
        id: body.assignment.id || '__preview__',
        title: body.assignment.title || 'ตัวอย่างกฎใหม่',
        mode: body.assignment.mode || 'FIXED_YEAR',
        roleType: body.assignment.roleType || 'PRIMARY',
        overridePolicy: body.assignment.overridePolicy,
        advisorIds: Array.isArray(body.assignment.advisorIds) ? body.assignment.advisorIds : [],
        criteria: body.assignment.criteria || {},
        isActive: true,
        createdAt: new Date().toISOString(),
        createdBy: auth.user.name || auth.user.email,
        updatedAt: new Date().toISOString(),
      };
      const preview = previewAssignmentMatches(
        candidate,
        existing,
        students,
        buildInstructorLookup(instructors)
      );
      return NextResponse.json({ success: true, preview });
    }

    const { title, mode, roleType, overridePolicy, advisorIds, criteria, orderNumber, effectiveFromYear, effectiveToYear, notes, isActive } =
      body || {};

    if (!title || !String(title).trim()) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุชื่อกลุ่ม/รายการแต่งตั้งอาจารย์ที่ปรึกษา' },
        { status: 400 }
      );
    }
    if (!['FIXED_YEAR', 'COHORT_UNTIL_GRAD', 'INDIVIDUAL'].includes(mode)) {
      return NextResponse.json(
        { success: false, error: 'รูปแบบการมอบหมายไม่ถูกต้อง (ต้องเป็น FIXED_YEAR, COHORT_UNTIL_GRAD หรือ INDIVIDUAL)' },
        { status: 400 }
      );
    }
    if (!Array.isArray(advisorIds) || advisorIds.length === 0) {
      return NextResponse.json(
        { success: false, error: 'กรุณาเลือกอาจารย์ที่ปรึกษาอย่างน้อย 1 รูป/ท่าน' },
        { status: 400 }
      );
    }
    if (mode === 'INDIVIDUAL' && !criteria?.studentCode?.trim()) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสนิสิตสำหรับการมอบหมายแบบรายบุคคล' },
        { status: 400 }
      );
    }
    if (
      mode === 'COHORT_UNTIL_GRAD' &&
      !(criteria?.cohortCodePrefixes?.length > 0) &&
      !(criteria?.pinnedStudentCodes?.length > 0)
    ) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสรุ่น (เช่น 68) หรือเลือกนิสิตเข้ากลุ่มอย่างน้อย 1 ราย' },
        { status: 400 }
      );
    }

    const instructors = await getInstructorAccounts();
    const lookup = buildInstructorLookup(instructors);
    const advisorNamesSnapshot = advisorIds.map((id: string) => lookup.get(id)?.name || id);

    const created = await createAdvisorAssignment({
      title: String(title).trim(),
      mode,
      roleType: roleType || 'PRIMARY',
      overridePolicy,
      advisorIds,
      advisorNamesSnapshot,
      criteria: criteria || {},
      orderNumber: orderNumber ? String(orderNumber).trim() : undefined,
      effectiveFromYear: effectiveFromYear ? String(effectiveFromYear).trim() : undefined,
      effectiveToYear: effectiveToYear ? String(effectiveToYear).trim() : undefined,
      notes: notes ? String(notes).trim() : undefined,
      isActive: isActive !== false,
      createdBy: auth.user.name || auth.user.email,
      updatedBy: auth.user.name || auth.user.email,
    });

    return NextResponse.json(
      {
        success: true,
        data: created,
        message: `บันทึกการแต่งตั้งอาจารย์ที่ปรึกษา "${created.title}" เรียบร้อยแล้ว`,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = requireAdminOrOfficer(request);
    if (auth.response) return auth.response;

    const body = await request.json();
    const { id, ...updates } = body || {};
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุรหัสรายการ (id) ที่ต้องการแก้ไข' },
        { status: 400 }
      );
    }

    if (Array.isArray(updates.advisorIds)) {
      const instructors = await getInstructorAccounts();
      const lookup = buildInstructorLookup(instructors);
      updates.advisorNamesSnapshot = updates.advisorIds.map(
        (aid: string) => lookup.get(aid)?.name || aid
      );
    }

    const updated = await updateAdvisorAssignment(String(id), {
      ...updates,
      updatedBy: auth.user.name || auth.user.email,
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรายการแต่งตั้งอาจารย์ที่ปรึกษาที่ต้องการแก้ไข' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updated,
      message: `อัปเดตข้อมูล "${updated.title}" เรียบร้อยแล้ว`,
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = requireAdminOnly(request);
    if (auth.response) return auth.response;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id')?.trim();
    if (!id) {
      return NextResponse.json(
        { success: false, error: 'กรุณาระบุ id ที่ต้องการลบ' },
        { status: 400 }
      );
    }

    const deleted = await deleteAdvisorAssignment(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, error: 'ไม่พบรายการที่ต้องการลบ' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'ลบรายการแต่งตั้งอาจารย์ที่ปรึกษาเรียบร้อยแล้ว',
    });
  } catch (err: unknown) {
    return apiErrorResponse(err);
  }
}
