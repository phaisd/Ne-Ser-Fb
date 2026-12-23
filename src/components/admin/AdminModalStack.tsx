'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import type { AuthUser } from '@/types';
import type { AdminTab } from '@/components/admin/AdminSidebar';
import type { EditUserFormState } from '@/components/admin/modals/EditUserModal';
import type {
  useAdminCertificates,
  useAdminSettings,
  useAdminStudents,
  useAdminUsers,
} from '@/hooks/admin';

const AddUserModal = dynamic(
  () => import('@/components/admin/modals/AddUserModal').then((m) => m.AddUserModal),
  { ssr: false }
);
const EditUserModal = dynamic(
  () => import('@/components/admin/modals/EditUserModal').then((m) => m.EditUserModal),
  { ssr: false }
);
const AdminCertificatePreviewModal = dynamic(
  () =>
    import('@/components/admin/modals/AdminCertificatePreviewModal').then(
      (m) => m.AdminCertificatePreviewModal
    ),
  { ssr: false }
);
const CertRejectModal = dynamic(
  () => import('@/components/admin/modals/CertRejectModal').then((m) => m.CertRejectModal),
  { ssr: false }
);
const ArchiveSummaryModal = dynamic(
  () => import('@/components/admin/modals/ArchiveSummaryModal').then((m) => m.ArchiveSummaryModal),
  { ssr: false }
);
const TeachingSlipModal = dynamic(
  () => import('@/components/admin/modals/TeachingSlipModal').then((m) => m.TeachingSlipModal),
  { ssr: false }
);
const BatchTeachingSlipsModal = dynamic(
  () =>
    import('@/components/admin/modals/BatchTeachingSlipsModal').then(
      (m) => m.BatchTeachingSlipsModal
    ),
  { ssr: false }
);
const BulkPromotionModal = dynamic(
  () => import('@/components/admin/modals/BulkPromotionModal').then((m) => m.BulkPromotionModal),
  { ssr: false }
);
const NewAcademicYearWorkflowModal = dynamic(
  () =>
    import('@/components/admin/NewAcademicYearWorkflowModal').then(
      (m) => m.NewAcademicYearWorkflowModal
    ),
  { ssr: false }
);
const StudentDeleteModal = dynamic(
  () => import('@/components/admin/modals/StudentDeleteModal').then((m) => m.StudentDeleteModal),
  { ssr: false }
);
const AutoProvisionModal = dynamic(
  () => import('@/components/admin/modals/AutoProvisionModal').then((m) => m.AutoProvisionModal),
  { ssr: false }
);

interface AdminModalStackProps {
  adminUsers: ReturnType<typeof useAdminUsers>;
  adminCerts: ReturnType<typeof useAdminCertificates>;
  adminStudents: ReturnType<typeof useAdminStudents>;
  adminSettings: ReturnType<typeof useAdminSettings>;
  currentUser: AuthUser | null;
  isOfficer: boolean;
  availableAcademicYears: string[];
  isArchiveModalOpen: boolean;
  setIsArchiveModalOpen: (open: boolean) => void;
  archivingYear: string;
  setArchivingYear: (year: string) => void;
  academicArchives: unknown[];
  archiveLoading: boolean;
  handleArchiveYear: () => void;
  isNewYearWorkflowModalOpen: boolean;
  setIsNewYearWorkflowModalOpen: (open: boolean) => void;
  handleTabChange: (tab: AdminTab) => void;
  loadData: () => void;
  setActionSuccess: React.Dispatch<React.SetStateAction<string | null>>;
}

