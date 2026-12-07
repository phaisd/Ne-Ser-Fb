'use client';

export type ConfirmDialogVariant = 'default' | 'danger' | 'warning';

export interface ConfirmDialogOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmDialogVariant;
}

export interface PendingConfirmRequest extends ConfirmDialogOptions {
  id: string;
  resolve: (confirmed: boolean) => void;
}

type ConfirmListener = (req: PendingConfirmRequest) => void;

const listeners = new Set<ConfirmListener>();

export const confirmBus = {
  subscribe(fn: ConfirmListener) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  hasListeners() {
    return listeners.size > 0;
  },
};

/**
 * Shows the app-wide styled ConfirmDialog and resolves to true (confirmed) or false (cancelled).
 * Falls back to window.confirm if no ConfirmDialogHost is mounted (e.g. standalone unit tests).
 */
export function confirmDialog(input: string | ConfirmDialogOptions): Promise<boolean> {
  const opts: ConfirmDialogOptions =
    typeof input === 'string' ? { message: input } : input;

  if (listeners.size === 0) {
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      return Promise.resolve(window.confirm(opts.message));
    }
    return Promise.resolve(false);
  }

  return new Promise<boolean>((resolve) => {
    const req: PendingConfirmRequest = {
      ...opts,
      id: `confirm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      resolve,
    };
    listeners.forEach((fn) => fn(req));
  });
}
