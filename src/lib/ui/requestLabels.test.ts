import { describe, expect, it } from 'vitest';
import { TONES } from './colors';
import { LEAVE_REASONS, LEAVE_REASON_LABEL, REQUEST_STATUS_LABEL, REQUEST_STATUS_TONE } from './requestLabels';

describe('ui/requestLabels', () => {
  it('todo motivo e status tem rótulo e tom existente', () => {
    for (const r of LEAVE_REASONS) expect(LEAVE_REASON_LABEL[r]).toBeTruthy();
    for (const [k, tone] of Object.entries(REQUEST_STATUS_TONE)) {
      expect(TONES[tone]).toBeDefined();
      expect(REQUEST_STATUS_LABEL[k as keyof typeof REQUEST_STATUS_LABEL]).toBeTruthy();
    }
  });
  it('tom da folga existe e o rótulo do status é "Folga"', async () => {
    const { STATUS_LABEL, STATUS_TONE } = await import('./colors');
    expect(STATUS_LABEL.day_off).toBe('Folga');
    expect(STATUS_TONE.day_off).toBe('off');
  });
});
