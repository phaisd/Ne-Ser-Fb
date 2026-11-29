'use client';

import React, { useState, useEffect } from 'react';
import { Smartphone, Share, PlusSquare, X, CheckCircle2, Sparkles, ArrowDown, HelpCircle } from 'lucide-react';

export const MobileAddToHomeScreenPrompt: React.FC = () => {
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showIosGuideModal, setShowIosGuideModal] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if already running as standalone PWA
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as any).standalone);

    setIsStandalone(standalone);
    if (standalone) return; // already installed, don't show prompt

    // Check device platform
    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    const androidDevice = /android/.test(ua);

    setIsIos(iosDevice);
    setIsAndroid(androidDevice);

    // Check dismiss storage
    const dismissed = localStorage.getItem('mcu_hide_pwa_banner');
    if (!dismissed) {
      // Show on mobile only
      if (iosDevice || androidDevice || window.innerWidth <= 768) {
        setShowBanner(true);
      }
    }

    // Capture Android beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (!dismissed) {
        setShowBanner(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleDismiss = () => {
    setShowBanner(false);
    try {
      localStorage.setItem('mcu_hide_pwa_banner', 'true');
    } catch {}
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      // Native Android install prompt
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowBanner(false);
      }
      setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosGuideModal(true);
    } else {
      setShowIosGuideModal(true);
    }
  };

  if (isStandalone) return null;

  return (
    <>
      {/* Mobile Top Install Banner */}
      {showBanner && (
        <div className="bg-gradient-to-r from-teal-900 via-slate-900 to-indigo-950 text-white p-3 sm:p-3.5 rounded-2xl border border-teal-500/30 shadow-md flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 print:hidden mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center border border-teal-400/30 shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                <span>บันทึกแอปลงหน้าจอมือถือ (Add to Home Screen)</span>
                <span className="hidden xs:inline px-1.5 py-0.2 rounded text-[9px] font-black bg-teal-400 text-slate-950">
                  แนะนำ
                </span>
              </p>
              <p className="text-[11px] text-teal-200/80 truncate">
                เปิดเช็คชื่อสะดวกทันใจ แตะครั้งเดียวเสมือนแอป ไม่ต้องพิมพ์หาลิงก์
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-3 py-1.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-black text-xs transition cursor-pointer shadow-sm flex items-center gap-1"
            >
              <PlusSquare className="w-3.5 h-3.5" />
              <span>{deferredPrompt ? 'ติดตั้งแอป' : 'ดูวิธีทำ'}</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="p-1 rounded-lg text-slate-400 hover:text-white transition cursor-pointer"
              title="ซ่อนคำแนะนำนี้"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step-by-Step Modal for iOS / Safari / Generic Mobile Guide */}
      {showIosGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200 print:hidden">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 my-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center">
                  <Smartphone className="w-5 h-5 text-teal-700" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    วิธีเพิ่มแอปลงหน้าจอมือถือ
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {isIos ? 'สำหรับ iPhone / iPad (Safari)' : 'สำหรับสมาร์ตโฟน'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuideModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step-by-Step Instructions */}
            <div className="space-y-3 text-xs text-slate-700">
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                  1
                </span>
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                    <span>แตะปุ่ม</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-300 text-slate-900 font-bold text-[11px] shadow-2xs">
                      <Share className="w-3 h-3 text-blue-600" /> แชร์ (Share)
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 leading-tight">
                    {isIos
                      ? 'ไอคอนรูปสี่เหลี่ยมลูกศรชี้ขึ้น ที่แถบเมนูด้านล่างของเบราว์เซอร์ Safari'
                      : 'ปุ่มจุดสามจุดหรือปุ่มแชร์ที่แถบเบราว์เซอร์'}
                  </p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                  2
                </span>
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                    <span>เลื่อนลงแล้วเลือก</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-300 text-slate-900 font-bold text-[11px] shadow-2xs">
                      <PlusSquare className="w-3 h-3 text-teal-600" /> เพิ่มไปยังหน้าจอโฮม
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 leading-tight">
                    (หรือ &quot;Add to Home Screen&quot;)
                  </p>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-start gap-3">
                <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">
                  3
                </span>
                <div className="space-y-0.5">
                  <p className="font-bold text-slate-900">
                    แตะ &quot;เพิ่ม&quot; (Add) ที่มุมบนขวา
                  </p>
                  <p className="text-[11px] text-slate-500 leading-tight">
                    ระบบจะสร้างไอคอน <strong>&quot;MCU เช็คชื่อ&quot;</strong> บนหน้าจอมือถือทันที
                  </p>
                </div>
              </div>
            </div>

            {/* Success Note */}
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-[11px]">
                ครั้งต่อไป อาจารย์สามารถแตะไอคอนที่หน้าจอมือถือเพื่อเข้าเช็คชื่อได้ทันทีโดยไม่ต้องเข้า Safari ซ้ำ
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowIosGuideModal(false);
                handleDismiss();
              }}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition cursor-pointer"
            >
              รับทราบ / เข้าใจแล้ว
            </button>
          </div>
        </div>
      )}
    </>
  );
};