export const AdminModalStack: React.FC<AdminModalStackProps> = React.memo(({
  adminUsers,
  adminCerts,
  adminStudents,
  adminSettings,
  currentUser,
  isOfficer,
  availableAcademicYears,
  isArchiveModalOpen,
  setIsArchiveModalOpen,
  archivingYear,
  setArchivingYear,
  academicArchives,
  archiveLoading,
  handleArchiveYear,
  isNewYearWorkflowModalOpen,
  setIsNewYearWorkflowModalOpen,
  handleTabChange,
  loadData,
  setActionSuccess,
}) => {
  const batchSlipInstructors = useMemo(() => {
    if (!adminUsers.isBatchTeachingSlipOpen) return [];
    return adminUsers.users.filter(
      (u) =>
        u.role === 'INSTRUCTOR' ||
        u.role === 'ADMIN' ||
        u.role === 'OFFICER' ||
        u.role === 'SUPER_ADMIN'
    );
  }, [adminUsers.isBatchTeachingSlipOpen, adminUsers.users]);

  return (
    <>
      {adminUsers.isAddUserOpen && (
        <AddUserModal
          isOpen={adminUsers.isAddUserOpen}
          newUserForm={adminUsers.newUserForm}
          setNewUserForm={adminUsers.setNewUserForm}
          isOfficer={isOfficer}
          onClose={() => adminUsers.setIsAddUserOpen(false)}
          onSubmit={adminUsers.handleCreateUser}
        />
      )}

      {adminUsers.editingUser && (
        <EditUserModal
          editingUser={adminUsers.editingUser}
          editUserForm={adminUsers.editUserForm}
          setEditUserForm={
            adminUsers.setEditUserForm as unknown as React.Dispatch<
              React.SetStateAction<EditUserFormState>
            >
          }
          editUserSaving={adminUsers.editUserSaving}
          isOfficer={isOfficer}
          onClose={() => adminUsers.setEditingUser(null)}
          onSubmit={adminUsers.handleSaveEditUser}
        />
      )}

      {adminCerts.previewRequest && (
        <AdminCertificatePreviewModal
          previewRequest={adminCerts.previewRequest}
          setPreviewRequest={adminCerts.setPreviewRequest}
          previewTab={adminCerts.previewTab}
          setPreviewTab={adminCerts.setPreviewTab}
          requests={adminCerts.requests}
          settings={adminSettings.settings}
          activeSignatoriesList={adminSettings.activeSignatoriesList}
          currentUser={currentUser}
          handleApprove={adminCerts.handleApprove}
          handleOpenRejectModal={adminCerts.handleOpenRejectModal}
          setRejectReasonInput={adminCerts.setRejectReasonInput}
          loadData={loadData}
          setActionSuccess={setActionSuccess}
        />
      )}

      {adminCerts.rejectingRequest && (
        <CertRejectModal
          rejectingRequest={adminCerts.rejectingRequest}
          rejectReasonInput={adminCerts.rejectReasonInput}
          setRejectReasonInput={adminCerts.setRejectReasonInput}
          rejectSubmitting={adminCerts.rejectSubmitting}
          onClose={() => adminCerts.setRejectingRequest(null)}
          onConfirm={adminCerts.handleConfirmReject}
        />
      )}

      {isArchiveModalOpen && (
        <ArchiveSummaryModal
          isOpen={isArchiveModalOpen}
          availableYears={adminCerts.availableYears}
          archivingYear={archivingYear}
          setArchivingYear={setArchivingYear}
          requests={adminCerts.requests}
          academicArchives={academicArchives as never[]}
          archiveLoading={archiveLoading}
          onArchiveYear={handleArchiveYear}
          onClose={() => setIsArchiveModalOpen(false)}
        />
      )}

      {adminUsers.teachingSlipUser && (
        <TeachingSlipModal
          user={adminUsers.teachingSlipUser}
          teachingSlipQr={adminUsers.teachingSlipQr}
          availableAcademicYears={availableAcademicYears}
          getCoursesForInstructor={adminUsers.getCoursesForInstructor}
          onCopyLineMessage={adminUsers.handleCopyLineTeachingMessage}
          onClose={() => adminUsers.setTeachingSlipUser(null)}
          settings={adminSettings.settings}
          signatories={adminSettings.activeSignatoriesList}
          adminName={currentUser?.name || 'ผู้ดูแลระบบ'}
        />
      )}

      {adminUsers.isBatchTeachingSlipOpen && (
        <BatchTeachingSlipsModal
          isOpen={adminUsers.isBatchTeachingSlipOpen}
          onClose={() => adminUsers.setIsBatchTeachingSlipOpen(false)}
          instructors={batchSlipInstructors}
          allUsers={adminUsers.users}
          availableAcademicYears={availableAcademicYears}
          getCoursesForInstructor={adminUsers.getCoursesForInstructor}
          settings={adminSettings.settings}
          signatories={adminSettings.activeSignatoriesList}
          adminName={currentUser?.name || 'ผู้ดูแลระบบ'}
        />
      )}

      {adminStudents.isPromotionModalOpen && (
        <BulkPromotionModal
          isOpen={adminStudents.isPromotionModalOpen}
          onClose={() => adminStudents.setIsPromotionModalOpen(false)}
          showConfirm={adminStudents.showPromotionConfirm}
          setShowConfirm={adminStudents.setShowPromotionConfirm}
          promotionStats={adminStudents.promotionStats}
          promotionTargetYear={adminStudents.promotionTargetYear}
          setPromotionTargetYear={adminStudents.setPromotionTargetYear}
          promotionProgramFilter={adminStudents.promotionProgramFilter}
          setPromotionProgramFilter={adminStudents.setPromotionProgramFilter}
          promotionActionFilter={adminStudents.promotionActionFilter}
          setPromotionActionFilter={adminStudents.setPromotionActionFilter}
          promotionSearch={adminStudents.promotionSearch}
          setPromotionSearch={adminStudents.setPromotionSearch}
          filteredPromotionItems={adminStudents.filteredPromotionItems}
          setFilteredPromotionSelection={adminStudents.setFilteredPromotionSelection}
          setFilteredPromotionAction={adminStudents.setFilteredPromotionAction}
          onResetRecommendation={adminStudents.openPromotionModal}
          onToggleSelect={adminStudents.togglePromotionSelect}
          onActionChange={adminStudents.handlePromotionItemActionChange}
          onCustomFieldChange={adminStudents.handlePromotionCustomFieldChange}
          promotionSubmitting={adminStudents.promotionSubmitting}
          onExecuteBulkPromotion={adminStudents.handleExecuteBulkPromotion}
        />
      )}

      {isNewYearWorkflowModalOpen && (
        <NewAcademicYearWorkflowModal
          isOpen={isNewYearWorkflowModalOpen}
          onClose={() => setIsNewYearWorkflowModalOpen(false)}
          onNavigateTab={(tab) => handleTabChange(tab)}
          onOpenArchiveModal={() => setIsArchiveModalOpen(true)}
        />
      )}

      {adminStudents.studentDeleteModal.isOpen &&
        adminStudents.studentDeleteModal.targets.length > 0 && (
          <StudentDeleteModal
            isOpen={adminStudents.studentDeleteModal.isOpen}
            isBulk={adminStudents.studentDeleteModal.isBulk}
            targets={adminStudents.studentDeleteModal.targets}
            isDeleting={adminStudents.isDeletingStudents}
            onClose={() =>
              adminStudents.setStudentDeleteModal({ isOpen: false, targets: [], isBulk: false })
            }
            onConfirm={adminStudents.handleConfirmDeleteStudents}
          />
        )}

      {adminUsers.provisionModal.isOpen && (
        <AutoProvisionModal
          isOpen={adminUsers.provisionModal.isOpen}
          totalTimetableInstructors={adminUsers.provisionModal.totalTimetableInstructors}
          existingCount={adminUsers.provisionModal.existingCount}
          newCount={adminUsers.provisionModal.newCount}
          alreadyExisting={adminUsers.provisionModal.alreadyExisting}
          candidates={adminUsers.provisionModal.candidates}
          isSubmitting={adminUsers.isSubmittingProvision}
          onToggleCandidateSelect={adminUsers.handleToggleCandidateSelect}
          onUpdateCandidateField={adminUsers.handleUpdateCandidateField}
          onClose={() => adminUsers.setProvisionModal((prev) => ({ ...prev, isOpen: false }))}
          onConfirm={adminUsers.handleConfirmBatchProvision}
        />
      )}
    </>
  );
});

AdminModalStack.displayName = 'AdminModalStack';
