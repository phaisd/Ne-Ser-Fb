'use client';

import { useState, useMemo } from 'react';
import type { StudentEvent, EventRegistration, SystemSettings } from '@/types';
import { downloadCsvFile, getEventAcademicYear } from '@/lib/utils';
import { downloadXlsx, type XlsxSheet } from '@/lib/utils/xlsx-export';
import { getAuthUser } from '@/lib/auth-client';
import { toast } from '@/lib/toast';
import {
  buildEventParticipantExportRows,
  computeSelectedEventStats,
  deduplicateEventRegistrations,
  EVENT_PARTICIPANT_COLUMN_WIDTHS,
  EVENT_PARTICIPANT_EXPORT_HEADERS,
  filterEventRegistrations,
} from './eventDashboardHelpers';

export { getEventAcademicYear };

export const DEFAULT_EVENT_FORM: Partial<StudentEvent> = {
  title: '',
  description: '',
  eventType: 'SPECIAL',
  academicYear: '2569',
  durationFormat: 'SINGLE_DAY',
  totalDays: 1,
  attendanceMode: 'SINGLE_SCAN',
  meditationDaysRequired: 10,
  targetDegree: 'ALL',
  targetProgram: 'ALL',
  targetYearLevels: [1, 2, 3, 4],
  targetMajors: [],
  location: 'อาคารโพธิญาณมหาวิชชาลัย จ.นครปฐม',
  eventTime: '08:30 - 16:30 น.',
  activityHours: 6,
  status: 'ACTIVE',
  showCoordinator: true,
  coordinatorName: '',
  coordinatorTitle: 'ผู้รับผิดชอบโครงการ',
  coordinatorPhone: '',
  coordinatorEmail: '',
};

interface UseAdminEventsParams {
  eventsList: StudentEvent[];
  registrationsList: EventRegistration[];
  onToggleStatus: (registrationId: string, currentStatus: string) => Promise<void>;
  onRefresh: () => void;
  settings?: SystemSettings;
}

