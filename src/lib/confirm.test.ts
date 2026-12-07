import { describe, expect, it } from 'vitest';
import { confirmBus, confirmDialog } from './confirm';

describe('confirmDialog bus', () => {
  it('delivers confirm request to subscribed listener and resolves true/false', async () => {
    const unsub = confirmBus.subscribe((req) => {
      expect(req.title).toBe('ลบข้อมูล');
      expect(req.variant).toBe('danger');
      req.resolve(true);
    });

    const accepted = await confirmDialog({
      title: 'ลบข้อมูล',
      message: 'ยืนยันการลบรายการนี้?',
      variant: 'danger',
    });
    expect(accepted).toBe(true);
    unsub();

    const unsub2 = confirmBus.subscribe((req) => {
      expect(req.message).toBe('ยกเลิกไหม?');
      req.resolve(false);
    });
    const declined = await confirmDialog('ยกเลิกไหม?');
    expect(declined).toBe(false);
    unsub2();
  });

  it('resolves false safely in non-DOM environments without listeners', async () => {
    expect(confirmBus.hasListeners()).toBe(false);
    const result = await confirmDialog('fallback test');
    expect(result).toBe(false);
  });
});
