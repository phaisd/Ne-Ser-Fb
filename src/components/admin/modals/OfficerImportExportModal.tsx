'use client';

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Upload,
  FileSpreadsheet,
  Save,
  CheckCircle2,
  AlertCircle,
  Download,
  Users,
  Sparkles,
  ShieldCheck,
  Search,
  Filter,
  Copy,
  Printer,
  ChevronRight,
  FileUp,
  RefreshCw,
  Key,
  UserCog,
  Briefcase,
  Check,
  Building,
  Phone,
  IdCard,
} from 'lucide-react';
import { UserAccount } from '@/types';
import {
  detectDelimiter,
  splitCSVLines,
  parseCSVRow,
  recombineAcademicTitles,
} from '@/lib/parsers/csvParser';
import { stripLeadingTitles } from '@/lib/utils/name-matcher';
import { downloadXlsx, type XlsxSheet } from '@/lib/utils/xlsx-export';
import { readSpreadsheetFile, getNextSequentialEmail } from '@/lib/utils/file-import-helpers';
import { downloadCsvFile } from '@/lib/utils';
import {
  OfficerExportTab,
  OfficerImportTab,
  OfficerIdCardTab,
  type ParsedOfficerItem,
} from './officer-import';

export type { ParsedOfficerItem };

interface OfficerImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingUsers: UserAccount[];
  onSuccess: () => void;
}

const OFFICER_POSITIONS = [
  'เจ้าหน้าที่หลักสูตร',
  'ผู้ช่วยเจ้าหน้าที่ (ผู้ช่วยงาน)',
  'เจ้าหน้าที่ดูแลระบบ',
  'เจ้าหน้าที่ฝ่ายวิชาการ',
  'เจ้าหน้าที่ทะเบียนและวัดผล',
  'เจ้าหน้าที่กิจการนิสิต',
];

