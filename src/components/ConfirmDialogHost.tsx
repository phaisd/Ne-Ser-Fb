'use client';

import React, { useEffect, useState } from 'react';
import { confirmBus, type PendingConfirmRequest } from '@/lib/confirm';
import { ConfirmDialog } from './ui/ConfirmDialog';

export function ConfirmDialogHost() {
  const [queue, setQueue] = useState<PendingConfirmRequest[]>([]);

  useEffect(() => {
    return confirmBus.subscribe((req) => {
      setQueue((prev) => [...prev, req]);
    });
  }, []);

  const current = queue[0] ?? null;

  const finishCurrent = (confirmed: boolean) => {
    if (!current) return;
    current.resolve(confirmed);
    setQueue((prev) => prev.slice(1));
  };

  if (!current) return null;

  return (
    <ConfirmDialog
      isOpen={true}
      title={current.title}
      message={current.message}
      confirmLabel={current.confirmLabel}
      cancelLabel={current.cancelLabel}
      variant={current.variant}
      onConfirm={() => finishCurrent(true)}
      onCancel={() => finishCurrent(false)}
    />
  );
}
