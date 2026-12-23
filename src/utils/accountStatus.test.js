import { describe, expect, it } from 'vitest';
import { accountStatus, extendTrial } from './accountStatus';

const now = new Date('2026-06-10T00:00:00Z');

describe('accountStatus', () => {
  it('puts suspension above everything else', () => {
    expect(accountStatus({ role: 'admin', plan_type: 'suspended' }, now).id).toBe('suspended');
  });
  it('gives three days from sign-up when no end date is stored', () => {
    expect(accountStatus({ role: 'member', created_at: '2026-06-08T00:00:00Z' }, now)).toMatchObject({ id: 'trial', label: 'ทดลองใช้ เหลือ 1 วัน' });
    expect(accountStatus({ role: 'member', created_at: '2026-06-01T00:00:00Z' }, now).id).toBe('expired');
  });
  it('extends an expired trial from today', () => {
    expect(extendTrial({ trial_ends_at: '2026-01-01T00:00:00Z' }, 7, now)).toBe('2026-06-17T00:00:00.000Z');
    expect(extendTrial({ trial_ends_at: '2026-06-12T00:00:00Z' }, 7, now)).toBe('2026-06-19T00:00:00.000Z');
  });
});
