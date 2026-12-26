'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  User,
  Shield,
  ShieldCheck,
  Lock,
  Phone,
  Mail,
  MapPin,
  Save,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  GraduationCap,
  Calendar,
  BookOpen,
  ArrowRight,
  LogOut,
  RefreshCw,
  QrCode,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { getAuthUser, isAdminOrOfficer, saveAuthSession, clearAuthSession } from '@/lib/auth-client';
import { getErrorMessage } from '@/lib/utils/error';
import type { AuthUser } from '@/types';
import { Student, getStatusBadge } from '@/components/students/types';
import { MyAdvisorCard } from '@/components/students/MyAdvisorCard';

interface ProfileFormSnapshot {
  phoneNumber?: string;
  email?: string;
  address?: string;
  subdistrict?: string;
  district?: string;
  province?: string;
  postalCode?: string;
  remarks?: string;
}

function StudentProfileContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [student, setStudent] = useState<Student | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Form editable states
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [subdistrict, setSubdistrict] = useState('');
  const [district, setDistrict] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [remarks, setRemarks] = useState('');

  // Initial values for reset
  const [initialForm, setInitialForm] = useState<ProfileFormSnapshot>({});

  // 1. Check Auth User
  useEffect(() => {
    const user = getAuthUser();
    if (user) {
      setCurrentUser(user);
      setIsAuthChecking(false);
    } else {
      fetch('/api/auth')
        .then((r) => r.json())
        .then((d) => {
          if (d.authenticated && d.user) {
            setCurrentUser(d.user);
            saveAuthSession(d.user, true);
          }
        })
        .catch(() => {})
        .finally(() => setIsAuthChecking(false));
    }
  }, []);

  // 2. Load Student Info
  const loadStudentData = async (user: AuthUser) => {
    if (!user) return;
    setLoading(true);
    setSaveError(null);

    // If admin is inspecting another student via query param ?code=...
    const adminCodeParam = searchParams.get('code');
    const targetCode = (isAdminOrOfficer(user) && adminCodeParam)
      ? adminCodeParam
      : (user.studentCode || user.id || '').trim();

    try {
      const res = await fetch(`/api/students?q=${encodeURIComponent(targetCode)}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        const found = data.data.find(
          (s: Student) => String(s.studentCode).trim().toLowerCase() === targetCode.toLowerCase()
        );
        if (found) {
          setStudent(found);
          const p = found.phoneNumber || '';
          const em = found.email || '';
          const addr = found.address || '';
          const sub = found.subdistrict || '';
          const dist = found.district || '';
          const prov = found.province || '';
          const post = found.postalCode || '';
          const rem = found.remarks || '';

          setPhoneNumber(p);
          setEmail(em);
          setAddress(addr);
          setSubdistrict(sub);
          setDistrict(dist);
          setProvince(prov);
          setPostalCode(post);
          setRemarks(rem);

          setInitialForm({
            phoneNumber: p,
            email: em,
            address: addr,
            subdistrict: sub,
            district: dist,
            province: prov,
            postalCode: post,
            remarks: rem,
          });
        } else {
          setSaveError(`ไม่พบข้อมูลนิสิตรหัส "${targetCode}" ในระบบทะเบียน`);
        }
      } else {
        setSaveError('ไม่สามารถดึงข้อมูลทะเบียนนิสิตได้');
      }
    } catch {
      setSaveError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadStudentData(currentUser);
    }
  }, [currentUser, searchParams]);

  const handleReset = () => {
    setPhoneNumber(initialForm.phoneNumber || '');
    setEmail(initialForm.email || '');
    setAddress(initialForm.address || '');
    setSubdistrict(initialForm.subdistrict || '');
    setDistrict(initialForm.district || '');
    setProvince(initialForm.province || '');
    setPostalCode(initialForm.postalCode || '');
    setRemarks(initialForm.remarks || '');
    setSaveSuccess(null);
    setSaveError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!student) return;

    setSaving(true);
    setSaveSuccess(null);
    setSaveError(null);

    try {
      const res = await fetch('/api/students', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentCode: student.studentCode,
          phoneNumber: phoneNumber.trim(),
          email: email.trim(),
          address: address.trim(),
          subdistrict: subdistrict.trim(),
          district: district.trim(),
          province: province.trim(),
          postalCode: postalCode.trim(),
          remarks: remarks.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'ไม่สามารถบันทึกข้อมูลได้');
      }

      setSaveSuccess('✅ บันทึกข้อมูลการติดต่อส่วนตัวเรียบร้อยแล้ว');
      setInitialForm({
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
        address: address.trim(),
        subdistrict: subdistrict.trim(),
        district: district.trim(),
        province: province.trim(),
        postalCode: postalCode.trim(),
        remarks: remarks.trim(),
      });
      // Scroll to top of feedback
      window.scrollTo({ top: 120, behavior: 'smooth' });
    } catch (err: unknown) {
      setSaveError(getErrorMessage(err) || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    } finally {
      setSaving(false);
    }
  };

  if (isAuthChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <RefreshCw className="w-8 h-8 text-orange-600 animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-600">กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...</p>
      </div>
    );
  }

  // Not logged in -> Show login guidance
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-orange-50 via-slate-50 to-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-orange-100 text-center space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center mx-auto shadow-inner">
            <User className="w-8 h-8" />
          </div>
          <div>
            <span className="text-xs font-bold text-orange-600 bg-orange-50 px-3 py-1 rounded-full border border-orange-200">
              ระบบตรวจสอบและอัปเดตประวัตินิสิต
            </span>
            <h1 className="text-xl font-bold text-slate-900 mt-2.5">
              กรุณาเข้าสู่ระบบด้วยรหัสนิสิต
            </h1>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
              คณะพุทธศาสตร์ มหาวิทยาลัยมหาจุฬาลงกรณราชวิทยาลัย
              <br />
              เพื่อความปลอดภัยของข้อมูล กรุณาลงชื่อเข้าใช้ด้วยรหัสนิสิตของท่านก่อนตรวจสอบและอัปเดตข้อมูลติดต่อ
            </p>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 text-left text-xs text-slate-600 space-y-2 border border-slate-100">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <span>💡</span> คำแนะนำการเข้าสู่ระบบ:
            </div>
            <ul className="list-disc pl-4 space-y-1 text-slate-600 text-[11px]">
              <li><strong>ชื่อผู้ใช้งาน:</strong> รหัสนิสิต (เช่น 6701501001)</li>
              <li><strong>รหัสผ่าน:</strong> รหัสผ่านประจำตัว หรือรหัสผ่านเริ่มต้นที่คณะกำหนดให้</li>
              <li>หรือเข้าสู่ระบบด้วยบัญชี Google (@mcu.ac.th)</li>
            </ul>
          </div>

          <Link
            href="/login?redirect=/students/profile"
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-4 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white rounded-2xl text-sm font-bold shadow-lg shadow-orange-600/30 transition transform active:scale-95 cursor-pointer"
          >
            <span>เข้าสู่ระบบด้วยรหัสนิสิต</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const statusBadge = getStatusBadge(student?.studyStatus);
  const fullNameTh = student?.fullName || `${student?.title || ''} ${student?.firstName || ''} ${student?.lastName || ''}`.trim();
  const englishName = student?.englishName || student?.nameEn || '';

  return (
    <div className="min-h-screen bg-slate-50/70 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-6">

        {/* Top Breadcrumb & User Info */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-sm shrink-0">
              🎓
            </div>
            <div>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Student Self-Service Portal
              </div>
              <h1 className="text-base font-bold text-slate-900">
                ข้อมูลประวัตินิสิตของฉัน (My Profile)
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {isAdminOrOfficer(currentUser) && (
              <Link
                href="/admin?tab=STUDENTS"
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <span>กลับหน้า Admin</span>
              </Link>
            )}
            <button
              type="button"
              onClick={async () => {
                clearAuthSession();
                try {
                  await fetch('/api/auth', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'logout' }),
                  });
                } catch {}
                router.push('/login');
              }}
              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </div>

        {/* Feedback Alerts */}
        {saveSuccess && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2.5 shadow-xs animate-in fade-in">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{saveSuccess}</span>
          </div>
        )}
        {saveError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2.5 shadow-xs animate-in fade-in">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white p-12 rounded-3xl border border-slate-200 text-center space-y-3">
            <RefreshCw className="w-8 h-8 text-orange-600 animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-600">กำลังโหลดข้อมูลประวัตินิสิต...</p>
          </div>
        ) : !student ? (
          <div className="bg-white p-8 rounded-3xl border border-slate-200 text-center space-y-3">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <h3 className="text-base font-bold text-slate-900">ไม่พบข้อมูลประวัตินิสิตในระบบ</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              หากท่านเพิ่งขึ้นทะเบียนใหม่ หรือข้อมูลรหัสนิสิตไม่ตรงกับฐานข้อมูล กรุณาติดต่อเจ้าหน้าที่ทะเบียน คณะพุทธศาสตร์
            </p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Identity Card Header */}
            <div className="bg-gradient-to-br from-orange-600 via-orange-500 to-amber-600 text-white rounded-3xl p-6 sm:p-7 shadow-lg shadow-orange-600/20 relative overflow-hidden">
              <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-44 h-44 rounded-full bg-white/10 pointer-events-none" />
              
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="font-mono text-xs font-bold bg-white/20 backdrop-blur-md px-3 py-1 rounded-full border border-white/30 tracking-wider">
                      รหัสนิสิต: {student.studentCode}
                    </span>
                    <span className="text-xs font-bold bg-white/20 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/30">
                      {student.programType === 'ENGLISH' ? '🌐 ภาคภาษาอังกฤษ' : '🇹🇭 ภาคภาษาไทย'}
                    </span>
                    <span className="text-xs font-bold bg-white text-orange-700 px-2.5 py-1 rounded-full shadow-xs">
                      สถานะ: {statusBadge.label}
                    </span>
                  </div>

                  <h2 className="text-2xl font-black tracking-tight text-white drop-shadow-xs">
                    {fullNameTh}
                  </h2>
                  {englishName && (
                    <p className="text-sm font-semibold text-orange-100 mt-0.5">
                      {englishName}
                    </p>
                  )}
                  <p className="text-xs text-orange-100/90 mt-2 flex flex-wrap items-center gap-2">
                    <span>{student.faculty || 'คณะพุทธศาสตร์'}</span>
                    <span>•</span>
                    <span>สาขาวิชา: <strong>{student.major || '-'}</strong></span>
                    <span>•</span>
                    <span>ชั้นปีที่ {student.yearLevel || '-'}</span>
                  </p>
                </div>

                <div className="shrink-0 flex sm:flex-col items-center gap-2 bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/20 text-center">
                  <span className="text-2xl font-bold">GPA</span>
                  <span className="text-lg font-black font-mono text-amber-200">
                    {student.gpa || '-'}
                  </span>
                </div>
              </div>
            </div>

            {/* SECTION 1: LOCKED REGISTRATION DATA */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                  <Lock className="w-4 h-4 text-amber-600" />
                  <span>1. ข้อมูลทางการทะเบียน (ระบบล็อกไว้เฉพาะเจ้าหน้าที่)</span>
                </div>
                <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  🔒 ไม่อนุญาตให้แก้ไขเอง
                </span>
              </div>

              {/* Locked Notice */}
              <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed">
                  <strong>มาตรการป้องกันการสวมรอยและความถูกต้องของข้อมูล:</strong> รหัสนิสิต, คำนำหน้า, ชื่อ-สกุล (ไทย), 
                  <strong> ชื่อ-ฉายาภาษาอังกฤษ</strong>, สาขาวิชา, ชั้นปี, หลักสูตรภาษา และสถานะการศึกษา เป็นข้อมูลสำคัญทางทะเบียนที่ไม่อนุญาตให้นิสิตแก้ไขได้เอง หากต้องการเปลี่ยนแปลง กรุณาติดต่อเจ้าหน้าที่ทะเบียน คณะพุทธศาสตร์
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block mb-0.5">รหัสนิสิต (Student ID)</span>
                  <span className="font-mono font-bold text-slate-800 text-sm">{student.studentCode}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block mb-0.5">ชื่อ - ฉายา - นามสกุล (ไทย)</span>
                  <span className="font-bold text-slate-800">{fullNameTh}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block mb-0.5">ชื่อ - ฉายา ภาษาอังกฤษ (English Name)</span>
                  <span className="font-bold text-slate-800">{englishName || '-'}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block mb-0.5">สาขาวิชา (Major)</span>
                  <span className="font-bold text-slate-800">{student.major || '-'}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block mb-0.5">ชั้นปีการศึกษา</span>
                  <span className="font-bold text-slate-800">ปีที่ {student.yearLevel || '-'}</span>
                </div>
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <span className="text-[10px] font-bold text-slate-400 block mb-0.5">หลักสูตร / ภาษา</span>
                  <span className="font-bold text-slate-800">
                    {student.programType === 'ENGLISH' ? 'หลักสูตรภาคภาษาอังกฤษ (Inter)' : 'หลักสูตรภาคภาษาไทย'}
                  </span>
                </div>
              </div>
            </div>

            {/* SECTION 1.5: MY ACADEMIC ADVISOR */}
            <MyAdvisorCard studentCode={student.studentCode} />

            {/* SECTION 2: EDITABLE CONTACT DATA */}
            <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 text-slate-800 font-bold text-sm">
                  <Phone className="w-4 h-4 text-emerald-600" />
                  <span>2. ข้อมูลการติดต่อส่วนตัว (นิสิตสามารถตรวจสอบและแก้ไขได้)</span>
                </div>
                <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  ✏️ นิสิตแก้ไขได้
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    <span>เบอร์โทรศัพท์มือถือ *</span>
                  </label>
                  <input
                    type="tel"
                    placeholder="เช่น 0812345678"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    ใช้สำหรับติดต่อกรณีเร่งด่วน การเข้าห้องเรียน และแจ้งกิจกรรม
                  </span>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    <span>อีเมลติดต่อ (Email)</span>
                  </label>
                  <input
                    type="email"
                    placeholder="เช่น student@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    อีเมลส่วนตัวสำหรับรับเอกสาร ข่าวสาร และการแจ้งเตือน
                  </span>
                </div>
              </div>

              {/* Address Fields */}
              <div className="space-y-3 pt-2">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>ที่อยู่ปัจจุบัน / วัดที่จำพรรษา / ที่พักอาศัย</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="เช่น วัดมหาธาตุยุวราชรังสฤษฎิ์ คณะ 1 ท่าพระจันทร์"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-100 transition"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      ตำบล / แขวง
                    </label>
                    <input
                      type="text"
                      placeholder="ตำบล/แขวง"
                      value={subdistrict}
                      onChange={(e) => setSubdistrict(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      อำเภอ / เขต
                    </label>
                    <input
                      type="text"
                      placeholder="อำเภอ/เขต"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      จังหวัด
                    </label>
                    <input
                      type="text"
                      placeholder="จังหวัด"
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                      รหัสไปรษณีย์
                    </label>
                    <input
                      type="text"
                      placeholder="รหัสไปรษณีย์"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1.5">
                    หมายเหตุเพิ่มเติม (Remarks)
                  </label>
                  <input
                    type="text"
                    placeholder="เช่น หมายเลขติดต่อผู้ประสานงาน หรือข้อมูลเพิ่มเติม"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={saving}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  รีเซ็ตค่าเดิม
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-600/30 transition transform active:scale-95 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>กำลังบันทึก...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>💾 บันทึกข้อมูลประวัติ (Save Changes)</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Quick Access Menu Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-2">
              <Link
                href="/events"
                className="bg-white p-4 rounded-2xl border border-slate-200/80 hover:border-orange-300 hover:shadow-md transition text-slate-800 flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">🪑</span>
                  <div>
                    <span className="text-xs font-bold block text-slate-800 group-hover:text-orange-600 transition">
                      ผังที่นั่ง & โครงการ
                    </span>
                    <span className="text-[10px] text-slate-400">ตรวจสอบที่นั่งวิปัสสนา</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-orange-600 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                href="/certificates"
                className="bg-white p-4 rounded-2xl border border-slate-200/80 hover:border-orange-300 hover:shadow-md transition text-slate-800 flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">📜</span>
                  <div>
                    <span className="text-xs font-bold block text-slate-800 group-hover:text-orange-600 transition">
                      หนังสือรับรอง
                    </span>
                    <span className="text-[10px] text-slate-400">ขอและตรวจสอบเกียรติบัตร</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-orange-600 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                href="/attendance"
                className="bg-white p-4 rounded-2xl border border-slate-200/80 hover:border-orange-300 hover:shadow-md transition text-slate-800 flex items-center justify-between group cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">🕒</span>
                  <div>
                    <span className="text-xs font-bold block text-slate-800 group-hover:text-orange-600 transition">
                      เวลาเรียน / เช็คชื่อ
                    </span>
                    <span className="text-[10px] text-slate-400">ตรวจสอบเวลาเรียนของตนเอง</span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-orange-600 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function StudentProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <RefreshCw className="w-8 h-8 text-orange-600 animate-spin" />
        </div>
      }
    >
      <StudentProfileContent />
    </Suspense>
  );
}
