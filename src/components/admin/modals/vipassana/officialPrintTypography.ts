export interface OfficialFontOption {
  id: string;
  label: string;
  family: string;
  description: string;
}

export const OFFICIAL_THAI_FONT_OPTIONS: OfficialFontOption[] = [
  {
    id: 'th-sarabun',
    label: 'TH Sarabun New / Sarabun (มาตรฐานราชการ)',
    family: "'TH Sarabun New', 'TH Sarabun PSK', 'Sarabun', sans-serif",
    description: 'ฟอนต์มาตรฐานงานสารบรรณราชการไทย (แนะนำ 15–16 pt)',
  },
  {
    id: 'sarabun-web',
    label: 'Sarabun (Google Web Font สารบรรณ)',
    family: "'Sarabun', 'TH Sarabun New', sans-serif",
    description: 'ฟอนต์สารบรรณแสดงผลเหมือนกันทุกเครื่อง',
  },
  {
    id: 'krub',
    label: 'Krub (ทางการสมัยใหม่)',
    family: "'Krub', 'Sarabun', sans-serif",
    description: 'ฟอนต์ไทยแบบทางการ อ่านง่าย คมชัด',
  },
  {
    id: 'bai-jamjuree',
    label: 'Bai Jamjuree (ทางการ/วิชาการ)',
    family: "'Bai Jamjuree', 'Sarabun', sans-serif",
    description: 'ฟอนต์ไทยหัวกลมกึ่งเหลี่ยมสำหรับรายงานวิชาการ',
  },
  {
    id: 'angsana',
    label: 'Angsana New / Cordia New (สารบรรณดั้งเดิม)',
    family: "'Angsana New', 'Cordia New', 'TH Sarabun New', 'Sarabun', serif",
    description: 'ฟอนต์ราชการดั้งเดิม (ใช้ได้เมื่อเครื่องติดตั้ง Angsana)',
  },
];

export const DEFAULT_OFFICIAL_FONT_FAMILY = OFFICIAL_THAI_FONT_OPTIONS[0].family;

export const OFFICIAL_FONT_SIZE_PRESETS: Array<{ pt: number; label: string }> = [
  { pt: 12, label: '12pt' },
  { pt: 14, label: '14pt' },
  { pt: 15, label: '15pt' },
  { pt: 16, label: '16pt (ราชการ)' },
  { pt: 18, label: '18pt' },
];

export const OFFICIAL_LINE_HEIGHT_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 1.35, label: 'กระชับ (1.35)' },
  { value: 1.5, label: 'ปกติ (1.50)' },
  { value: 1.65, label: 'โปร่ง (1.65)' },
];
