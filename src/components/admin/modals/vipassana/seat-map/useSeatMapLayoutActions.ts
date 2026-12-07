'use client';

import type React from 'react';
import type { EventRegistration, EventSeatingConfig, SeatZone } from '@/types/event';
import type { ParticipantStatusCategory } from '@/services/events/seatingUtils';
import { getErrorMessage } from '@/lib/utils/error';
import { formatSeatCode, getSeatsInRectangle } from './seatGridUtils';

interface UseSeatMapLayoutActionsParams {
  config: EventSeatingConfig;
  setConfig: React.Dispatch<React.SetStateAction<EventSeatingConfig>>;
  handleSaveConfig: (newConfig: EventSeatingConfig) => Promise<void>;
  seatOccupantMap: Map<string, EventRegistration>;
  isBatchMode: boolean;
  setIsBatchMode: React.Dispatch<React.SetStateAction<boolean>>;
  lastClickedSeat: string | null;
  setLastClickedSeat: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedSeat: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedSeats: React.Dispatch<React.SetStateAction<Set<string>>>;
  setAssignTargetStudentCode: React.Dispatch<React.SetStateAction<string>>;
  setIsSaving: React.Dispatch<React.SetStateAction<boolean>>;
  setMessage: React.Dispatch<
    React.SetStateAction<{ text: string; type: 'success' | 'error' } | null>
  >;
  onRefresh: () => void;
}

