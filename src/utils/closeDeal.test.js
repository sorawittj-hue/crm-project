import { describe, expect, it } from 'vitest';
import { buildCloseUpdates } from './closeDeal';

describe('buildCloseUpdates', () => {
  it('saves the real amount of a won deal and whether the sales file still needs it', () => {
    const updates = buildCloseUpdates({ metadata: { source: 'pdf' } }, 'won', { reason: 'ราคา', closeDate: '2026-12-03', value: 900, waiting: true });
    expect(updates).toMatchObject({ stage: 'won', value: 900, sheet_pending: true, won_reason: 'ราคา', lost_reason: null, metadata: { source: 'pdf', win_reason: 'ราคา' } });
    expect(new Date(updates.actual_close_date).toLocaleDateString('en-CA')).toBe('2026-12-03');
  });

  it('leaves the amount of a lost deal alone', () => {
    const updates = buildCloseUpdates({}, 'lost', { reason: 'แพง', lostReason: 'ราคา', value: 900, waiting: true });
    expect(updates).toMatchObject({ stage: 'lost', sheet_pending: false, lost_reason: 'ราคา', won_reason: null });
    expect(updates).not.toHaveProperty('value');
  });
});