export function useAdminEvents({
  eventsList,
  registrationsList: rawRegistrationsList,
  onToggleStatus,
  onRefresh,
  settings,
}: UseAdminEventsParams) {
  // Strictly deduplicate registrationsList by eventId + studentCode
  const registrationsList = useMemo(
    () => deduplicateEventRegistrations(rawRegistrationsList),
    [rawRegistrationsList]
  );

  // Filter States
  const [academicYearFilter, setAcademicYearFilter] = useState<string>('ALL');
  const [selectedEventId, setSelectedEventId] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [degreeFilter, setDegreeFilter] = useState<string>('ALL');
  const [programFilter, setProgramFilter] = useState<string>('ALL');
  const [yearLevelFilter, setYearLevelFilter] = useState<string>('ALL');
  const [majorFilter, setMajorFilter] = useState<string>('ALL');

  // Extract all unique Academic Years from events
  const availableAcademicYears = useMemo(() => {
    const set = new Set<string>();
    eventsList.forEach((e) => {
      const y = getEventAcademicYear(e);
      if (y) set.add(y);
    });
    // Ensure default common academic years exist
    ['2570', '2569', '2568'].forEach((y) => set.add(y));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [eventsList]);

  // Filter events by selected Academic Year
  const filteredEvents = useMemo(() => {
    if (academicYearFilter === 'ALL') return eventsList;
    return eventsList.filter((e) => getEventAcademicYear(e) === academicYearFilter);
  }, [eventsList, academicYearFilter]);

  // Selected Event & Specific Event Dashboard Stats
  const selectedEvent = useMemo(() => {
    if (selectedEventId === 'ALL') return null;
    return eventsList.find((e) => e.id === selectedEventId) || null;
  }, [eventsList, selectedEventId]);

  const selectedEventStats = useMemo(
    () => computeSelectedEventStats(selectedEvent, registrationsList),
    [selectedEvent, registrationsList]
  );

  // Public Visibility Toggle State
  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);
  const handleToggleEventsVisibility = async () => {
    setIsTogglingVisibility(true);
    try {
      const nextVal = !(settings?.showEventsMenu === true);
      const res = await fetch('/api/system-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...settings, showEventsMenu: nextVal }),
      });
      const data = await res.json();
      if (data.success) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('mcu_settings_updated'));
        }
        if (onRefresh) onRefresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsTogglingVisibility(false);
    }
  };

  // Action Loading States
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Modal States for Add / Edit Event
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState<Partial<StudentEvent>>(DEFAULT_EVENT_FORM);
  const [isSubmittingEvent, setIsSubmittingEvent] = useState(false);

  // Modal State for Delete Event
  const [deletingEvent, setDeletingEvent] = useState<StudentEvent | null>(null);
  const [isDeletingEvent, setIsDeletingEvent] = useState(false);

  // Modal States for Vipassana
  const [vipassanaModalEvent, setVipassanaModalEvent] = useState<StudentEvent | null>(null);
  const [vipassanaBadgesEvent, setVipassanaBadgesEvent] = useState<StudentEvent | null>(null);
  const [vipassanaScannerEvent, setVipassanaScannerEvent] = useState<StudentEvent | null>(null);
  const [vipassanaInterviewEvent, setVipassanaInterviewEvent] = useState<StudentEvent | null>(null);
  const [vipassanaEvaluationEvent, setVipassanaEvaluationEvent] = useState<StudentEvent | null>(null);
  const [vipassanaQrEvent, setVipassanaQrEvent] = useState<StudentEvent | null>(null);

  // Modal State for Grouped Student Import / Pull
  const [groupImportEventId, setGroupImportEventId] = useState<string | null>(null);

  // Extract available majors from registrations & students
  const availableMajors = useMemo(() => {
    const set = new Set<string>();
    registrationsList.forEach((r) => {
      if (r.major && r.major.trim()) set.add(r.major.trim());
    });
    return Array.from(set).sort();
  }, [registrationsList]);

  // Filtered Participants List
  const filteredRegistrations = useMemo(
    () =>
      filterEventRegistrations({
        registrationsList,
        filteredEvents,
        academicYearFilter,
        search,
        selectedEventId,
        statusFilter,
        degreeFilter,
        programFilter,
        yearLevelFilter,
        majorFilter,
      }),
    [
      registrationsList,
      filteredEvents,
      academicYearFilter,
      search,
      selectedEventId,
      statusFilter,
      degreeFilter,
      programFilter,
      yearLevelFilter,
      majorFilter,
    ]
  );

  // Global KPI Calculations
  const totalEvents = eventsList.length;
  const totalRegs = registrationsList.length;
  const attendedCount = registrationsList.filter((r) => r.status === 'ATTENDED').length;
  const pendingCount = registrationsList.filter((r) => r.status !== 'ATTENDED').length;

  // Year Filtered KPI Calculations
  const yearEventsCount = filteredEvents.length;
  const yearEventIds = useMemo(() => new Set(filteredEvents.map((e) => e.id)), [filteredEvents]);
  const yearRegs = useMemo(
    () => registrationsList.filter((r) => r.eventId && yearEventIds.has(r.eventId)),
    [registrationsList, yearEventIds]
  );
  const yearTotalRegs = yearRegs.length;
  const yearAttendedCount = yearRegs.filter((r) => r.status === 'ATTENDED').length;
  const yearPendingCount = yearTotalRegs - yearAttendedCount;

  const handleToggle = async (regId: string, currentStatus: string) => {
    setUpdatingId(regId);
    try {
      await onToggleStatus(regId, currentStatus);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleOpenAddEvent = () => {
    setEditingEventId(null);
    setEventForm({
      ...DEFAULT_EVENT_FORM,
      academicYear: academicYearFilter !== 'ALL' ? academicYearFilter : '2569',
    });
    setIsEventModalOpen(true);
  };

  const handleOpenEditEvent = (event: StudentEvent, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingEventId(event.id);
    const inferredDuration =
      event.durationFormat ||
      (event.eventType === 'MEDITATION'
        ? 'LONG_TERM_MEDITATION'
        : event.startDate !== event.endDate
        ? 'MULTI_DAY'
        : 'SINGLE_DAY');
    setEventForm({
      ...event,
      academicYear: getEventAcademicYear(event),
      durationFormat: inferredDuration,
      totalDays: event.totalDays || (inferredDuration === 'LONG_TERM_MEDITATION' ? 10 : inferredDuration === 'MULTI_DAY' ? 3 : 1),
      meditationDaysRequired: event.meditationDaysRequired || 10,
      attendanceMode: event.attendanceMode || (inferredDuration === 'SINGLE_DAY' ? 'SINGLE_SCAN' : 'DAILY_CHECKIN'),
      targetYearLevels: event.targetYearLevels || [1, 2, 3, 4],
      showCoordinator: event.showCoordinator !== false,
      eventTime: event.eventTime || '08:30 - 16:30 น.',
    });
    setIsEventModalOpen(true);
  };

  const submitEventForm = async (openGroupImportAfter = false) => {
    if (!eventForm.title?.trim()) {
      toast.warning('กรุณาระบุชื่อโครงการ/กิจกรรม');
      return;
    }

    setIsSubmittingEvent(true);
    try {
      if (editingEventId) {
        let res = await fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_event',
            id: editingEventId,
            updates: eventForm,
          }),
        });

        // Auto-refresh signed server session cookie if client session exists
        if (res.status === 401 || res.status === 403) {
          const localUser = getAuthUser();
          if (localUser && (localUser.email || localUser.id)) {
            await fetch('/api/auth', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'sync-session',
                email: localUser.email,
                gmail: localUser.gmail,
                id: localUser.id,
                rememberMe: true,
              }),
            });
            res = await fetch('/api/events', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'update_event',
                id: editingEventId,
                updates: eventForm,
              }),
            });
          }
        }

        const data = await res.json();
        if (data.success) {
          const savedId = editingEventId;
          setIsEventModalOpen(false);
          if (openGroupImportAfter) {
            setSelectedEventId(savedId);
            setGroupImportEventId(savedId);
          }
          if (onRefresh) onRefresh();
        } else {
          toast.error('แก้ไขโครงการไม่สำเร็จ: ' + (data.error || 'กรุณาลองใหม่อีกครั้ง'));
        }
      } else {
        let res = await fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'create_event',
            eventData: eventForm,
          }),
        });

        // Auto-refresh signed server session cookie if client session exists
        if (res.status === 401 || res.status === 403) {
          const localUser = getAuthUser();
          if (localUser && (localUser.email || localUser.id)) {
            await fetch('/api/auth', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'sync-session',
                email: localUser.email,
                gmail: localUser.gmail,
                id: localUser.id,
                rememberMe: true,
              }),
            });
            res = await fetch('/api/events', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'create_event',
                eventData: eventForm,
              }),
            });
          }
        }

        const data = await res.json();
        if (data.success) {
          const createdId = data.data?.id || null;
          setIsEventModalOpen(false);
          if (openGroupImportAfter && createdId) {
            setSelectedEventId(createdId);
            setGroupImportEventId(createdId);
          }
          if (onRefresh) onRefresh();
        } else {
          toast.error('เพิ่มโครงการไม่สำเร็จ: ' + (data.error || 'กรุณาลองใหม่อีกครั้ง'));
        }
      }
    } catch (err: unknown) {
      toast.error('เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsSubmittingEvent(false);
    }
  };

  const handleOpenDeleteEvent = (event: StudentEvent, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDeletingEvent(event);
  };

  const handleConfirmDeleteEvent = async () => {
    if (!deletingEvent) return;
    setIsDeletingEvent(true);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_event',
          id: deletingEvent.id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (selectedEventId === deletingEvent.id) {
          setSelectedEventId('ALL');
        }
        setDeletingEvent(null);
        await onRefresh();
      } else {
        toast.error('ลบโครงการไม่สำเร็จ: ' + (data.error || 'ไม่สามารถลบโครงการได้'));
      }
    } catch (err: unknown) {
      toast.error('เกิดข้อผิดพลาด: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsDeletingEvent(false);
    }
  };

  const handleSyncSheets = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheetName: 'Events' }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('ซิงค์ข้อมูลกิจกรรมกับ Google Sheets สำเร็จ');
        onRefresh();
      } else {
        toast.error('ซิงค์ไม่สำเร็จ: ' + data.error);
      }
    } catch (err: unknown) {
      toast.error(
        'เกิดข้อผิดพลาดในการเชื่อมต่อ: ' + (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredRegistrations.length === 0) {
      toast.warning('ไม่มีข้อมูลสำหรับส่งออก');
      return;
    }
    const currentEvt = eventsList.find((e) => e.id === selectedEventId);
    const eventName = currentEvt ? currentEvt.title : 'รายชื่อผู้เข้าร่วมโครงการ';
    const rowsData = buildEventParticipantExportRows(filteredRegistrations);
    const safeTitle = (eventName || 'รายชื่อผู้เข้าร่วม').replace(/[/\\?%*:|"<>]/g, '_');
    downloadCsvFile(
      `ผู้เข้าร่วม_${safeTitle}_${new Date().toISOString().substring(0, 10)}.csv`,
      EVENT_PARTICIPANT_EXPORT_HEADERS,
      rowsData
    );
  };

  const handleExportXlsx = () => {
    if (filteredRegistrations.length === 0) {
      toast.warning('ไม่มีข้อมูลสำหรับส่งออก');
      return;
    }
    const currentEvt = eventsList.find((e) => e.id === selectedEventId);
    const eventName = currentEvt ? currentEvt.title : 'รายชื่อผู้เข้าร่วมโครงการทั้งหมด';
    const rows = buildEventParticipantExportRows(filteredRegistrations);

    const sheet: XlsxSheet = {
      name: 'ผู้เข้าร่วมกิจกรรม',
      title: eventName,
      subtitle: `ส่งออกข้อมูล ณ วันที่ ${new Date().toLocaleDateString('th-TH')} • จำนวน ${filteredRegistrations.length} คน`,
      headers: EVENT_PARTICIPANT_EXPORT_HEADERS,
      rows,
      columnWidths: EVENT_PARTICIPANT_COLUMN_WIDTHS,
    };

    const safeTitle = (eventName || 'กิจกรรม').replace(/[/\\?%*:|"<>]/g, '_');
    downloadXlsx(
      `ผู้เข้าร่วม_${safeTitle}_${new Date().toISOString().substring(0, 10)}.xlsx`,
      [sheet]
    );
  };

  return {
    academicYearFilter,
    setAcademicYearFilter,
    availableAcademicYears,
    filteredEvents,
    selectedEvent,
    selectedEventStats,
    yearEventsCount,
    yearTotalRegs,
    yearAttendedCount,
    yearPendingCount,
    selectedEventId,
    setSelectedEventId,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    degreeFilter,
    setDegreeFilter,
    programFilter,
    setProgramFilter,
    yearLevelFilter,
    setYearLevelFilter,
    majorFilter,
    setMajorFilter,
    availableMajors,
    filteredRegistrations,
    totalEvents,
    totalRegs,
    attendedCount,
    pendingCount,
    isTogglingVisibility,
    handleToggleEventsVisibility,
    updatingId,
    handleToggle,
    isSyncing,
    handleSyncSheets,
    handleExportCsv,
    handleExportXlsx,
    // Add/Edit Event Modal State
    isEventModalOpen,
    setIsEventModalOpen,
    editingEventId,
    eventForm,
    setEventForm,
    isSubmittingEvent,
    handleOpenAddEvent,
    handleOpenEditEvent,
    submitEventForm,
    // Delete Event Modal State
    deletingEvent,
    setDeletingEvent,
    isDeletingEvent,
    handleOpenDeleteEvent,
    handleConfirmDeleteEvent,
    // Vipassana Modals State
    vipassanaModalEvent,
    setVipassanaModalEvent,
    vipassanaBadgesEvent,
    setVipassanaBadgesEvent,
    vipassanaScannerEvent,
    setVipassanaScannerEvent,
    vipassanaInterviewEvent,
    setVipassanaInterviewEvent,
    vipassanaEvaluationEvent,
    setVipassanaEvaluationEvent,
    vipassanaQrEvent,
    setVipassanaQrEvent,
    // Group Import Modal State
    groupImportEventId,
    setGroupImportEventId,
  };
}
