'use client';

import { useState, useMemo, useCallback } from 'react';
import QRCode from 'qrcode';
import { UserAccount, TimetableItem, Course, Student, UserRole } from '@/types';
import { getErrorMessage, TeachingSlipCourseRow } from '@/lib/utils';
import { toast } from '@/lib/toast';
import { confirmDialog } from '@/lib/confirm';
import type {
  ExistingInstructorMatch,
  ProvisionCandidate,
} from '@/components/admin/modals/AutoProvisionModal';
import type { NewUserFormData } from '@/components/admin/modals/AddUserModal';
import type { EditUserFormState } from '@/components/admin/modals/EditUserModal';
import {
  buildCoursesForInstructor,
  buildInstructorLineMessage,
  filterAdminUsers,
  type AdminUserFilterItem,
} from './userManagementHelpers';

export type { AdminUserFilterItem };

interface UseAdminUsersOptions {
  isOfficer: boolean;
  loadData: () => Promise<void> | void;
  setActionSuccess: (msg: string | null) => void;
  timetablesList: TimetableItem[];
  coursesList: Course[];
  studentsList?: (Student & { gmail?: string })[];
  availableAcademicYears?: string[];
}

export function useAdminUsers({
  isOfficer,
  loadData,
  setActionSuccess,
  timetablesList,
  coursesList,
  studentsList = [],
  availableAcademicYears = ['2569'],
}: UseAdminUsersOptions) {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<string>('ALL');
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  // Auto-Provision Instructors from Timetables States
  const [isScanningInstructors, setIsScanningInstructors] = useState<boolean>(false);
  const [provisionModal, setProvisionModal] = useState<{
    isOpen: boolean;
    totalTimetableInstructors: number;
    existingCount: number;
    newCount: number;
    alreadyExisting: ExistingInstructorMatch[];
    candidates: ProvisionCandidate[];
  }>({
    isOpen: false,
    totalTimetableInstructors: 0,
    existingCount: 0,
    newCount: 0,
    alreadyExisting: [],
    candidates: [],
  });
  const [isSubmittingProvision, setIsSubmittingProvision] = useState<boolean>(false);
  const [showExistingList, setShowExistingList] = useState<boolean>(false);

  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    name: '',
    nameEn: '',
    email: '',
    gmail: '',
    aliasesText: '',
    instructorType: 'อาจารย์ประจำ',
    department: 'คณะพุทธศาสตร์ มจร',
    ecclesiasticalTitle: '',
    contactAddress: '',
    role: 'INSTRUCTOR' as UserRole,
    isActingOfficer: false,
    isProjectCoordinator: false,
  });
  const [editUserSaving, setEditUserSaving] = useState(false);

  // Teaching assignment slip & LINE copy state
  const [teachingSlipUser, setTeachingSlipUser] = useState<UserAccount | null>(null);
  const [teachingSlipQr, setTeachingSlipQr] = useState<string | null>(null);
  const [copiedLineUserId, setCopiedLineUserId] = useState<string | null>(null);
  const [isBatchTeachingSlipOpen, setIsBatchTeachingSlipOpen] = useState(false);
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);

  const [newUserForm, setNewUserForm] = useState<NewUserFormData>({
    name: '',
    nameEn: '',
    email: '',
    gmail: '',
    instructorType: 'อาจารย์ประจำ',
    department: 'คณะพุทธศาสตร์ มจร',
    ecclesiasticalTitle: '',
    contactAddress: '',
    role: 'INSTRUCTOR' as UserRole,
    isActingOfficer: false,
    password: 'mcu123456',
  });

  const handleUpdateRole = async (
    userId: string,
    newRole: UserRole
  ) => {
    if (isOfficer) {
      toast.warning(
        'เจ้าหน้าที่ (OFFICER) ไม่มีสิทธิ์ในการปรับเปลี่ยนระดับสิทธิ์ของผู้ใช้งาน กรุณาติดต่อ Super Admin'
      );
      return;
    }

    // Optimistic local state update for instant role badge and group counter response
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== userId) return u;
        if (newRole === 'ACTING_OFFICER') {
          return {
            ...u,
            role: 'INSTRUCTOR',
            isActingOfficer: true,
            instructorType:
              u.instructorType && !u.instructorType.includes('ผู้ช่วย')
                ? 'ผู้ช่วยเจ้าหน้าที่ (ผู้ช่วยงาน)'
                : u.instructorType,
          };
        }
        return {
          ...u,
          role: newRole,
          isActingOfficer: false,
        };
      })
    );

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update-role', userId, newRole }),
      });
      const data = await res.json();
      if (data.success) {
        setActionSuccess(`อัปเดตบทบาทผู้ใช้งานเป็น ${newRole} สำเร็จ`);
        loadData();
      } else {
        toast.error(data.error || 'ไม่สามารถอัปเดตบทบาทผู้ใช้งานได้');
        loadData();
      }
    } catch (e: unknown) {
      toast.error(getErrorMessage(e));
      loadData();
    }
  };

  const handleToggleActingOfficer = async (
    userId: string,
    isActingOfficer: boolean,
    userName: string,
    userType: 'STUDENT' | 'INSTRUCTOR' = 'INSTRUCTOR'
  ) => {
    if (isOfficer) {
      toast.warning(
        'เฉพาะผู้ดูแลระบบ (Admin / Super Admin) เท่านั้นที่สามารถกำหนดหรือยกเลิกสิทธิ์ช่วยงานเจ้าหน้าที่ได้'
      );
      return;
    }

    // Optimistic local state update for instant checkbox responsiveness
    if (userType === 'INSTRUCTOR') {
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, isActingOfficer } : u))
      );
    }

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle-acting-officer',
          userId,
          isActingOfficer,
          userType,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionSuccess(
          data.message ||
            (isActingOfficer
              ? `☑️ กำหนดสิทธิ์ "ช่วยงานเจ้าหน้าที่" ให้แก่ ${userName} สำเร็จ`
              : `ยกเลิกสิทธิ์ "ช่วยงานเจ้าหน้าที่" ของ ${userName} สำเร็จ`)
        );
        loadData();
      } else {
        toast.error(data.error || 'ไม่สามารถอัปเดตสิทธิ์ช่วยงานเจ้าหน้าที่ได้');
        loadData();
      }
    } catch (e: unknown) {
      toast.error(getErrorMessage(e));
      loadData();
    }
  };

  const handleScanTimetables = async () => {
    setIsScanningInstructors(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'scan-timetables' }),
      });
      const data = await res.json();
      if (data.success) {
        setProvisionModal({
          isOpen: true,
          totalTimetableInstructors: data.totalTimetableInstructors || 0,
          existingCount: data.existingCount || 0,
          newCount: data.newCount || 0,
          alreadyExisting: data.alreadyExisting || [],
          candidates: ((data.candidates || []) as ProvisionCandidate[]).map((c) => ({ ...c, selected: true })),
        });
        setShowExistingList(false);
      } else {
        toast.error('เกิดข้อผิดพลาดในการสแกน: ' + (data.error || 'ไม่สามารถสแกนได้'));
      }
    } catch (err: unknown) {
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อ: ' + getErrorMessage(err));
    } finally {
      setIsScanningInstructors(false);
    }
  };

  const handleToggleCandidateSelect = (idx: number) => {
    setProvisionModal((prev) => {
      const nextCand = [...prev.candidates];
      nextCand[idx] = { ...nextCand[idx], selected: !nextCand[idx].selected };
      return { ...prev, candidates: nextCand };
    });
  };

  const handleUpdateCandidateField = (idx: number, field: string, val: string) => {
    setProvisionModal((prev) => {
      const nextCand = [...prev.candidates];
      nextCand[idx] = { ...nextCand[idx], [field]: val };
      return { ...prev, candidates: nextCand };
    });
  };

  const handleConfirmBatchProvision = async () => {
    const selected = provisionModal.candidates.filter((c) => c.selected);
    if (selected.length === 0) {
      toast.warning('กรุณาเลือกอาจารย์ใหม่อย่างน้อย 1 ท่านเพื่อสร้างบัญชี');
      return;
    }

    setIsSubmittingProvision(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'batch-provision-instructors',
          candidates: selected,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(data.message || `สร้างบัญชีอาจารย์ใหม่สำเร็จ ${data.createdCount} ท่าน`);
        setProvisionModal((prev) => ({ ...prev, isOpen: false }));
        loadData();
      } else {
        toast.error('เกิดข้อผิดพลาด: ' + (data.error || 'ไม่สามารถสร้างบัญชีได้'));
      }
    } catch (err: unknown) {
      toast.error('เกิดข้อผิดพลาดในการเชื่อมต่อ: ' + getErrorMessage(err));
    } finally {
      setIsSubmittingProvision(false);
    }
  };

  const handleStartEditUser = (user: UserAccount) => {
    setEditingUser(user);
    setEditUserForm({
      name: user.name || '',
      nameEn: user.nameEn || '',
      email: user.email || '',
      gmail: user.gmail || '',
      aliasesText: Array.isArray(user.aliases) ? user.aliases.join(', ') : '',
      instructorType: user.instructorType || 'อาจารย์ประจำ',
      department: user.department || 'คณะพุทธศาสตร์ มจร',
      ecclesiasticalTitle: user.ecclesiasticalTitle || '',
      contactAddress: user.contactAddress || '',
      role: user.role || 'INSTRUCTOR',
      isActingOfficer: Boolean(user.isActingOfficer),
      isProjectCoordinator: Boolean(user.isProjectCoordinator),
    });
  };

  const handleSaveEditUser = async (e: React.FormEvent, customData?: EditUserFormState) => {
    e.preventDefault();
    if (!editingUser) return;
    const activeForm = customData || editUserForm;
    const primaryEmail = (activeForm.email || activeForm.gmail || '').trim();
    if (!primaryEmail) {
      toast.warning('กรุณากรอกอีเมลสำหรับเข้าสู่ระบบ (Gmail หรือ @mcu.ac.th)');
      return;
    }
    setEditUserSaving(true);
    try {
      const aliases = activeForm.aliasesText
        ? activeForm.aliasesText.split(',').map((s: string) => s.trim()).filter(Boolean)
        : (editingUser.aliases || []);

      const roleToSave = isOfficer ? 'INSTRUCTOR' : activeForm.role;

      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-profile',
          userId: editingUser.id,
          updates: {
            ...activeForm,
            id: editingUser.id,
            previousEmail: editingUser.email,
            previousGmail: editingUser.gmail,
            previousName: editingUser.name,
            role: roleToSave,
            email: activeForm.email?.trim() || primaryEmail,
            gmail: activeForm.gmail?.trim() || (primaryEmail.endsWith('@gmail.com') ? primaryEmail : ''),
            aliases,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionSuccess(`แก้ไขข้อมูลโปรไฟล์และอีเมลของ ${activeForm.name} สำเร็จ`);
        setEditingUser(null);
        await loadData();
      } else {
        toast.error(data.error || 'ไม่สามารถแก้ไขข้อมูลได้');
      }
    } catch (e: unknown) {
      toast.error(getErrorMessage(e));
    } finally {
      setEditUserSaving(false);
    }
  };

  const handleToggleSuspend = async (userId: string, isSuspended: boolean, userName: string) => {
    const promptMsg = isSuspended
      ? `ยืนยันการปลดระงับการใช้งานบัญชี "${userName}" หรือไม่?`
      : `ยืนยันการระงับการใช้งานบัญชี "${userName}" หรือไม่?\n(ผู้ใช้รายนี้จะไม่สามารถเข้าสู่ระบบได้จนกว่าจะได้รับการปลดระงับ)`;
    const confirmed = await confirmDialog({
      title: isSuspended ? 'ยืนยันการปลดระงับบัญชี' : 'ยืนยันการระงับการใช้งานบัญชี',
      message: promptMsg,
      variant: isSuspended ? 'default' : 'warning',
    });
    if (!confirmed) return;

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle-suspend',
          userId,
          isSuspended: !isSuspended,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionSuccess(data.message);
        loadData();
      } else {
        toast.error(data.error || 'เกิดข้อผิดพลาดในการดำเนินการ');
      }
    } catch (e: unknown) {
      toast.error(getErrorMessage(e));
    }
  };

  const getCoursesForInstructor = useCallback(
    (
      user: UserAccount | null | undefined,
      filterYear: string = 'ALL',
      filterSemester: string = 'ALL'
    ): TeachingSlipCourseRow[] =>
      buildCoursesForInstructor({
        user,
        timetablesList,
        coursesList,
        filterYear,
        filterSemester,
      }),
    [timetablesList, coursesList]
  );

  const handleOpenTeachingSlip = async (user: UserAccount) => {
    setTeachingSlipUser(user);
    try {
      const targetUrl =
        typeof window !== 'undefined'
          ? `${window.location.origin}/attendance`
          : 'https://ne-ser-fb.vercel.app/attendance';
      const qrDataUrl = await QRCode.toDataURL(targetUrl, {
        width: 180,
        margin: 1,
      });
      setTeachingSlipQr(qrDataUrl);
    } catch {
      setTeachingSlipQr(null);
    }
  };

  const generateInstructorLineMessage = (
    user: UserAccount,
    selectedYear?: string,
    selectedSemester?: string
  ) => {
    const yearToUse =
      selectedYear && selectedYear !== 'ALL' ? selectedYear : availableAcademicYears[0] || '2569';
    const courses = getCoursesForInstructor(user, yearToUse, selectedSemester);
    const targetUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}/attendance`
        : 'https://ne-ser-fb.vercel.app/attendance';

    return buildInstructorLineMessage({
      user,
      courses,
      yearToUse,
      selectedSemester,
      targetUrl,
    });
  };

  const handleCopyLineTeachingMessage = (user: UserAccount, selectedYear?: string, selectedSemester?: string) => {
    const text = generateInstructorLineMessage(user, selectedYear, selectedSemester);
    navigator.clipboard.writeText(text);
    setCopiedLineUserId(user.id);
    setTimeout(() => setCopiedLineUserId(null), 3000);
    toast.success(
      `คัดลอกข้อความภาระงานสอนและรหัสผ่านของ "${user.name}" เรียบร้อยแล้ว สามารถนำไปวางส่งใน LINE ได้ทันที`
    );
  };

  const handleResetPassword = async (userId: string, userName: string) => {
    const confirmed = await confirmDialog({
      title: 'ยืนยันการรีเซ็ตรหัสผ่าน',
      message: `ยืนยันการรีเซ็ตรหัสผ่านของ "${userName}" เป็น "mcu123456" ใช่หรือไม่?`,
      variant: 'warning',
    });
    if (!confirmed) return;
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset-password', userId }),
      });
      const data = await res.json();
      if (data.success) {
        setActionSuccess(`รีเซ็ตรหัสผ่านของ ${userName} เรียบร้อย (รหัสผ่านใหม่: mcu123456)`);
      } else {
        toast.error(data.error || 'ไม่สามารถรีเซ็ตรหัสผ่านได้');
      }
    } catch (e: unknown) {
      toast.error(getErrorMessage(e));
    }
  };

  const handleDeleteUser = async (user: UserAccount | AdminUserFilterItem) => {
    const isSuper =
      user.role === 'SUPER_ADMIN' ||
      user.isSuperAdmin ||
      user.email === 'phaisal.dis@mcu.ac.th';
    if (isSuper) {
      toast.warning('ไม่อนุญาตให้ลบบัญชีผู้ดูแลระบบสูงสุด (Super Admin)');
      return;
    }
    const confirmed = await confirmDialog({
      title: 'ยืนยันการลบบัญชีผู้ใช้งาน',
      message: `⚠️ ยืนยันการลบบัญชี "${user.name}" (${user.email || user.id}) ออกจากระบบหรือไม่?\n\nข้อมูลบัญชีนี้จะถูกลบออกจากฐานข้อมูลและ Google Sheets อย่างถาวร (หากต้องการเก็บประวัติแนะนำให้ใช้ "ย้ายเก็บเข้าแฟ้มประวัติ" แทน)`,
      variant: 'danger',
      confirmLabel: 'ลบบัญชีถาวร',
    });
    if (!confirmed) return;

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete-user',
          userId: user.id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionSuccess(`ลบบัญชี ${user.name} เรียบร้อยแล้ว`);
        await loadData();
      } else {
        toast.error(data.error || 'ไม่สามารถลบบัญชีได้');
      }
    } catch (e: unknown) {
      toast.error(getErrorMessage(e));
    }
  };

  const handleMergeDuplicateUsers = async (
    primaryId: string,
    duplicateId: string
  ): Promise<boolean> => {
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'merge-duplicate-users',
          primaryId,
          duplicateId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionSuccess(data.message || 'รวมบัญชีเรียบร้อยแล้ว');
        await loadData();
        return true;
      } else {
        toast.error(data.error || 'ไม่สามารถรวมบัญชีได้');
        return false;
      }
    } catch (e: unknown) {
      toast.error(getErrorMessage(e));
      return false;
    }
  };

  const handleCreateUser = async (e: React.FormEvent, customFormData?: NewUserFormData) => {
    e.preventDefault();
    const activeForm = customFormData || newUserForm;
    const primaryEmail = (activeForm.email || activeForm.gmail || '').trim();
    if (!activeForm.name?.trim() || !primaryEmail) {
      toast.warning('กรุณากรอกชื่อ และระบุอีเมลอย่างน้อย 1 ช่องทาง (Gmail หรือ @mcu.ac.th)');
      return;
    }
    try {
      const emailToSave = activeForm.email?.trim() || primaryEmail;
      const gmailToSave = activeForm.gmail?.trim() || (primaryEmail.endsWith('@gmail.com') ? primaryEmail : '');
      const roleToSave = isOfficer ? 'INSTRUCTOR' : (activeForm.role || 'INSTRUCTOR');
      const isActingOfficerToSave = isOfficer ? false : Boolean(activeForm.isActingOfficer);
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create-user',
          userData: {
            ...activeForm,
            role: roleToSave,
            isActingOfficer: isActingOfficerToSave,
            email: emailToSave,
            gmail: gmailToSave,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setActionSuccess(`สร้างบัญชีผู้ใช้ [${activeForm.name}] สำเร็จเรียบร้อย`);
        setIsAddUserOpen(false);
        setNewUserForm({
          name: '',
          nameEn: '',
          email: '',
          gmail: '',
          instructorType: 'อาจารย์ประจำ',
          department: 'คณะพุทธศาสตร์ มจร',
          ecclesiasticalTitle: '',
          contactAddress: '',
          role: 'INSTRUCTOR',
          isActingOfficer: false,
          password: 'mcu123456',
        });
        loadData();
      } else {
        toast.error(data.error || 'ไม่สามารถสร้างบัญชีผู้ใช้งานได้');
      }
    } catch (e: unknown) {
      toast.error(getErrorMessage(e));
    }
  };

  const filteredUsers = useMemo<AdminUserFilterItem[]>(
    () =>
      filterAdminUsers({
        users,
        studentsList,
        userRoleFilter,
        userSearch,
        isOfficer,
      }),
    [users, studentsList, userRoleFilter, userSearch, isOfficer]
  );

  return {
    users,
    setUsers,
    filteredUsers,
    userSearch,
    setUserSearch,
    userRoleFilter,
    setUserRoleFilter,
    isAddUserOpen,
    setIsAddUserOpen,
    isScanningInstructors,
    setIsScanningInstructors,
    provisionModal,
    setProvisionModal,
    isSubmittingProvision,
    showExistingList,
    setShowExistingList,
    editingUser,
    setEditingUser,
    editUserForm,
    setEditUserForm,
    editUserSaving,
    teachingSlipUser,
    setTeachingSlipUser,
    teachingSlipQr,
    setTeachingSlipQr,
    copiedLineUserId,
    setCopiedLineUserId,
    isBatchTeachingSlipOpen,
    setIsBatchTeachingSlipOpen,
    newUserForm,
    setNewUserForm,
    handleUpdateRole,
    handleToggleActingOfficer,
    handleScanTimetables,
    handleToggleCandidateSelect,
    handleUpdateCandidateField,
    handleConfirmBatchProvision,
    handleStartEditUser,
    handleSaveEditUser,
    handleToggleSuspend,
    getCoursesForInstructor,
    handleOpenTeachingSlip,
    generateInstructorLineMessage,
    handleCopyLineTeachingMessage,
    handleResetPassword,
    handleDeleteUser,
    handleMergeDuplicateUsers,
    isDuplicateModalOpen,
    setIsDuplicateModalOpen,
    handleCreateUser,
  };
}
