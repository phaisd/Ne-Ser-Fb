'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { UserCheck, AlertCircle, AlertTriangle, ArrowRight } from 'lucide-react';

interface AdvisorQuickSummary {
  totalAdvisees: number;
  criticalCount: number;
  warningCount: number;
  openFollowUps: number;
  totalLogsCount: number;
}

export function WorkloadAdvisorShortcutCard() {
  const [summary, setSummary] = useState<AdvisorQuickSummary | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch('/api/advisors/my-advisees')
      .then((r) => r.json())
      .then((d) => {
        if (d.success && d.summary) {
          setSummary(d.summary);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded || !summary) return null;

  return (
    <div className="bg-gradient-to-r from-teal-50 via-white to-emerald-50 border border-teal-200/80 rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
          <UserCheck className="w-5 h-5" />
        </div>
        <div>
          <div className="text-sm font-extrabold text-slate-900">
            งานอาจารย์ที่ปรึกษานิสิต ({summary.totalAdvisees} รูป/คน)
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
            {summary.criticalCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold border border-rose-200">
                <AlertCircle className="w-3 h-3" /> กลุ่มเสี่ยงวิกฤต {summary.criticalCount}
              </span>
            ) : null}
            {summary.warningCount > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold border border-amber-200">
                <AlertTriangle className="w-3 h-3" /> เฝ้าระวัง {summary.warningCount}
              </span>
            ) : null}
            {summary.criticalCount === 0 && summary.warningCount === 0 && (
              <span className="text-slate-500">
                {summary.totalAdvisees > 0
                  ? `บันทึกคำปรึกษาแล้ว ${summary.totalLogsCount} ครั้ง • ติดตามผล ${summary.openFollowUps} เคส`
                  : 'ยังไม่มีกลุ่มนิสิตในความดูแลในภาคการศึกษานี้'}
              </span>
            )}
          </div>
        </div>
      </div>

      <Link
        href="/advisor"
        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-xs transition shrink-0"
      >
        <span>เปิดแดชบอร์ดอาจารย์ที่ปรึกษา</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
