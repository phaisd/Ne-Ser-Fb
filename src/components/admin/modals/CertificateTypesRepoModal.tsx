'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  Plus,
  Edit2,
  Trash2,
  Search,
  FileText,
  CheckCircle2,
  XCircle,
  GraduationCap,
  Home,
  Award,
  Landmark,
  Smartphone,
  Globe,
  PlaneTakeoff,
  FileCheck,
  BookOpen,
  UserCheck,
  ShieldCheck,
  AlertCircle,
  Check,
  Layers,
  Sparkles,
  Upload,
  Download,
  FileSpreadsheet,
  QrCode,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { CertIssueLanguage } from '@/types';
import {
  CERT_BODY_PLACEHOLDERS,
  CERT_ISSUE_LANGUAGE_META,
  normalizeIssueLanguage,
} from '@/lib/certificates/certTemplateHelpers';
import {
  type CertTypeCsvParseResult,
  type CertificateTypeRecord,
  generateCertificateTypesCsvTemplate,
  parseCertificateTypesCsv,
  serializeCertificateTypesToCsv,
} from '@/lib/certificates/certTypeCsv';
import { CertificateTypesQrModal } from './CertificateTypesQrModal';

interface CertificateType extends CertificateTypeRecord {
  targetAudience: 'THAI' | 'INTERNATIONAL' | 'STAFF' | 'CANDIDATE' | 'ALL';
}

interface CertificateTypesRepoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessMessage?: (msg: string) => void;
}

