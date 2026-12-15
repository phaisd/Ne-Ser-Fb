'use client';

import React from 'react';
import { QrCode, Clock, UserCheck } from 'lucide-react';
import {
  type VipassanaLiveScannerModalProps,
  useVipassanaLiveScanner,
  ScannerPolicyDrawer,
  ScannerSidePanel,
  ScannerHeaderControls,
  ScannerCameraView,
  ScannerResultCard,
  ScannerHardwareInput,
} from './vipassana/scanner';

export function VipassanaLiveScannerModal({
  isOpen,
  onClose,
  event,
  registrations,
  initialSpecialSessionId,
  onCheckInRecorded,
}: VipassanaLiveScannerModalProps) {
  const [mobileTab, setMobileTab] = React.useState<'SCAN' | 'SCANS' | 'CHECKLIST'>('SCAN');

  const {
    scannerMode,
    setScannerMode,
    specialSessions,
    selectedSpecialSessionId,
    setSelectedSpecialSessionId,
    activeSpecialSession,
    specialScanAction,
    setSpecialScanAction,
    selectedDayNumber,
    setSelectedDayNumber,
    selectedPeriod,
    setSelectedPeriod,
    statusMode,
    setStatusMode,
    soundEnabled,
    setSoundEnabled,
    evalMode,
    setEvalMode,
    lateGraceMinutes,
    setLateGraceMinutes,
    showConfigDrawer,
    setShowConfigDrawer,
    isToolbarCollapsed,
    setIsToolbarCollapsed,
    showAdvancedControls,
    setShowAdvancedControls,
    isScreenLocked,
    setIsScreenLocked,
    periodPolicies,
    setPeriodPolicies,
    inputCode,
    setInputCode,
    isSubmitting,
    kioskState,
    recentScans,
    setRecentScans,
    lastFeedback,
    setLastFeedback,
    isCameraActive,
    setIsCameraActive,
    cameraFacing,
    setCameraFacing,
    cameraError,
    videoRef,
    inputRef,
    selectedGroup,
    setSelectedGroup,
    rightPanelTab,
    setRightPanelTab,
    checklistSearch,
    setChecklistSearch,
    availableGroups,
    scannerOfficerName,
    setScannerOfficerName,
    offlineQueue,
    syncOfflineQueue,
    isSyncingOffline,
    dayKey,
    groupRegistrations,
    stats,
    handleFormSubmit,
    processScanCode,
    handleOverrideStudentStatus,
    flushRecordedCheckins,
  } = useVipassanaLiveScanner({
    isOpen,
    event,
    registrations,
    initialSpecialSessionId,
    onCheckInRecorded,
    pauseCameraDecode: mobileTab !== 'SCAN',
  });

  const handleCloseScanner = () => {
    setMobileTab('SCAN');
    flushRecordedCheckins();
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border sm:border-slate-200 w-full max-w-5xl h-[100dvh] sm:h-auto sm:max-h-[95vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* HEADER & SETTINGS TOOLBAR */}
        <ScannerHeaderControls
          event={event}
          scannerMode={scannerMode}
          setScannerMode={setScannerMode}
          specialSessions={specialSessions}
          selectedSpecialSessionId={selectedSpecialSessionId}
          setSelectedSpecialSessionId={setSelectedSpecialSessionId}
          activeSpecialSession={activeSpecialSession}
          specialScanAction={specialScanAction}
          setSpecialScanAction={setSpecialScanAction}
          selectedPeriod={selectedPeriod}
          setSelectedPeriod={setSelectedPeriod}
          selectedDayNumber={selectedDayNumber}
          setSelectedDayNumber={setSelectedDayNumber}
          selectedGroup={selectedGroup}
          setSelectedGroup={setSelectedGroup}
          availableGroups={availableGroups}
          registrations={registrations}
          stats={stats}
          offlineQueueCount={offlineQueue.length}
          syncOfflineQueue={syncOfflineQueue}
          isSyncingOffline={isSyncingOffline}
          isScreenLocked={isScreenLocked}
          setIsScreenLocked={setIsScreenLocked}
          soundEnabled={soundEnabled}
          setSoundEnabled={setSoundEnabled}
          onClose={handleCloseScanner}
          isToolbarCollapsed={isToolbarCollapsed}
          setIsToolbarCollapsed={setIsToolbarCollapsed}
          showAdvancedControls={showAdvancedControls}
          setShowAdvancedControls={setShowAdvancedControls}
          scannerOfficerName={scannerOfficerName}
          setScannerOfficerName={setScannerOfficerName}
          evalMode={evalMode}
          setEvalMode={setEvalMode}
          manualStatus={statusMode}
          setManualStatus={setStatusMode}
          showConfigDrawer={showConfigDrawer}
          setShowConfigDrawer={setShowConfigDrawer}
          lateThresholdMinutes={lateGraceMinutes}
          setLateThresholdMinutes={setLateGraceMinutes}
        />

        {/* Policy Time Editor Drawer */}
        <ScannerPolicyDrawer
          isOpen={showConfigDrawer}
          onClose={() => setShowConfigDrawer(false)}
          selectedPeriod={selectedPeriod}
          periodPolicies={periodPolicies}
          setPeriodPolicies={setPeriodPolicies}
        />

        {/* BODY AREA */}
        <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-5">
          {/* LEFT COLUMN: CAMERA FEED, LIVE RESULT & FAST INPUT (7 COLS) */}
          <div
            className={`${
              mobileTab === 'SCAN' ? 'block' : 'hidden'
            } lg:block lg:col-span-7 space-y-2.5 sm:space-y-3`}
          >
            {/* Camera Viewport & HUD */}
            <ScannerCameraView
              isCameraActive={isCameraActive}
              setIsCameraActive={setIsCameraActive}
              cameraFacing={cameraFacing}
              setCameraFacing={setCameraFacing}
              videoRef={videoRef}
              kioskState={kioskState}
              lastFeedback={lastFeedback}
              setLastFeedback={setLastFeedback}
              cameraError={cameraError}
            />

            {/* Kiosk Readiness & Live Result Feedback Card (Directly below camera so scan result is visible immediately) */}
            <ScannerResultCard
              kioskState={kioskState}
              lastFeedback={lastFeedback}
              isCameraActive={isCameraActive}
            />

            {/* Hardware Barcode & Fast Manual Input Box */}
            <ScannerHardwareInput
              inputCode={inputCode}
              setInputCode={setInputCode}
              isSubmitting={isSubmitting}
              inputRef={inputRef}
              onSubmit={handleFormSubmit}
            />
          </div>

          {/* RIGHT COLUMN: RECENT SCANS LOG & GROUP CHECKLIST (5 COLS) */}
          <ScannerSidePanel
            mobileVisible={mobileTab !== 'SCAN'}
            rightPanelTab={rightPanelTab}
            setRightPanelTab={setRightPanelTab}
            recentScans={recentScans}
            onClearRecentScans={() => setRecentScans([])}
            groupRegistrations={groupRegistrations}
            dayKey={dayKey}
            selectedPeriod={selectedPeriod}
            checklistSearch={checklistSearch}
            setChecklistSearch={setChecklistSearch}
            onOverrideStudentStatus={handleOverrideStudentStatus}
            onProcessScanCode={(code) => void processScanCode(code, true)}
            isSubmitting={isSubmitting}
          />
        </div>

        {/* MOBILE BOTTOM NAVIGATION BAR: 1-tap switching between Scan, History & Group Checklist */}
        <div className="lg:hidden shrink-0 border-t border-slate-200 bg-white px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid grid-cols-3 gap-1.5 shadow-[0_-4px_12px_rgba(15,23,42,0.06)]">
          <button
            type="button"
            onClick={() => setMobileTab('SCAN')}
            className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold leading-tight transition cursor-pointer ${
              mobileTab === 'SCAN'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span>สแกน QR</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileTab('SCANS');
              setRightPanelTab('SCANS');
            }}
            className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold leading-tight transition cursor-pointer ${
              mobileTab === 'SCANS'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4 shrink-0" />
              {recentScans.length > 0 && (
                <span
                  className={`px-1.5 rounded-full text-[10px] font-mono font-black ${
                    mobileTab === 'SCANS'
                      ? 'bg-white/25 text-white'
                      : 'bg-purple-100 text-purple-900'
                  }`}
                >
                  {recentScans.length}
                </span>
              )}
            </div>
            <span>ประวัติสแกน</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileTab('CHECKLIST');
              setRightPanelTab('CHECKLIST');
            }}
            className={`py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold leading-tight transition cursor-pointer ${
              mobileTab === 'CHECKLIST'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <div className="flex items-center gap-1">
              <UserCheck className="w-4 h-4 shrink-0" />
              <span
                className={`px-1.5 rounded-full text-[10px] font-mono font-black ${
                  mobileTab === 'CHECKLIST'
                    ? 'bg-white/25 text-white'
                    : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                {stats.checkedCount}/{stats.total}
              </span>
            </div>
            <span>รายชื่อกลุ่ม</span>
          </button>
        </div>
      </div>
    </div>
  );
}
export default VipassanaLiveScannerModal;
