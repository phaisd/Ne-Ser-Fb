import type { CertificateTypeRecord } from '@/lib/certificates/certTypeCsv';

export interface CertificateType extends CertificateTypeRecord {
  targetAudience: 'THAI' | 'INTERNATIONAL' | 'STAFF' | 'CANDIDATE' | 'ALL';
}

export const AVAILABLE_ICONS = [
  { name: 'GraduationCap', label: 'หมวกบัณฑิต (GraduationCap)' },
  { name: 'FileText', label: 'เอกสาร (FileText)' },
  { name: 'FileCheck', label: 'เอกสารผ่านการตรวจ (FileCheck)' },
  { name: 'Globe', label: 'ลูกโลก / วีซ่า (Globe)' },
  { name: 'PlaneTakeoff', label: 'เครื่องบิน / เดินทาง (PlaneTakeoff)' },
  { name: 'Landmark', label: 'ธนาคาร / อาคาร (Landmark)' },
  { name: 'Smartphone', label: 'สมาร์ทโฟน / แอพ (Smartphone)' },
  { name: 'Home', label: 'หอพัก / บ้าน (Home)' },
  { name: 'Award', label: 'รางวัล / ทุน (Award)' },
  { name: 'BookOpen', label: 'วิชาการ / ตำรา (BookOpen)' },
  { name: 'UserCheck', label: 'อาจารย์ / บุคลากร (UserCheck)' },
  { name: 'ShieldCheck', label: 'ความปลอดภัย / รับรอง (ShieldCheck)' },
];

export const AUDIENCE_OPTIONS: Array<{
  value: 'ALL' | 'THAI' | 'INTERNATIONAL' | 'STAFF' | 'CANDIDATE';
  label: string;
}> = [
  { value: 'ALL', label: 'ทั้งหมด (ทุกกลุ่ม)' },
  { value: 'THAI', label: 'นิสิตไทย' },
  { value: 'INTERNATIONAL', label: 'นิสิตต่างชาติ' },
  { value: 'STAFF', label: 'อาจารย์และเจ้าหน้าที่' },
  { value: 'CANDIDATE', label: 'ผู้ผ่านการคัดเลือก' },
];