export function useSeatMapLayoutActions({
  config,
  setConfig,
  handleSaveConfig,
  seatOccupantMap,
  isBatchMode,
  setIsBatchMode,
  lastClickedSeat,
  setLastClickedSeat,
  setSelectedSeat,
  setSelectedSeats,
  setAssignTargetStudentCode,
  setIsSaving,
  setMessage,
  onRefresh,
}: UseSeatMapLayoutActionsParams) {
  const handleToggleDisableSeat = async (seatCode: string) => {
    const disabled = new Set(config.disabledSeats || []);
    if (disabled.has(seatCode)) {
      disabled.delete(seatCode);
    } else {
      disabled.add(seatCode);
    }
    await handleSaveConfig({ ...config, disabledSeats: Array.from(disabled) });
  };

  const handleDesignateSeatStatus = async (
    seatCode: string,
    status: ParticipantStatusCategory | null
  ) => {
    const designations = { ...(config.seatDesignations || {}) };
    const upperCode = seatCode.trim().toUpperCase();
    if (!status) delete designations[upperCode];
    else designations[upperCode] = status;
    await handleSaveConfig({ ...config, seatDesignations: designations });
  };

  const handleDesignateRowStatus = async (
    zone: SeatZone,
    _rowChar: string,
    rIdx: number,
    status: ParticipantStatusCategory | null
  ) => {
    const designations = { ...(config.seatDesignations || {}) };
    for (let c = 0; c < zone.cols; c++) {
      const upperCode = formatSeatCode(zone, rIdx, c).toUpperCase();
      if (!status) delete designations[upperCode];
      else designations[upperCode] = status;
    }
    await handleSaveConfig({ ...config, seatDesignations: designations });
  };

  const handleDesignateColStatus = async (
    zone: SeatZone,
    cIdx: number,
    status: ParticipantStatusCategory | null
  ) => {
    const designations = { ...(config.seatDesignations || {}) };
    for (let r = 0; r < zone.rows; r++) {
      const upperCode = formatSeatCode(zone, r, cIdx - 1).toUpperCase();
      if (!status) delete designations[upperCode];
      else designations[upperCode] = status;
    }
    await handleSaveConfig({ ...config, seatDesignations: designations });
  };

  const handleToggleColAisle = async (zone: SeatZone, cIdx: number) => {
    const disabled = new Set(config.disabledSeats || []);
    let allDisabled = true;
    for (let r = 0; r < zone.rows; r++) {
      const seatCode = formatSeatCode(zone, r, cIdx - 1).toUpperCase();
      if (!disabled.has(seatCode)) {
        allDisabled = false;
        break;
      }
    }
    for (let r = 0; r < zone.rows; r++) {
      const seatCode = formatSeatCode(zone, r, cIdx - 1).toUpperCase();
      if (allDisabled) disabled.delete(seatCode);
      else disabled.add(seatCode);
    }
    await handleSaveConfig({ ...config, disabledSeats: Array.from(disabled) });
  };

  const handleSeatClick = (seatCode: string, e: React.MouseEvent, zone: SeatZone) => {
    const upperCode = seatCode.toUpperCase();

    if (e.shiftKey && lastClickedSeat) {
      const box = getSeatsInRectangle(lastClickedSeat, upperCode, zone);
      setSelectedSeats((prev) => {
        const next = new Set(prev);
        box.forEach((s) => next.add(s));
        return next;
      });
      setLastClickedSeat(upperCode);
      setIsBatchMode(true);
      return;
    }

    if (isBatchMode) {
      setSelectedSeats((prev) => {
        const next = new Set(prev);
        if (next.has(upperCode)) next.delete(upperCode);
        else next.add(upperCode);
        return next;
      });
      setLastClickedSeat(upperCode);
      return;
    }

    setSelectedSeat(upperCode);
    setLastClickedSeat(upperCode);
  };

  const handleBatchDisableSeats = async (seatsToDisable: string[]) => {
    if (seatsToDisable.length === 0) return;
    setIsSaving(true);
    try {
      const disabled = new Set((config.disabledSeats || []).map((s) => s.trim().toUpperCase()));
      const upperSeats = seatsToDisable.map((s) => s.trim().toUpperCase());
      upperSeats.forEach((s) => disabled.add(s));

      const occupantsToClear: string[] = [];
      upperSeats.forEach((s) => {
        const occ = seatOccupantMap.get(s);
        if (occ && occ.id) occupantsToClear.push(occ.id);
      });

      for (const regId of occupantsToClear) {
        await fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_participant_seat',
            registrationId: regId,
            seatNumber: null,
          }),
        }).catch(() => {});
      }

      await handleSaveConfig({
        ...config,
        disabledSeats: Array.from(disabled),
        updatedAt: new Date().toISOString(),
      });
      setSelectedSeats(new Set());
      setIsBatchMode(false);
      setMessage({
        text: `กำหนดที่นั่ง ${upperSeats.length} ที่ เป็นทางเดิน/เสา เรียบร้อยแล้ว`,
        type: 'success',
      });
      onRefresh();
    } catch (err: unknown) {
      setMessage({
        text: getErrorMessage(err) || 'เกิดข้อผิดพลาดในการแปลงเป็นทางเดิน/เสา',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleBatchEnableSeats = async (seatsToEnable: string[]) => {
    if (seatsToEnable.length === 0) return;
    setIsSaving(true);
    try {
      const disabled = new Set((config.disabledSeats || []).map((s) => s.trim().toUpperCase()));
      const upperSeats = seatsToEnable.map((s) => s.trim().toUpperCase());
      upperSeats.forEach((s) => disabled.delete(s));

      await handleSaveConfig({
        ...config,
        disabledSeats: Array.from(disabled),
        updatedAt: new Date().toISOString(),
      });
      setSelectedSeats(new Set());
      setIsBatchMode(false);
      setMessage({
        text: `คืนค่าที่นั่ง ${upperSeats.length} ที่ ให้กลับมาใช้งานได้ตามปกติเรียบร้อยแล้ว`,
        type: 'success',
      });
      onRefresh();
    } catch (err: unknown) {
      setMessage({
        text: getErrorMessage(err) || 'เกิดข้อผิดพลาดในการคืนค่าที่นั่ง',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleBatchDesignateStatus = async (
    seatsToDesignate: string[],
    status: ParticipantStatusCategory | null
  ) => {
    if (seatsToDesignate.length === 0) return;
    setIsSaving(true);
    try {
      const designations = { ...(config.seatDesignations || {}) };
      seatsToDesignate.forEach((s) => {
        const upper = s.trim().toUpperCase();
        if (!status) delete designations[upper];
        else designations[upper] = status;
      });

      await handleSaveConfig({
        ...config,
        seatDesignations: designations,
        updatedAt: new Date().toISOString(),
      });
      setSelectedSeats(new Set());
      setIsBatchMode(false);
      setMessage({
        text: `กำหนดสัญลักษณ์กลุ่ม ${seatsToDesignate.length} ที่นั่ง เรียบร้อยแล้ว`,
        type: 'success',
      });
      onRefresh();
    } catch (err: unknown) {
      setMessage({
        text: getErrorMessage(err) || 'เกิดข้อผิดพลาดในการกำหนดกลุ่มที่นั่ง',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAssignSeatManually = async (seatCode: string, registrationId: string | null) => {
    setIsSaving(true);
    try {
      if (!registrationId) {
        const currentOcc = seatOccupantMap.get(seatCode.toUpperCase());
        if (currentOcc) {
          await fetch('/api/events', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'update_participant_seat',
              registrationId: currentOcc.id,
              seatNumber: null,
            }),
          });
        }
      } else {
        await fetch('/api/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_participant_seat',
            registrationId,
            seatNumber: seatCode,
          }),
        });
      }
      setSelectedSeat(null);
      setAssignTargetStudentCode('');
      onRefresh();
    } catch (err: unknown) {
      alert('เกิดข้อผิดพลาด: ' + getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddZone = () => {
    const nextChar = String.fromCharCode(65 + config.zones.length);
    const colors = ['amber', 'blue', 'emerald', 'purple', 'rose', 'teal', 'indigo'];
    const nextColor = colors[config.zones.length % colors.length];

    const newZone: SeatZone = {
      id: `zone-${nextChar.toLowerCase()}`,
      name: `โซน ${nextChar}`,
      color: nextColor,
      rows: 10,
      cols: 15,
      prefix: nextChar,
      description: `แถวผังที่นั่งโซน ${nextChar}`,
    };

    handleSaveConfig({ ...config, zones: [...config.zones, newZone] });
  };

  const handleRemoveZone = (zoneId: string) => {
    if (config.zones.length <= 1) {
      alert('โครงการต้องมีผังที่นั่งอย่างน้อย 1 โซน');
      return;
    }
    if (!confirm('ยืนยันลบโซนนี้? ที่นั่งในโซนนี้จะถูกยกเลิก')) return;
    handleSaveConfig({ ...config, zones: config.zones.filter((z) => z.id !== zoneId) });
  };

  const handleUpdateZone = (zoneId: string, updates: Partial<SeatZone>) => {
    setConfig({
      ...config,
      zones: config.zones.map((z) => (z.id === zoneId ? { ...z, ...updates } : z)),
    });
  };

  return {
    handleToggleDisableSeat,
    handleDesignateSeatStatus,
    handleDesignateRowStatus,
    handleDesignateColStatus,
    handleToggleColAisle,
    handleSeatClick,
    handleBatchDisableSeats,
    handleBatchEnableSeats,
    handleBatchDesignateStatus,
    handleAssignSeatManually,
    handleAddZone,
    handleRemoveZone,
    handleUpdateZone,
  };
}
