'use client';

import React from 'react';
import { Landmark, UserCheck } from 'lucide-react';
import type { CertTypeItem } from '../types';

interface CertExtendedProfileSectionProps {
  selectedCert: CertTypeItem | null;
  age: string;
  setAge: (v: string) => void;
  vassa: string;
  setVassa: (v: string) => void;
  gender: string;
  setGender: (v: string) => void;
  nationality: string;
  setNationality: (v: string) => void;
  country: string;
  setCountry: (v: string) => void;
  passportNo: string;
  setPassportNo: (v: string) => void;
  passportExpireDate: string;
  setPassportExpireDate: (v: string) => void;
  visaType: string;
  setVisaType: (v: string) => void;
  visaExpireDate: string;
  setVisaExpireDate: (v: string) => void;
  address: string;
  setAddress: (v: string) => void;
  subdistrict: string;
  setSubdistrict: (v: string) => void;
  district: string;
  setDistrict: (v: string) => void;
  province: string;
  setProvince: (v: string) => void;
  bankTargetTh: string;
  setBankTargetTh: (v: string) => void;
  bankActionTh: string;
  setBankActionTh: (v: string) => void;
}

export const CertExtendedProfileSection: React.FC<CertExtendedProfileSectionProps> = ({
  selectedCert,
  age,
  setAge,
  vassa,
  setVassa,
  gender,
  setGender,
  nationality,
  setNationality,
  country,
  setCountry,
  passportNo,
  setPassportNo,
  passportExpireDate,
  setPassportExpireDate,
  visaType,
  setVisaType,
  visaExpireDate,
  setVisaExpireDate,
  address,
  setAddress,
  subdistrict,
  setSubdistrict,
  district,
  setDistrict,
  province,
  setProvince,
  bankTargetTh,
  setBankTargetTh,
  bankActionTh,
  setBankActionTh,
}) => {
  const isInternational = selectedCert?.targetAudience === 'INTERNATIONAL';

  return (
    <>
      {/* Extended Profile (Age, Nationality, Passport, Visa) */}
      <div className="p-4 bg-slate-50/70 rounded-xl border border-slate-200/80 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-purple-600" />
            ข้อมูลสัญชาติและเอกสารประจำตัว (เชื่อมต่อทะเบียนนิสิต)
          </span>
          <span className="text-[11px] text-slate-400">ระบุในเนื้อความหนังสือรับรอง</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">อายุ (Age)</label>
            <input
              type="text"
              placeholder="เช่น 26 ปี"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              พรรษา (Vassa)(เฉพาะภิกษุไทย)
            </label>
            <input
              type="text"
              placeholder="เช่น 6 พรรษา (ถ้ามี)"
              value={vassa}
              onChange={(e) => setVassa(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              เพศ (Gender)
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-purple-500"
            >
              <option value="ชาย">ชาย (Male)</option>
              <option value="หญิง">หญิง (Female)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              สัญชาติ (Nationality){' '}
              {isInternational && <span className="text-red-500 font-bold">*</span>}
            </label>
            <input
              type="text"
              required={isInternational}
              placeholder="ไทย / Myanmar / Vietnamese ฯลฯ"
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              ประเทศ (Country){' '}
              {isInternational && <span className="text-red-500 font-bold">*</span>}
            </label>
            <input
              type="text"
              required={isInternational}
              placeholder="เช่น Thailand / Myanmar / Vietnam"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-purple-500"
            />
          </div>
        </div>

        {/* Passport & Visa Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2 border-t border-slate-200/60">
          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              เลขที่หนังสือเดินทาง (Passport No.){' '}
              {isInternational && <span className="text-red-500 font-bold">*</span>}
            </label>
            <input
              type="text"
              required={isInternational}
              placeholder="เช่น A11511416 / MF772427"
              value={passportNo}
              onChange={(e) => setPassportNo(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-mono bg-white focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              วันหมดอายุ Passport{' '}
              {isInternational && <span className="text-red-500 font-bold">*</span>}
            </label>
            <input
              type="date"
              required={isInternational}
              value={passportExpireDate}
              onChange={(e) => setPassportExpireDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-purple-500 cursor-pointer"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              ประเภทวีซ่า (Visa Type){' '}
              {isInternational && <span className="text-red-500 font-bold">*</span>}
            </label>
            <input
              type="text"
              required={isInternational}
              placeholder="Non-Immigrant Visa"
              value={visaType}
              onChange={(e) => setVisaType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 block mb-1">
              วันหมดอายุวีซ่า{' '}
              {isInternational && <span className="text-red-500 font-bold">*</span>}
            </label>
            <input
              type="date"
              required={isInternational}
              value={visaExpireDate}
              onChange={(e) => setVisaExpireDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:border-purple-500 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Address Fields */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-3">
          <label className="text-xs font-bold text-slate-700 block mb-1.5">
            ที่อยู่ปัจจุบัน / วัด / หอพัก (Address)
          </label>
          <input
            type="text"
            placeholder="เช่น Mahachulalongkornrajavidyalaya University, วัดทองจันทริการาม ฯลฯ"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">
            ตำบล / แขวง (Subdistrict)
          </label>
          <input
            type="text"
            placeholder="เช่น ลำไทร / Lamsai"
            value={subdistrict}
            onChange={(e) => setSubdistrict(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">
            อำเภอ / เขต (District)
          </label>
          <input
            type="text"
            placeholder="เช่น วังน้อย / Wangnoi"
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1.5">
            จังหวัด (Province)
          </label>
          <input
            type="text"
            placeholder="เช่น พระนครศรีอยุธยา / อยุธยา"
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
          />
        </div>
      </div>

      {/* Bank-Specific Inputs (If selected card has category BANK) */}
      {selectedCert?.category === 'BANK' && (
        <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-3">
          <div className="font-bold text-xs text-amber-900 flex items-center gap-2">
            <Landmark className="w-4 h-4 text-amber-700" />
            ข้อมูลสำหรับหนังสือถึงธนาคาร
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-amber-800 block mb-1">
                ผู้จัดการธนาคาร / สาขาเป้าหมาย
              </label>
              <input
                type="text"
                value={bankTargetTh}
                onChange={(e) => setBankTargetTh(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white text-sm focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-amber-800 block mb-1">
                การดำเนินธุรกรรมที่ขอ
              </label>
              <input
                type="text"
                value={bankActionTh}
                onChange={(e) => setBankActionTh(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white text-sm focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
