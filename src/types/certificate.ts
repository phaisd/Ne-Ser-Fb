export type CertRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED';

export type CertIssueLanguage = 'TH' | 'EN' | 'BOTH';
export type CertDocumentLanguage = 'TH' | 'EN';

export interface AcademicYearArchive {
  academicYear: string;
  archivedAt: string;
  totalRequests: number;
  approvedCount: number;
  rejectedCount: number;
  pendingCount: number;
  thaiStudentCount: number;
  foreignStudentCount: number;
  degreeSummary: {
    bachelor: number;
    master: number;
    doctoral: number;
  };
  purposeSummary: Record<string, number>;
}

export interface CertificateRequest {
  id: string;
  createdAt: string;
  studentCode: string;
  fullName: string;
  monasticName?: string; // ชื่อ-ฉายา/นามสกุล (สำหรับใช้ออกแทนชื่อ-นามสกุลในบรรทัดแรกของหนังสือรับรอง)
  certType: string;
  degreeLevel?: string;
  major?: string;
  requestPurpose?: string;
  status: CertRequestStatus;
  docNo?: string;
  docNoPrefix?: string; // เช่น '8002' (คณบดี) หรือ '8002.1' (เลขานุการ)
  email?: string;
  phone?: string;
  note?: string;
  rejectReason?: string;
  enrollmentSlipUrl?: string;
  passportCopyUrl?: string;
  photoUrl?: string;
  attachmentUrl?: string;
  targetAudience?: 'THAI' | 'INTERNATIONAL' | 'STAFF' | 'CANDIDATE' | 'ALL';
  applicantType?: 'STUDENT' | 'STAFF' | 'CANDIDATE';
  position?: string;
  department?: string;
  candidateAppNo?: string;
  age?: number | string;
  vassa?: number | string; // พรรษา (สำหรับบรรพชิต พระภิกษุ-สามเณร)
  gender?: string;
  nationality?: string;
  country?: string;
  passportNo?: string;
  passportExpireDate?: string;
  visaType?: string;
  visaExpireDate?: string;
  gpa?: number | string;
  address?: string;
  subdistrict?: string;
  district?: string;
  province?: string;
  postalCode?: string;
  bankName?: string;
  bankBranch?: string;
  bankTargetTh?: string;
  bankActionTh?: string;
  issueDateTh?: string;
  issueDateEn?: string;
  docTemplate?: string;
  signerNameTh?: string;
  signerTitleTh?: string;
  signerNameEn?: string;
  signerTitleEn?: string;
  coordinatorNameTh?: string;
  coordinatorPhoneTh?: string;
  customBodyText?: string;
  requestLanguage?: CertDocumentLanguage;
  certTypeId?: string;
  certTypeCode?: string;
  updatedAt?: string;
  user?: { name?: string };
}

export interface CertTypeItem {
  id: string;
  code?: string;
  name?: string;
  nameEn?: string;
  titleTh: string;
  titleEn: string;
  descriptionTh: string;
  descriptionEn: string;
  targetAudience: 'THAI' | 'INTERNATIONAL' | 'STAFF' | 'CANDIDATE' | 'ALL';
  issueLanguage?: CertIssueLanguage;
  badge?: string;
  category?: string;
  iconName?: string;
  templateType?: string;
  templateTypeTh?: string;
  templateTypeEn?: string;
  bodyTemplateTh?: string;
  bodyTemplateEn?: string;
  isActive?: boolean;
  fee: number;
  processingDays: number;
}

export interface SignatoryItem {
  id: string;
  label: string;
  name: string;
  title: string;
  isDefault?: boolean;
  enabled?: boolean;
}