export const OfficerImportExportModal: React.FC<OfficerImportExportModalProps> = ({
  isOpen,
  onClose,
  existingUsers,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'IMPORT' | 'EXPORT' | 'CARDS'>('IMPORT');

  // ===================== IMPORT TAB STATES =====================
  const [rawText, setRawText] = useState('');
  const [passwordOption, setPasswordOption] = useState<'Fb8323mcu' | 'mcu123456' | 'custom'>('Fb8323mcu');
  const [customPassword, setCustomPassword] = useState('Fb8323mcu');
  const [defaultRoleOption, setDefaultRoleOption] = useState<'AUTO' | 'OFFICER' | 'ACTING_OFFICER' | 'STAFF'>('AUTO');
  const [parsedList, setParsedList] = useState<ParsedOfficerItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // ===================== EXPORT TAB STATES =====================
  const [exportSearch, setExportSearch] = useState('');
  const [exportRoleFilter, setExportRoleFilter] = useState('ALL');
  const [copiedLineId, setCopiedLineId] = useState<string | null>(null);
  const [copiedAllTable, setCopiedAllTable] = useState(false);

  // List of current Officers & Assistants in the system
  const currentOfficers = useMemo(() => {
    return existingUsers.filter((u) => {
      if (u.role === 'OFFICER' || u.role === 'STAFF') return true;
      if (Boolean((u as any).isActingOfficer)) return true;
      const type = (u.instructorType || '').toLowerCase();
      return type.includes('เจ้าหน้าที่') || type.includes('ผู้ช่วยเจ้าหน้าที่');
    });
  }, [existingUsers]);

  // Filtered officers for export
  const filteredOfficers = useMemo(() => {
    return currentOfficers.filter((u) => {
      const isActing = Boolean((u as any).isActingOfficer);
      if (exportRoleFilter === 'OFFICER' && u.role !== 'OFFICER') return false;
      if (exportRoleFilter === 'ACTING' && !isActing) return false;
      if (exportRoleFilter === 'STAFF' && u.role !== 'STAFF') return false;

      if (exportSearch.trim()) {
        const q = exportSearch.toLowerCase();
        const matchName = (u.name || '').toLowerCase().includes(q);
        const matchEmail = (u.email || '').toLowerCase().includes(q);
        const matchDept = (u.department || '').toLowerCase().includes(q);
        const matchPhone = ((u as any).phoneNumber || '').toLowerCase().includes(q);
        return matchName || matchEmail || matchDept || matchPhone;
      }
      return true;
    });
  }, [currentOfficers, exportRoleFilter, exportSearch]);

  // Helper: Next sequential officer email
  const getNextOfficerEmail = (offsetIndex: number, currentList: UserAccount[], staged: ParsedOfficerItem[]) => {
    return getNextSequentialEmail({
      prefix: 'officer',
      offsetIndex,
      existingEmails: currentList.map((u) => u.email),
      stagedEmails: staged.map((s) => s.email),
    });
  };

  const getPasswordForIndex = () => {
    if (passwordOption === 'Fb8323mcu') return 'Fb8323mcu';
    if (passwordOption === 'mcu123456') return 'mcu123456';
    return customPassword.trim() || 'Fb8323mcu';
  };

  // Parse raw text into structured officer items
  const parseRawTextToOfficers = (text: string) => {
    const lines = splitCSVLines(text);
    if (lines.length === 0) {
      setParsedList([]);
      return;
    }

    // 1. Scan up to first 10 lines to locate the true header row (skips title/subtitle banner rows)
    let headerLineIdx = -1;
    let delimiter = detectDelimiter(lines[0]);
    let normalizedHeaders: string[] = [];

    const maxScan = Math.min(lines.length, 10);
    for (let i = 0; i < maxScan; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const d = detectDelimiter(line);
      const rawCols = parseCSVRow(line, d);
      // Skip title / subtitle banners that only occupy a single cell or line
      if (rawCols.length < 2) continue;

      const norm = rawCols.map((h) => h.toLowerCase().replace(/[\s\-_/()]/g, ''));
      const matchCount = norm.filter((h) =>
        h.includes('ชื่อ') ||
        h.includes('name') ||
        h.includes('คำนำหน้า') ||
        h.includes('บทบาท') ||
        h.includes('role') ||
        h.includes('ตำแหน่ง') ||
        h.includes('position') ||
        h.includes('หน้าที่') ||
        h.includes('หน่วยงาน') ||
        h.includes('ภาควิชา') ||
        h.includes('สังกัด') ||
        h.includes('department') ||
        h.includes('โทร') ||
        h.includes('phone') ||
        h.includes('tel') ||
        h.includes('เบอร์') ||
        h.includes('อีเมล') ||
        h.includes('email') ||
        h.includes('ไอดี') ||
        h.includes('username') ||
        h.includes('เข้าใช้งาน') ||
        h.includes('รหัสผ่าน') ||
        h.includes('password') ||
        h.includes('pass') ||
        h.includes('ลำดับ')
      ).length;

      if (matchCount >= 2) {
        headerLineIdx = i;
        delimiter = d;
        normalizedHeaders = norm;
        break;
      }
    }

    let colName = -1;
    let colPosition = -1;
    let colRole = -1;
    let colDept = -1;
    let colPhone = -1;
    let colEmail = -1;
    let colPassword = -1;
    let dataLines: string[] = [];

    if (headerLineIdx !== -1) {
      dataLines = lines.slice(headerLineIdx + 1);
      normalizedHeaders.forEach((h, idx) => {
        const isEmail =
          h.includes('อีเมล') ||
          h.includes('email') ||
          h.includes('ไอดี') ||
          h.includes('username') ||
          h.includes('เข้าใช้งาน');
        const isPassword =
          h.includes('รหัสผ่าน') ||
          h.includes('password') ||
          h.includes('pass');
        const isPhone =
          h.includes('โทร') ||
          h.includes('phone') ||
          h.includes('tel') ||
          h.includes('เบอร์');
        const isRole =
          h.includes('บทบาท') ||
          h.includes('role');
        const isPosition =
          (h.includes('ตำแหน่ง') || h.includes('position') || h.includes('หน้าที่')) && !isRole;
        const isDept =
          h.includes('หน่วยงาน') ||
          h.includes('ภาควิชา') ||
          h.includes('สาขา') ||
          h.includes('สังกัด') ||
          h.includes('department');
        const isName =
          (h.includes('ชื่อ') || h.includes('name') || h.includes('fullname') || h.includes('คำนำหน้า')) &&
          !isEmail &&
          !h.includes('หน่วยงาน') &&
          !h.includes('บทบาท') &&
          !h.includes('หน้าที่') &&
          !h.includes('ลำดับ');

        if (isEmail) colEmail = idx;
        else if (isPassword) colPassword = idx;
        else if (isPhone) colPhone = idx;
        else if (isRole) colRole = idx;
        else if (isPosition) colPosition = idx;
        else if (isDept) colDept = idx;
        else if (isName && colName === -1) colName = idx;
      });
      if (colName === -1) colName = 0;
    } else {
      // Default fallback when no header row is detected
      delimiter = detectDelimiter(lines[0]);
      dataLines = lines;
      const sampleCols = parseCSVRow(lines[0], delimiter);
      const isFirstColSeqNum = /^\d+$/.test(sampleCols[0]?.trim()) && sampleCols.length >= 2;
      const isFirstColEmpty = !sampleCols[0]?.trim() && sampleCols.length >= 2;

      if (isFirstColSeqNum || isFirstColEmpty) {
        // [0: Seq/Empty comma, 1: Name, 2: Role, 3: Position, 4: Department, 5: Phone, 6: Email, 7: Password]
        colName = 1;
        colRole = 2;
        colPosition = 3;
        colDept = 4;
        colPhone = 5;
        colEmail = 6;
        colPassword = 7;
      } else {
        // [0: Name, 1: Position, 2: Department, 3: Phone, 4: Email, 5: Password]
        colName = 0;
        colPosition = 1;
        colDept = 2;
        colPhone = 3;
        colEmail = 4;
        colPassword = 5;
      }
    }

    const staged: ParsedOfficerItem[] = [];

    dataLines.forEach((line) => {
      if (!line || !line.trim()) return;
      const rawCols = parseCSVRow(line, delimiter);
      const cols = recombineAcademicTitles(rawCols);

      const rawName = String(cols[colName] || '').trim();
      if (
        !rawName ||
        rawName === 'ชื่อ' ||
        rawName === 'Name' ||
        rawName === 'ชื่อ-นามสกุล' ||
        rawName === 'คำนำหน้า/ชื่อ-สกุล' ||
        rawName === 'ลำดับ' ||
        /^\d+$/.test(rawName)
      ) {
        return;
      }

      const rawPosition = colPosition !== -1 && cols[colPosition] ? String(cols[colPosition]).trim() : '';
      const rawRole = colRole !== -1 && cols[colRole] ? String(cols[colRole]).trim() : '';
      const rawDept = colDept !== -1 && cols[colDept] ? String(cols[colDept]).trim() : 'สำนักงานคณบดี คณะพุทธศาสตร์';
      const rawPhone = colPhone !== -1 && cols[colPhone] ? String(cols[colPhone]).trim() : '';
      const rawEmail = colEmail !== -1 && cols[colEmail] ? String(cols[colEmail]).trim().toLowerCase() : '';
      const rawPassword = colPassword !== -1 && cols[colPassword] ? String(cols[colPassword]).trim() : '';

      const cleanPhone = rawPhone === '-' ? '' : rawPhone;
      const cleanDept = rawDept === '-' || !rawDept ? 'สำนักงานคณบดี คณะพุทธศาสตร์' : rawDept;
      const cleanPosition = rawPosition === '-' ? '' : rawPosition;

      // Determine Role & Acting status
      let role: 'OFFICER' | 'INSTRUCTOR' | 'STAFF' = 'OFFICER';
      let isActingOfficer = false;
      const posLow = (cleanPosition + ' ' + rawRole).toLowerCase();

      if (defaultRoleOption === 'ACTING_OFFICER') {
        role = 'INSTRUCTOR';
        isActingOfficer = true;
      } else if (defaultRoleOption === 'OFFICER') {
        role = 'OFFICER';
        isActingOfficer = false;
      } else if (defaultRoleOption === 'STAFF') {
        role = 'STAFF';
        isActingOfficer = false;
      } else {
        // AUTO detection from rawRole and cleanPosition
        if (posLow.includes('ผู้ช่วย') || posLow.includes('acting') || posLow.includes('อาจารย์ช่วย')) {
          role = 'INSTRUCTOR';
          isActingOfficer = true;
        } else if (posLow.includes('วิชาการ') || posLow.includes('staff') || posLow.includes('สนับ')) {
          role = 'STAFF';
          isActingOfficer = false;
        } else {
          role = 'OFFICER';
          isActingOfficer = false;
        }
      }

      // Check existing in database
      const stripped = stripLeadingTitles(rawName);
      const existingMatch = existingUsers.find((u) => {
        if (rawEmail && ((u.email || '').toLowerCase() === rawEmail || (u.gmail || '').toLowerCase() === rawEmail)) {
          return true;
        }
        if (u.name.trim() === rawName) return true;
        if (stripLeadingTitles(u.name || '') === stripped && stripped.length >= 3) return true;
        return false;
      });

      const assignedEmail = rawEmail || (existingMatch?.email ? existingMatch.email : getNextOfficerEmail(staged.length, existingUsers, staged));
      const assignedPassword = rawPassword || (existingMatch?.defaultPassword ? existingMatch.defaultPassword : getPasswordForIndex());

      staged.push({
        id: existingMatch?.id,
        name: rawName,
        position: cleanPosition || (isActingOfficer ? 'ผู้ช่วยเจ้าหน้าที่ (ผู้ช่วยงาน)' : 'เจ้าหน้าที่หลักสูตร'),
        department: cleanDept,
        phoneNumber: cleanPhone,
        email: assignedEmail,
        password: assignedPassword,
        role,
        isActingOfficer,
        isExisting: Boolean(existingMatch),
        existingMatchName: existingMatch?.name,
      });
    });

    setParsedList(staged);
  };

  useEffect(() => {
    if (rawText) {
      parseRawTextToOfficers(rawText);
    }
  }, [defaultRoleOption]);

  // Textarea Change
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setRawText(val);
    parseRawTextToOfficers(val);
  };

  // File Upload (.xlsx / .csv)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const { rawText } = await readSpreadsheetFile(file);
      setRawText(rawText);
      parseRawTextToOfficers(rawText);
    } catch (err: unknown) {
      alert('เกิดข้อผิดพลาดในการอ่านไฟล์: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Download Sample Templates
  const handleDownloadTemplate = (
    type: 'XLSX' | 'CSV',
    roleMode: 'ALL' | 'OFFICER' | 'ACTING' = 'ALL'
  ) => {
    const headers = [
      'คำนำหน้า/ชื่อ-สกุล',
      'บทบาท (OFFICER / ผู้ช่วยเจ้าหน้าที่)',
      'ตำแหน่ง/หน้าที่',
      'ภาควิชา/หน่วยงาน',
      'เบอร์โทรศัพท์',
      'อีเมล (เว้นว่างเพื่อสร้างอัตโนมัติ officerXX@mcu.ac.th)',
      'รหัสผ่าน (เว้นว่างใช้ Fb8323mcu)',
    ];

    let sampleRows: string[][] = [];
    let fileTitle = '';

    if (roleMode === 'OFFICER') {
      fileTitle = 'เทมเพลต_เจ้าหน้าที่หลักสูตร_OFFICER_Fb8323mcu';
      sampleRows = [
        ['นางสาวจิตรา ศิริสุข', 'เจ้าหน้าที่หลักสูตร (OFFICER)', 'เจ้าหน้าที่หลักสูตร', 'ภาควิชาพระพุทธศาสนา', '081-234-5678', '', 'Fb8323mcu'],
        ['พระมหาสุริยา สุริโย', 'เจ้าหน้าที่หลักสูตร (OFFICER)', 'เจ้าหน้าที่หลักสูตร', 'หลักสูตรนานาชาติ (Buddhism)', '035-248-000', '', 'Fb8323mcu'],
        ['นายธนกฤต มณีรัตน์', 'เจ้าหน้าที่หลักสูตร (OFFICER)', 'เจ้าหน้าที่ประจำหลักสูตรบัณฑิตศึกษา', 'สำนักงานคณบดี คณะพุทธศาสตร์', '082-111-2233', '', 'Fb8323mcu'],
      ];
    } else if (roleMode === 'ACTING') {
      fileTitle = 'เทมเพลต_ผู้ช่วยเจ้าหน้าที่_ผู้ช่วยงาน_Fb8323mcu';
      sampleRows = [
        ['ดร.สมเกียรติ กิจเจริญ', 'ผู้ช่วยเจ้าหน้าที่ (ผู้ช่วยงาน)', 'ผู้ช่วยเจ้าหน้าที่หลักสูตร', 'สำนักงานคณบดี คณะพุทธศาสตร์', '089-876-5432', '', 'Fb8323mcu'],
        ['พระครูสมุห์ประพันธ์ ญาณวโร', 'ผู้ช่วยเจ้าหน้าที่ (ผู้ช่วยงาน)', 'ผู้ช่วยงานหลักสูตร', 'ภาควิชาปรัชญา', '084-555-6789', '', 'Fb8323mcu'],
        ['ผศ.ดร.วิชัย ธัมมธีโร', 'ผู้ช่วยเจ้าหน้าที่ (ผู้ช่วยงาน)', 'ผู้ช่วยงานหลักสูตร', 'ภาควิชาศาสนาและปรัชญา', '087-999-0011', '', 'Fb8323mcu'],
      ];
    } else {
      fileTitle = 'เทมเพลต_รวมเจ้าหน้าที่และผู้ช่วย_Fb8323mcu';
      sampleRows = [
        ['นางสาวจิตรา ศิริสุข', 'เจ้าหน้าที่หลักสูตร (OFFICER)', 'เจ้าหน้าที่ประจำหลักสูตร', 'ภาควิชาพระพุทธศาสนา', '081-234-5678', '', 'Fb8323mcu'],
        ['ดร.สมเกียรติ กิจเจริญ', 'ผู้ช่วยเจ้าหน้าที่ (ผู้ช่วยงาน)', 'ผู้ช่วยเจ้าหน้าที่หลักสูตร', 'สำนักงานคณบดี คณะพุทธศาสตร์', '089-876-5432', '', 'Fb8323mcu'],
        ['พระมหาสุริยา สุริโย', 'เจ้าหน้าที่หลักสูตร (OFFICER)', 'เจ้าหน้าที่หลักสูตร', 'หลักสูตรนานาชาติ (Buddhism)', '035-248-000', '', 'Fb8323mcu'],
        ['นายกิตติศักดิ์ พูลผล', 'เจ้าหน้าที่สายสนับสนุน (STAFF)', 'เจ้าหน้าที่สนับสนุนวิชาการ', 'สำนักงานคณบดี คณะพุทธศาสตร์', '086-555-1234', '', 'Fb8323mcu'],
      ];
    }

    if (type === 'CSV') {
      downloadCsvFile(`${fileTitle}.csv`, headers, sampleRows);
    } else {
      const sheet: XlsxSheet = {
        name: 'เจ้าหน้าที่และผู้ช่วย',
        title: 'แบบฟอร์มนำเข้าเจ้าหน้าที่หลักสูตร & ผู้ช่วยเจ้าหน้าที่ คณะพุทธศาสตร์ มจร',
        subtitle: 'รหัสผ่านเริ่มต้นกำหนดเป็น Fb8323mcu อัตโนมัติ (หากเว้นว่างอีเมล ระบบจะสร้าง officerXX@mcu.ac.th ให้อัตโนมัติ)',
        headers,
        rows: sampleRows,
        columnWidths: [26, 26, 26, 30, 16, 36, 18],
      };
      downloadXlsx(`${fileTitle}.xlsx`, [sheet]);
    }
  };

  // Execute Batch Import
  const handleExecuteImport = async () => {
    if (parsedList.length === 0) return;

    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'batch-import-instructors',
          instructors: parsedList.map((item) => ({
            name: item.name,
            email: item.email,
            password: item.password || 'Fb8323mcu',
            instructorType: item.position,
            department: item.department || 'สำนักงานคณบดี คณะพุทธศาสตร์',
            phoneNumber: item.phoneNumber,
            role: item.role,
            isActingOfficer: item.isActingOfficer,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'เกิดข้อผิดพลาดในการนำเข้าข้อมูล');
      }

      const msg = `นำเข้าข้อมูลเรียบร้อยแล้ว: เพิ่มบัญชีใหม่ ${data.createdCount || 0} ท่าน, อัปเดตข้อมูลเดิม ${data.updatedCount || 0} ท่าน`;
      setSubmitSuccess(msg);

      // Notify parent to refresh user list
      onSuccess();

      // Show confirmation and close modal so user immediately sees the updated list
      alert(msg);
      onClose();
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Export Handlers
  const handleExportXlsx = () => {
    const headers = [
      'ลำดับ',
      'ชื่อ-นามสกุล',
      'บทบาทในระบบ',
      'หน้าที่/ตำแหน่ง',
      'ภาควิชา/หน่วยงาน',
      'เบอร์โทรศัพท์',
      'ไอดีเข้าใช้งาน (Username/Email)',
      'รหัสผ่านเริ่มต้น',
      'สถานะการใช้งาน',
    ];

    const dataRows = filteredOfficers.map((u, idx) => {
      const isActing = Boolean((u as any).isActingOfficer);
      const roleText = u.role === 'OFFICER' ? 'เจ้าหน้าที่หลักสูตร' : isActing ? 'อาจารย์ผู้ช่วยเจ้าหน้าที่' : 'เจ้าหน้าที่ทั่วไป (Staff)';
      const pwd = u.defaultPassword || (u as any).password || 'Fb8323mcu';

      return [
        idx + 1,
        u.name,
        roleText,
        u.instructorType || (isActing ? 'ผู้ช่วยเจ้าหน้าที่' : 'เจ้าหน้าที่หลักสูตร'),
        u.department || 'สำนักงานคณบดี คณะพุทธศาสตร์',
        (u as any).phoneNumber || '-',
        u.email,
        pwd,
        u.isActive !== false ? 'เปิดใช้งาน' : 'ระงับการใช้งาน',
      ];
    });

    const sheet: XlsxSheet = {
      name: 'เจ้าหน้าที่และผู้ช่วย',
      title: 'รายชื่อเจ้าหน้าที่หลักสูตรและผู้ช่วยเจ้าหน้าที่ คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย',
      subtitle: `ส่งออกข้อมูล ณ วันที่ ${new Date().toLocaleDateString('th-TH')} • จำนวน ${filteredOfficers.length} ท่าน (รหัสผ่านเริ่มต้น: Fb8323mcu)`,
      headers,
      rows: dataRows,
      columnWidths: [8, 28, 22, 24, 30, 16, 32, 18, 14],
    };

    downloadXlsx(`รายชื่อเจ้าหน้าที่และผู้ช่วยเจ้าหน้าที่_Fb8323mcu_${new Date().toISOString().substring(0, 10)}.xlsx`, [sheet]);
  };

  const handleExportCsv = () => {
    const headers = [
      'ลำดับ',
      'ชื่อ-นามสกุล',
      'บทบาทในระบบ',
      'หน้าที่/ตำแหน่ง',
      'ภาควิชา/หน่วยงาน',
      'เบอร์โทรศัพท์',
      'ไอดีเข้าใช้งาน (Username/Email)',
      'รหัสผ่านเริ่มต้น',
      'สถานะการใช้งาน',
    ];

    const dataRows = filteredOfficers.map((u, idx) => {
      const isActing = Boolean((u as any).isActingOfficer);
      const roleText = u.role === 'OFFICER' ? 'เจ้าหน้าที่หลักสูตร' : isActing ? 'อาจารย์ผู้ช่วยเจ้าหน้าที่' : 'เจ้าหน้าที่ทั่วไป (Staff)';
      const pwd = u.defaultPassword || (u as any).password || 'Fb8323mcu';

      return [
        idx + 1,
        u.name,
        roleText,
        u.instructorType || (isActing ? 'ผู้ช่วยเจ้าหน้าที่' : 'เจ้าหน้าที่หลักสูตร'),
        u.department || 'สำนักงานคณบดี คณะพุทธศาสตร์',
        (u as any).phoneNumber || '-',
        u.email,
        pwd,
        u.isActive !== false ? 'เปิดใช้งาน' : 'ระงับการใช้งาน',
      ];
    });

    downloadCsvFile(`รายชื่อเจ้าหน้าที่และผู้ช่วยเจ้าหน้าที่_Fb8323mcu.csv`, headers, dataRows);
  };

  const handleCopyLineBroadcast = () => {
    const lines = filteredOfficers.map((u, idx) => {
      const isActing = Boolean((u as any).isActingOfficer);
      const roleTag = u.role === 'OFFICER' ? 'เจ้าหน้าที่หลักสูตร' : isActing ? 'ผู้ช่วยเจ้าหน้าที่' : 'เจ้าหน้าที่';
      const pwd = u.defaultPassword || (u as any).password || 'Fb8323mcu';
      return `${idx + 1}. ${u.name} (${roleTag})\n   ไอดี: ${u.email}\n   รหัสผ่าน: ${pwd}`;
    });

    const fullMsg = `📋 ข้อมูลบัญชีผู้ใช้ระบบ: เจ้าหน้าที่หลักสูตรและผู้ช่วยเจ้าหน้าที่\nคณะพุทธศาสตร์ มจร\n\n${lines.join('\n\n')}\n\n🔗 เข้าใช้งานระบบได้ที่: https://ne-ser-fb.vercel.app/login`;
    navigator.clipboard.writeText(fullMsg);
    setCopiedAllTable(true);
    setTimeout(() => setCopiedAllTable(false), 3000);
  };

  const handleCopySingleLine = (u: UserAccount) => {
    const pwd = u.defaultPassword || (u as any).password || 'Fb8323mcu';
    const text = `ข้อมูลเข้าสู่ระบบเจ้าหน้าที่ มจร:\nชื่อ: ${u.name}\nไอดี: ${u.email}\nรหัสผ่าน: ${pwd}\nลิงก์: https://ne-ser-fb.vercel.app/login`;
    navigator.clipboard.writeText(text);
    setCopiedLineId(u.id);
    setTimeout(() => setCopiedLineId(null), 2500);
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-in fade-in print:static print:inset-auto print:p-0 print:bg-white print:block">
      <div className="bg-white rounded-3xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 print:max-w-none print:max-h-none print:shadow-none print:border-none print:rounded-none print:overflow-visible print:block">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b px-6 py-4 bg-gradient-to-r from-teal-800 via-emerald-800 to-slate-900 text-white shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-white/10 text-teal-300 border border-white/20 shadow-inner">
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-base tracking-tight text-white">
                  ระบบจัดการและนำเข้า/ส่งออก เจ้าหน้าที่หลักสูตร &amp; ผู้ช่วยเจ้าหน้าที่
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-400 text-amber-950">
                  Auto ID &amp; Password: Fb8323mcu
                </span>
              </div>
              <p className="text-xs text-teal-200/90 mt-0.5">
                สร้างไอดี officerXX@mcu.ac.th รหัสผ่านอัตโนมัติ (Fb8323mcu) และออกบัตรประจำตัวพร้อม QR เข้าระบบ (6:1 / 4:1)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/90 hover:text-white font-bold transition cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center flex-wrap border-b border-slate-200 bg-slate-50 px-6 shrink-0 text-xs font-bold print:hidden">
          <button
            type="button"
            onClick={() => setActiveTab('IMPORT')}
            className={`py-3 px-4 border-b-2 transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'IMPORT'
                ? 'border-emerald-600 text-emerald-800 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Upload className="w-4 h-4 text-emerald-600" />
            <span>📥 นำเข้าเป็นชุด &amp; สร้างไอดีอัตโนมัติ (Batch Import)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('EXPORT')}
            className={`py-3 px-4 border-b-2 transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'EXPORT'
                ? 'border-emerald-600 text-emerald-800 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Download className="w-4 h-4 text-emerald-600" />
            <span>📤 ส่งออกรายชื่อและรหัสผ่าน (Export Excel: {currentOfficers.length} ท่าน)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('CARDS')}
            className={`py-3 px-4 border-b-2 transition flex items-center gap-2 cursor-pointer ${
              activeTab === 'CARDS'
                ? 'border-teal-600 text-teal-900 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <IdCard className="w-4 h-4 text-teal-600" />
            <span>🪪 ออกบัตรประจำตัว ({currentOfficers.length} ท่าน)</span>
            <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold bg-teal-100 text-teal-800">
              QR เข้าระบบ • 6:1 / 4:1
            </span>
          </button>
        </div>

        {/* Tab 1: IMPORT */}
        {activeTab === 'IMPORT' && (
          <OfficerImportTab
            fileInputRef={fileInputRef}
            handleFileUpload={handleFileUpload}
            handleDownloadTemplate={handleDownloadTemplate}
            defaultRoleOption={defaultRoleOption}
            setDefaultRoleOption={setDefaultRoleOption}
            passwordOption={passwordOption}
            setPasswordOption={setPasswordOption}
            customPassword={customPassword}
            setCustomPassword={setCustomPassword}
            rawText={rawText}
            handleTextChange={handleTextChange}
            parsedList={parsedList}
            setParsedList={setParsedList}
            submitError={submitError}
            submitSuccess={submitSuccess}
          />
        )}

        {/* Tab 2: EXPORT */}
        {activeTab === 'EXPORT' && (
          <OfficerExportTab
            filteredOfficers={filteredOfficers}
            exportSearch={exportSearch}
            setExportSearch={setExportSearch}
            exportRoleFilter={exportRoleFilter}
            setExportRoleFilter={setExportRoleFilter}
            copiedLineId={copiedLineId}
            copiedAllTable={copiedAllTable}
            onCopySingleLine={handleCopySingleLine}
            onCopyAllTable={handleCopyLineBroadcast}
            onExportXlsx={handleExportXlsx}
            onExportCsv={handleExportCsv}
            onOpenIdCardsTab={() => setActiveTab('CARDS')}
          />
        )}

        {/* Tab 3: OFFICER ID CARDS WITH LOGIN QR */}
        {activeTab === 'CARDS' && (
          <OfficerIdCardTab currentOfficers={currentOfficers} />
        )}

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t bg-slate-50 shrink-0 print:hidden">
          <div className="text-xs text-slate-500">
            {activeTab === 'IMPORT' ? (
              <span>ระบบรองรับการสร้างไอดีอัตโนมัติ officerXX@mcu.ac.th พร้อมรหัสผ่าน Fb8323mcu</span>
            ) : activeTab === 'CARDS' ? (
              <span>รองรับการจัดพิมพ์บัตรประจำตัวเจ้าหน้าที่พร้อม QR เข้าระบบ อัตราส่วน 6:1 และ 4:1 (PDF / PNG / พิมพ์ A4)</span>
            ) : (
              <span>แสดงทั้งหมด {filteredOfficers.length} ท่าน จาก {currentOfficers.length} ท่านในระบบ</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>

            {activeTab === 'IMPORT' && (
              <button
                type="button"
                onClick={handleExecuteImport}
                disabled={isSubmitting || parsedList.length === 0}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {isSubmitting
                    ? 'กำลังบันทึกข้อมูล...'
                    : `ยืนยันการนำเข้าข้อมูล (${parsedList.length} ท่าน)`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