const AVAILABLE_ICONS = [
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

const AUDIENCE_OPTIONS = [
  { value: 'ALL', label: 'ทั้งหมด (ทุกกลุ่ม)' },
  { value: 'THAI', label: 'นิสิตไทย' },
  { value: 'INTERNATIONAL', label: 'นิสิตต่างชาติ' },
  { value: 'STAFF', label: 'อาจารย์และเจ้าหน้าที่' },
  { value: 'CANDIDATE', label: 'ผู้ผ่านการคัดเลือก' },
];

export function CertificateTypesRepoModal({
  isOpen,
  onClose,
  onSuccessMessage,
}: CertificateTypesRepoModalProps) {
  const [types, setTypes] = useState<CertificateType[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [audienceFilter, setAudienceFilter] = useState<
    'ALL' | 'THAI' | 'INTERNATIONAL' | 'STAFF' | 'CANDIDATE'
  >('ALL');
  const [languageFilter, setLanguageFilter] = useState<'ALL' | CertIssueLanguage>('ALL');

  // Form State for Add / Edit
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showBodyTemplates, setShowBodyTemplates] = useState(false);
  const [formData, setFormData] = useState<Partial<CertificateType>>({
    code: '',
    name: '',
    nameEn: '',
    targetAudience: 'THAI',
    issueLanguage: 'TH',
    badge: 'นิสิตไทย',
    category: 'ACADEMIC',
    iconName: 'GraduationCap',
    description: '',
    descriptionEn: '',
    templateType: 'THAI_BONAFIDE',
    templateTypeTh: 'THAI_STANDARD',
    templateTypeEn: 'ENG_CERT',
    bodyTemplateTh: '',
    bodyTemplateEn: '',
    isActive: true,
  });

  // Delete State
  const [deletingType, setDeletingType] = useState<CertificateType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // CSV Import State
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);
  const [csvPreview, setCsvPreview] = useState<CertTypeCsvParseResult | null>(null);
  const [csvFileName, setCsvFileName] = useState<string>('');
  const [isImportingCsv, setIsImportingCsv] = useState(false);

  // Sheets Sync State
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);

  // QR Modal State
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrTargetCert, setQrTargetCert] = useState<CertificateType | null>(null);
  const [qrInitialMode, setQrInitialMode] = useState<'SINGLE' | 'BOARD'>('BOARD');

  // Fetch certificate types
  const fetchTypes = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/certificates?action=types');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setTypes(data.data);
      }
    } catch (err) {
      console.error('Error loading cert types:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchTypes();
      setIsEditing(false);
      setEditingId(null);
      setCsvPreview(null);
    }
  }, [isOpen]);

  const langCounts = useMemo(() => {
    let th = 0;
    let en = 0;
    let both = 0;
    types.forEach((t) => {
      const l = normalizeIssueLanguage(t.issueLanguage, t);
      if (l === 'TH') th++;
      else if (l === 'EN') en++;
      else both++;
    });
    return { th, en, both };
  }, [types]);

  const filteredTypes = useMemo(() => {
    return types.filter((t) => {
      const matchAudience = audienceFilter === 'ALL' || t.targetAudience === audienceFilter;
      const itemLang = normalizeIssueLanguage(t.issueLanguage, t);
      const matchLang = languageFilter === 'ALL' || itemLang === languageFilter;
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        (t.nameEn && t.nameEn.toLowerCase().includes(q)) ||
        (t.code && t.code.toLowerCase().includes(q)) ||
        (t.description && t.description.toLowerCase().includes(q)) ||
        (t.descriptionEn && t.descriptionEn.toLowerCase().includes(q)) ||
        (t.badge && t.badge.toLowerCase().includes(q));
      return matchAudience && matchLang && matchSearch;
    });
  }, [types, audienceFilter, languageFilter, search]);

  if (!isOpen) return null;

  const notify = (msg: string) => {
    if (onSuccessMessage) onSuccessMessage(msg);
    else alert(msg);
  };

  const handleOpenAddForm = () => {
    setEditingId(null);
    setCsvPreview(null);
    setShowBodyTemplates(false);
    setFormData({
      code: `CERT-${types.length + 1}`,
      name: '',
      nameEn: '',
      targetAudience: 'THAI',
      issueLanguage: 'TH',
      badge: 'นิสิตไทย',
      category: 'ACADEMIC',
      iconName: 'GraduationCap',
      description: '',
      descriptionEn: '',
      templateType: 'THAI_BONAFIDE',
      templateTypeTh: 'THAI_STANDARD',
      templateTypeEn: 'ENG_CERT',
      bodyTemplateTh: '',
      bodyTemplateEn: '',
      isActive: true,
    });
    setIsEditing(true);
  };

  const handleOpenEditForm = (item: CertificateType) => {
    setEditingId(item.id);
    setCsvPreview(null);
    setShowBodyTemplates(Boolean(item.bodyTemplateTh || item.bodyTemplateEn));
    setFormData({
      code: item.code,
      name: item.name,
      nameEn: item.nameEn || '',
      targetAudience: item.targetAudience,
      issueLanguage: normalizeIssueLanguage(item.issueLanguage, item),
      badge: item.badge,
      category: item.category,
      iconName: item.iconName || 'FileText',
      description: item.description,
      descriptionEn: item.descriptionEn || '',
      templateType: item.templateType,
      templateTypeTh: item.templateTypeTh || 'THAI_STANDARD',
      templateTypeEn: item.templateTypeEn || 'ENG_CERT',
      bodyTemplateTh: item.bodyTemplateTh || '',
      bodyTemplateEn: item.bodyTemplateEn || '',
      isActive: item.isActive !== false,
    });
    setIsEditing(true);
  };

  const handleAudienceChange = (
    aud: 'THAI' | 'INTERNATIONAL' | 'STAFF' | 'CANDIDATE' | 'ALL'
  ) => {
    let defaultBadge = 'นิสิตไทย';
    let defaultTemplate = 'THAI_BONAFIDE';
    let defaultIcon = 'GraduationCap';
    let defaultLang: CertIssueLanguage = 'TH';

    if (aud === 'INTERNATIONAL') {
      defaultBadge = 'International / ต่างชาติ';
      defaultTemplate = 'INT_BONAFIDE_EN';
      defaultIcon = 'Globe';
      defaultLang = 'BOTH';
    } else if (aud === 'STAFF') {
      defaultBadge = 'อาจารย์/บุคลากร';
      defaultTemplate = 'STAFF_EMPLOYMENT';
      defaultIcon = 'UserCheck';
      defaultLang = 'BOTH';
    } else if (aud === 'CANDIDATE') {
      defaultBadge = 'ผู้ผ่านการคัดเลือก';
      defaultTemplate = 'CANDIDATE_OFFER';
      defaultIcon = 'FileCheck';
      defaultLang = 'BOTH';
    }

    setFormData((prev) => ({
      ...prev,
      targetAudience: aud,
      badge: defaultBadge,
      templateType: defaultTemplate,
      iconName: defaultIcon,
      issueLanguage: editingId ? prev.issueLanguage : defaultLang,
    }));
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) {
      alert('กรุณากรอกชื่อหนังสือรับรอง');
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingId) {
        const res = await fetch('/api/certificates?action=types', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: editingId,
            ...formData,
          }),
        });
        const resData = await res.json();
        if (resData.success) {
          notify(`บันทึกการแก้ไข "${formData.name}" สำเร็จ (ซิงค์ข้อมูลแล้ว)`);
          setIsEditing(false);
          setEditingId(null);
          await fetchTypes();
        } else {
          alert('ไม่สามารถบันทึกได้: ' + (resData.error || 'Unknown error'));
        }
      } else {
        const res = await fetch('/api/certificates?action=types', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData),
        });
        const resData = await res.json();
        if (resData.success) {
          notify(`เพิ่มประเภทหนังสือรับรอง "${formData.name}" สำเร็จ (ซิงค์ข้อมูลแล้ว)`);
          setIsEditing(false);
          await fetchTypes();
        } else {
          alert('ไม่สามารถเพิ่มได้: ' + (resData.error || 'Unknown error'));
        }
      }
    } catch (err: unknown) {
      alert('เกิดข้อผิดพลาดในการบันทึก: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (item: CertificateType) => {
    try {
      const updatedStatus = !item.isActive;
      const res = await fetch('/api/certificates?action=types', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          isActive: updatedStatus,
        }),
      });
      const resData = await res.json();
      if (resData.success) {
        setTypes((prev) =>
          prev.map((t) => (t.id === item.id ? { ...t, isActive: updatedStatus } : t))
        );
      }
    } catch (err) {
      console.error('Failed to toggle active status:', err);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deletingType) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/certificates?action=types&id=${deletingType.id}`, {
        method: 'DELETE',
      });
      const resData = await res.json();
      if (resData.success) {
        notify(`ลบประเภทหนังสือรับรอง "${deletingType.name}" เรียบร้อยแล้ว`);
        setDeletingType(null);
        await fetchTypes();
      } else {
        alert('ลบไม่สำเร็จ: ' + (resData.error || 'Unknown error'));
      }
    } catch (err: unknown) {
      alert('เกิดข้อผิดพลาดในการลบ: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Export CSV
  const handleExportCsv = () => {
    const csvContent = serializeCertificateTypesToCsv(types);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `certificate_types_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify(`ส่งออกคลังประเภทหนังสือรับรอง ${types.length} รายการเป็นไฟล์ CSV เรียบร้อยแล้ว`);
  };

  // Download CSV Template
  const handleDownloadCsvTemplate = () => {
    const csvContent = generateCertificateTypesCsvTemplate();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'certificate_types_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Handle CSV File Selected
  const handleCsvFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCertificateTypesCsv(text, types);
      setCsvFileName(file.name);
      setCsvPreview(parsed);
      setIsEditing(false);
    } catch (err) {
      alert('ไม่สามารถอ่านไฟล์ CSV ได้: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      if (csvFileInputRef.current) csvFileInputRef.current.value = '';
    }
  };

  // Confirm CSV Import
  const handleConfirmCsvImport = async () => {
    if (!csvPreview) return;
    const validItems = csvPreview.items
      .filter((item) => item.errors.length === 0)
      .map((item) => item.record);

    if (validItems.length === 0) {
      alert('ไม่มีรายการที่ถูกต้องสำหรับนำเข้า');
      return;
    }

    setIsImportingCsv(true);
    try {
      const res = await fetch('/api/certificates?action=import_types', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: validItems }),
      });
      const data = await res.json();
      if (data.success) {
        notify(
          `นำเข้า CSV สำเร็จ! เพิ่มใหม่ ${data.created} รายการ, แก้ไข ${data.updated} รายการ${
            data.syncedToSheets ? ' (ซิงค์ Google Sheets แล้ว)' : ''
          }`
        );
        setCsvPreview(null);
        setCsvFileName('');
        await fetchTypes();
      } else {
        alert('นำเข้า CSV ไม่สำเร็จ: ' + (data.error || 'Unknown error'));
      }
    } catch (err) {
      alert('เกิดข้อผิดพลาดในการนำเข้า CSV: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsImportingCsv(false);
    }
  };

  // Manual Sync to Google Sheets
  const handleSyncTypesToSheets = async () => {
    setIsSyncingSheets(true);
    try {
      const res = await fetch('/api/certificates?action=sync_types_sheets', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        notify(`ซิงค์คลังประเภทหนังสือรับรอง (${data.count} รายการ) ไปยัง Google Sheets แท็บ CertificateTypes สำเร็จ`);
      } else {
        alert('ซิงค์ Google Sheets ไม่สำเร็จ: ' + (data.error || 'Unknown error'));
      }
    } catch (err) {
      alert('เกิดข้อผิดพลาดในการซิงค์: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsSyncingSheets(false);
    }
  };

  const appendPlaceholder = (field: 'bodyTemplateTh' | 'bodyTemplateEn', token: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: `${prev[field] || ''}${prev[field] ? ' ' : ''}${token}`,
    }));
  };

  const renderIconBadge = (iconName?: string) => {
    switch (iconName) {
      case 'GraduationCap':
        return <GraduationCap className="w-5 h-5 text-purple-600" />;
      case 'Home':
        return <Home className="w-5 h-5 text-amber-600" />;
      case 'Award':
        return <Award className="w-5 h-5 text-blue-600" />;
      case 'Landmark':
        return <Landmark className="w-5 h-5 text-emerald-600" />;
      case 'Smartphone':
        return <Smartphone className="w-5 h-5 text-indigo-600" />;
      case 'Globe':
        return <Globe className="w-5 h-5 text-cyan-600" />;
      case 'PlaneTakeoff':
        return <PlaneTakeoff className="w-5 h-5 text-sky-600" />;
      case 'FileCheck':
        return <FileCheck className="w-5 h-5 text-emerald-600" />;
      case 'BookOpen':
        return <BookOpen className="w-5 h-5 text-amber-600" />;
      case 'UserCheck':
        return <UserCheck className="w-5 h-5 text-indigo-600" />;
      case 'ShieldCheck':
        return <ShieldCheck className="w-5 h-5 text-teal-600" />;
      default:
        return <FileText className="w-5 h-5 text-purple-600" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/90 w-full max-w-6xl max-h-[93vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/80 bg-gradient-to-r from-purple-50/80 via-white to-indigo-50/50 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-600 text-white flex items-center justify-center shadow-md shadow-purple-200">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 flex flex-wrap items-center gap-2">
                คลังประเภทหนังสือรับรอง (Certificate Types Repository)
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-semibold">
                  {types.length} ประเภท
                </span>
              </h2>
              <p className="text-xs text-slate-500">
                แยกประเภทหนังสือภาษาไทย/อังกฤษ • Import/Export CSV • สร้าง QR Code แยกรายแบบฟอร์ม • ซิงค์ Google Sheets ถาวร
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {!isEditing && (
              <button
                type="button"
                onClick={handleOpenAddForm}
                className="px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มหนังสือรับรอง</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQrTargetCert(null);
                setQrInitialMode('BOARD');
                setQrModalOpen(true);
              }}
              className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
              title="สร้างและพิมพ์ QR Code แบบฟอร์มหนังสือรับรอง แยกชุดภาษาไทยและภาษาอังกฤษ"
            >
              <QrCode className="w-4 h-4" />
              <span>QR Code แบบฟอร์ม (ไทย/อังกฤษ)</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              title="ปิดหน้าต่าง"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* CSV & Sheets Action Sub-Toolbar */}
        <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50/90 flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={csvFileInputRef}
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={handleCsvFileSelected}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => csvFileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="นำเข้าไฟล์ CSV เพื่อเพิ่มรายการใหม่หรือแก้ไขรายการเดิม (จับคู่จาก id หรือ code)"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV (เพิ่ม/แก้ไข)</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="ส่งออกรายการประเภทหนังสือรับรองทั้งหมดเป็น CSV (เปิดใน Excel ได้ทันที)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV ({types.length})</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsvTemplate}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1.5 transition cursor-pointer"
              title="ดาวน์โหลดไฟล์ CSV ตัวอย่างพร้อมคำอธิบายคอลัมน์และข้อความต้นฉบับ"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
              <span>โหลดแม่แบบ CSV</span>
            </button>

            <button
              type="button"
              onClick={handleSyncTypesToSheets}
              disabled={isSyncingSheets}
              className="px-3 py-1.5 rounded-xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
              title="ซิงค์คลังประเภทหนังสือรับรองไปยัง Google Sheets แท็บ CertificateTypes"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`} />
              <span>{isSyncingSheets ? 'กำลังซิงค์...' : 'ซิงค์ Google Sheets'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-bold">
              🇹🇭 ไทยเท่านั้น: {langCounts.th}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold">
              🌐 อังกฤษเท่านั้น: {langCounts.en}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
              🇹🇭🌐 ทั้ง 2 ภาษา: {langCounts.both}
            </span>
          </div>
        </div>

        {/* CSV Import Preview Drawer */}
        {csvPreview && (
          <div className="p-4 sm:p-5 border-b border-indigo-200 bg-indigo-50/50 shrink-0 max-h-[45vh] overflow-y-auto space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-indigo-950 flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
                  ตรวจสอบข้อมูลก่อนนำเข้า CSV: <span className="font-mono text-indigo-700">{csvFileName}</span>
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  จับคู่รายการเดิมจาก <code className="bg-white px-1 rounded">id</code> หรือ{' '}
                  <code className="bg-white px-1 rounded">code</code> อัตโนมัติ (แถวที่ตรงจะอัปเดต แถวใหม่จะเพิ่มเข้าคลัง)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCsvPreview(null);
                  setCsvFileName('');
                }}
                className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
              >
                ปิดพรีวิว
              </button>
            </div>

            {csvPreview.globalError ? (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold">
                ⚠️ {csvPreview.globalError}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-bold">
                    + เพิ่มใหม่: {csvPreview.createCount} รายการ
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold">
                    ✎ แก้ไขรายการเดิม: {csvPreview.updateCount} รายการ
                  </span>
                  {csvPreview.errorCount > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-800 font-bold">
                      ⚠️ ข้อมูลไม่ครบ (ข้าม): {csvPreview.errorCount} รายการ
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500">
                    คอลัมน์ที่พบ: {csvPreview.detectedColumns.join(', ')}
                  </span>
                </div>

                <div className="bg-white rounded-xl border border-indigo-200/80 overflow-x-auto max-h-48 overflow-y-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 border-b text-slate-600 font-bold sticky top-0">
                      <tr>
                        <th className="px-2.5 py-2">แถว</th>
                        <th className="px-2.5 py-2">การดำเนินการ</th>
                        <th className="px-2.5 py-2">รหัส</th>
                        <th className="px-2.5 py-2">ชื่อหนังสือ (ไทย / อังกฤษ)</th>
                        <th className="px-2.5 py-2">กลุ่มเป้าหมาย</th>
                        <th className="px-2.5 py-2">ภาษา</th>
                        <th className="px-2.5 py-2">ข้อความต้นฉบับ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {csvPreview.items.map((item) => {
                        const lang = normalizeIssueLanguage(item.record.issueLanguage, item.record);
                        const hasBody = Boolean(
                          item.record.bodyTemplateTh || item.record.bodyTemplateEn
                        );
                        return (
                          <tr
                            key={item.rowNumber}
                            className={item.errors.length > 0 ? 'bg-red-50/70' : 'hover:bg-slate-50'}
                          >
                            <td className="px-2.5 py-1.5 font-mono text-slate-500">#{item.rowNumber}</td>
                            <td className="px-2.5 py-1.5">
                              {item.errors.length > 0 ? (
                                <span className="text-red-700 font-bold">{item.errors.join(', ')}</span>
                              ) : item.action === 'UPDATE' ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                  แก้ไขเดิม
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                                  เพิ่มใหม่
                                </span>
                              )}
                            </td>
                            <td className="px-2.5 py-1.5 font-mono font-bold text-purple-800">
                              {item.record.code}
                            </td>
                            <td className="px-2.5 py-1.5">
                              <div className="font-bold text-slate-900">{item.record.name}</div>
                              {item.record.nameEn && (
                                <div className="text-[10px] text-slate-500">{item.record.nameEn}</div>
                              )}
                            </td>
                            <td className="px-2.5 py-1.5 font-semibold">{item.record.targetAudience}</td>
                            <td className="px-2.5 py-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${CERT_ISSUE_LANGUAGE_META[lang].badgeClass}`}
                              >
                                {CERT_ISSUE_LANGUAGE_META[lang].shortLabel}
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-[10px] text-slate-500">
                              {hasBody ? '✨ มีข้อความต้นฉบับ' : 'ค่าเริ่มต้นระบบ'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCsvPreview(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmCsvImport}
                    disabled={isImportingCsv || csvPreview.createCount + csvPreview.updateCount === 0}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {isImportingCsv
                        ? 'กำลังนำเข้าและซิงค์ Sheets...'
                        : `ยืนยันนำเข้า ${csvPreview.createCount + csvPreview.updateCount} รายการ`}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Form Drawer (Add / Edit) */}
        {isEditing && (
          <form
            onSubmit={handleSaveForm}
            className="p-5 border-b border-purple-200 bg-purple-50/40 shrink-0 space-y-4 max-h-[54vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-purple-100 pb-2">
              <h3 className="text-sm font-bold text-purple-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600" />
                {editingId ? 'แก้ไขข้อมูลประเภทหนังสือรับรอง' : 'เพิ่มประเภทหนังสือรับรองใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="text-xs text-slate-500 hover:text-slate-800 font-medium px-2 py-1 rounded-lg hover:bg-slate-200/50 cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  รหัสเอกสาร (Code) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น TH-05, INT-04"
                  value={formData.code || ''}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  กลุ่มเป้าหมาย (Audience)
                </label>
                <select
                  value={formData.targetAudience || 'THAI'}
                  onChange={(e) => handleAudienceChange(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-medium"
                >
                  <option value="THAI">นิสิตไทย (THAI)</option>
                  <option value="INTERNATIONAL">นิสิตต่างชาติ (INTERNATIONAL)</option>
                  <option value="STAFF">อาจารย์/บุคลากร (STAFF)</option>
                  <option value="CANDIDATE">ผู้ผ่านคัดเลือก (CANDIDATE)</option>
                  <option value="ALL">ทุกคน (ALL)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ภาษาของหนังสือที่ออกได้ <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.issueLanguage || 'TH'}
                  onChange={(e) =>
                    setFormData({ ...formData, issueLanguage: e.target.value as CertIssueLanguage })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-indigo-300 bg-indigo-50/40 font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="TH">🇹🇭 เฉพาะภาษาไทย (TH)</option>
                  <option value="EN">🌐 เฉพาะภาษาอังกฤษ (EN)</option>
                  <option value="BOTH">🇹🇭🌐 ออกได้ทั้ง 2 ภาษา (BOTH)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">หมวดหมู่ (Category)</label>
                <input
                  type="text"
                  placeholder="ACADEMIC, VISA, BANK, DORM"
                  value={formData.category || ''}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  ชื่อหนังสือรับรอง ภาษาไทย (Name TH) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="เช่น หนังสือรับรองสถานภาพความเป็นนิสิต"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-medium"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  ชื่อหนังสือรับรอง ภาษาอังกฤษ (Name EN)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Student Status Certificate (Bonafide)"
                  value={formData.nameEn || ''}
                  onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">ป้ายกำกับ (Badge)</label>
                <input
                  type="text"
                  placeholder="เช่น นิสิตไทย, International"
                  value={formData.badge || ''}
                  onChange={(e) => setFormData({ ...formData, badge: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">ไอคอน (Icon)</label>
                <select
                  value={formData.iconName || 'FileText'}
                  onChange={(e) => setFormData({ ...formData, iconName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                >
                  {AVAILABLE_ICONS.map((ic) => (
                    <option key={ic.name} value={ic.name}>
                      {ic.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  แบบฟอร์มพิมพ์ภาษาไทย (Template TH)
                </label>
                <select
                  value={formData.templateTypeTh || 'THAI_STANDARD'}
                  onChange={(e) => setFormData({ ...formData, templateTypeTh: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                >
                  <option value="THAI_STANDARD">หนังสือรับรองมาตรฐานไทย (THAI_STANDARD)</option>
                  <option value="BANK_LETTER">หนังสือขอความอนุเคราะห์ธนาคาร (BANK_LETTER)</option>
                  <option value="INTERNAL_MEMO">บันทึกข้อความราชการ (INTERNAL_MEMO)</option>
                  <option value="STAFF_CERT">หนังสือรับรองบุคลากร (STAFF_CERT)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  แบบฟอร์มพิมพ์ภาษาอังกฤษ (Template EN)
                </label>
                <select
                  value={formData.templateTypeEn || 'ENG_CERT'}
                  onChange={(e) => setFormData({ ...formData, templateTypeEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                >
                  <option value="ENG_CERT">TO WHOM IT MAY CONCERN (ENG_CERT)</option>
                  <option value="STAFF_CERT">Staff Certificate (STAFF_CERT)</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  คำอธิบายภาษาไทย (Description TH)
                </label>
                <textarea
                  rows={2}
                  placeholder="คำอธิบายสั้นๆ สำหรับแสดงบนการ์ด..."
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  คำอธิบายภาษาอังกฤษ (Description EN)
                </label>
                <textarea
                  rows={2}
                  placeholder="Short English description shown on cards and English QR..."
                  value={formData.descriptionEn || ''}
                  onChange={(e) => setFormData({ ...formData, descriptionEn: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              {/* Advanced: Custom Letter Body Templates (TH / EN) */}
              <div className="md:col-span-4">
                <button
                  type="button"
                  onClick={() => setShowBodyTemplates(!showBodyTemplates)}
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 bg-white hover:bg-purple-50/70 text-purple-900 font-bold flex items-center justify-between cursor-pointer transition"
                >
                  <span>
                    📝 ข้อความเนื้อหาจดหมายต้นฉบับ (bodyTemplateTh / bodyTemplateEn — ไม่บังคับ, แก้ไขผ่าน CSV ได้)
                  </span>
                  {showBodyTemplates ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showBodyTemplates && (
                  <div className="mt-2 p-3.5 rounded-2xl border border-purple-200 bg-white space-y-3">
                    <div className="text-[11px] text-slate-500">
                      ตัวแปรที่ระบบแทนค่าให้อัตโนมัติตอนพิมพ์ (คลิกเพื่อแทรกในช่องภาษาไทย หรือคัดลอกไปใช้ใน CSV):
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {CERT_BODY_PLACEHOLDERS.map((ph) => (
                        <button
                          key={ph.key}
                          type="button"
                          onClick={() => appendPlaceholder('bodyTemplateTh', ph.key)}
                          className="px-2 py-0.5 rounded-md bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-mono text-[10px] cursor-pointer"
                          title={`แทรก ${ph.label}`}
                        >
                          {ph.key}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-blue-900 mb-1">
                          🇹🇭 ข้อความเนื้อหาต้นฉบับ (ภาษาไทย)
                        </label>
                        <textarea
                          rows={3}
                          placeholder="เว้นว่างไว้เพื่อใช้ข้อความมาตรฐานของระบบ หรือพิมพ์ข้อความกำหนดเอง เช่น โดยหนังสือนี้ขอรับรองว่า {{fullName}} รหัสนิสิต {{studentCode}} ..."
                          value={formData.bodyTemplateTh || ''}
                          onChange={(e) =>
                            setFormData({ ...formData, bodyTemplateTh: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-indigo-900 mb-1">
                          🌐 ข้อความเนื้อหาต้นฉบับ (ภาษาอังกฤษ)
                        </label>
                        <textarea
                          rows={3}
                          placeholder="Leave blank to use default English template, or enter custom text e.g. This is to certify that {{fullName}}, Passport No. {{passportNo}}..."
                          value={formData.bodyTemplateEn || ''}
                          onChange={(e) =>
                            setFormData({ ...formData, bodyTemplateEn: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">
                  รหัสเทมเพลตอ้างอิง (Template Code)
                </label>
                <input
                  type="text"
                  placeholder="THAI_BONAFIDE, INT_VISA_EXT"
                  value={formData.templateType || ''}
                  onChange={(e) => setFormData({ ...formData, templateType: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-mono"
                />
              </div>

              <div className="md:col-span-2 flex flex-col justify-end">
                <label className="flex items-center gap-2 cursor-pointer p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 transition">
                  <input
                    type="checkbox"
                    checked={formData.isActive !== false}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500"
                  />
                  <span className="font-semibold text-slate-800">
                    เปิดให้นิสิต/บุคลากรยื่นคำร้องประเภทนี้
                  </span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-purple-100">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium transition cursor-pointer text-xs"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold transition cursor-pointer text-xs flex items-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                <span>{isSubmitting ? 'กำลังบันทึก...' : 'บันทึกประเภทหนังสือรับรอง'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Filter and Search Bar */}
        <div className="px-5 py-3 border-b border-slate-100 bg-white space-y-2 shrink-0 text-xs">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2">
            {/* Audience Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-200">
              {AUDIENCE_OPTIONS.map((aud) => (
                <button
                  key={aud.value}
                  type="button"
                  onClick={() => setAudienceFilter(aud.value as any)}
                  className={`px-2.5 py-1.5 rounded-lg transition font-medium cursor-pointer ${
                    audienceFilter === aud.value
                      ? 'bg-purple-600 text-white shadow-xs font-bold'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  {aud.label}
                </button>
              ))}
            </div>

            {/* Search Box */}
            <div className="relative min-w-[240px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="ค้นหาชื่อไทย/อังกฤษ, รหัส หรือคำอธิบาย..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
            </div>
          </div>

          {/* Language Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500">กรองตามภาษาที่ออกหนังสือ:</span>
            {(
              [
                { value: 'ALL', label: `ทุกภาษา (${types.length})` },
                { value: 'TH', label: `🇹🇭 เฉพาะภาษาไทย (${langCounts.th})` },
                { value: 'EN', label: `🌐 เฉพาะภาษาอังกฤษ (${langCounts.en})` },
                { value: 'BOTH', label: `🇹🇭🌐 ออกได้ทั้ง 2 ภาษา (${langCounts.both})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setLanguageFilter(opt.value)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                  languageFilter === opt.value
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Types List Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              กำลังโหลดรายการประเภทหนังสือรับรอง...
            </div>
          ) : filteredTypes.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-2">
              <FileText className="w-10 h-10 mx-auto text-slate-300 stroke-1" />
              <p className="text-sm font-medium">ไม่พบประเภทหนังสือรับรองตามเงื่อนไขที่เลือก</p>
              <button
                type="button"
                onClick={handleOpenAddForm}
                className="inline-flex items-center gap-1.5 text-xs text-purple-600 font-bold hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> เพิ่มประเภทหนังสือรับรองใหม่
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredTypes.map((item) => {
                const itemLang = normalizeIssueLanguage(item.issueLanguage, item);
                const langMeta = CERT_ISSUE_LANGUAGE_META[itemLang];
                const hasCustomBody = Boolean(item.bodyTemplateTh || item.bodyTemplateEn);

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border transition-all ${
                      item.isActive !== false
                        ? 'bg-white border-slate-200/90 hover:border-purple-300 hover:shadow-sm'
                        : 'bg-slate-50 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center shrink-0">
                          {renderIconBadge(item.iconName)}
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 font-bold text-[11px] font-mono">
                              {item.code || 'NO-CODE'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${langMeta.badgeClass}`}
                              title={langMeta.labelTh}
                            >
                              {langMeta.shortLabel}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                item.targetAudience === 'INTERNATIONAL'
                                  ? 'bg-cyan-50 text-cyan-800 border border-cyan-200'
                                  : item.targetAudience === 'STAFF'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : item.targetAudience === 'CANDIDATE'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : 'bg-purple-50 text-purple-800 border border-purple-200'
                              }`}
                            >
                              {item.badge || item.targetAudience}
                            </span>
                            {hasCustomBody && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[9.5px] font-bold">
                                ✨ ข้อความต้นฉบับ
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-slate-900 leading-snug">
                            {item.name}
                          </h4>
                          {item.nameEn && item.nameEn !== item.name && (
                            <p className="text-[11px] font-medium text-indigo-700/90 leading-snug">
                              {item.nameEn}
                            </p>
                          )}
                          <p className="text-xs text-slate-500 line-clamp-2">
                            {item.description || 'ไม่มีรายละเอียดเพิ่มเติม'}
                          </p>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setQrTargetCert(item);
                            setQrInitialMode('SINGLE');
                            setQrModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition cursor-pointer"
                          title="สร้าง QR Code สำหรับหนังสือรับรองเรื่องนี้ (แยกไทย/อังกฤษ)"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          className={`p-1.5 rounded-lg border text-xs transition cursor-pointer ${
                            item.isActive !== false
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-100 border-slate-200 text-slate-400 hover:bg-slate-200'
                          }`}
                          title={
                            item.isActive !== false
                              ? 'เปิดใช้งานอยู่ (คลิกเพื่อปิด)'
                              : 'ปิดใช้งานอยู่ (คลิกเพื่อเปิด)'
                          }
                        >
                          {item.isActive !== false ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <XCircle className="w-4 h-4 text-slate-400" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditForm(item)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-purple-50 hover:border-purple-300 text-slate-600 hover:text-purple-700 transition cursor-pointer"
                          title="แก้ไขข้อมูลหนังสือรับรองนี้"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeletingType(item)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 hover:border-red-300 text-slate-500 hover:text-red-600 transition cursor-pointer"
                          title="ลบหนังสือรับรองนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200/80 bg-slate-50/70 flex items-center justify-between shrink-0 text-xs">
          <div className="text-slate-500">
            แสดง {filteredTypes.length} จากทั้งหมด {types.length} รายการ
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deletingType && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl p-5 max-w-md w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">ยืนยันการลบประเภทหนังสือรับรอง</h3>
                <p className="text-xs text-slate-500">การลบนี้จะนำประเภทหนังสือนี้ออกจากระบบ</p>
              </div>
            </div>

            <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-xs space-y-1">
              <div className="font-bold text-red-900">{deletingType.name}</div>
              <div className="text-red-700 font-mono text-[11px]">รหัส: {deletingType.code}</div>
              <p className="text-red-600 text-[11px] pt-1">
                คำร้องเดิมที่ออกไปแล้วจะไม่ได้รับผลกระทบ แต่ผู้ใช้จะไม่สามารถเลือกประเภทนี้ได้อีก
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingType(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-100 text-xs cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isSubmitting}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? 'กำลังลบ...' : 'ยืนยันลบ'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Certificate Types QR Studio Modal */}
      <CertificateTypesQrModal
        isOpen={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        certTypes={types}
        initialCert={qrTargetCert}
        initialMode={qrInitialMode}
      />
    </div>
  );
}
