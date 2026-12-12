import { describe, it, expect } from 'vitest';
import { isCarriedOverDeal } from './pipelineMonth';

const now = new Date('2026-12-12T10:00:00+07:00');

describe('isCarriedOverDeal', () => {
  it('carries an open deal from a past month into the current month', () => {
    expect(isCarriedOverDeal({ stage: 'proposal', expected_close_date: '2026-06-30' }, 11, 2026, now)).toBe(true);
  });

  it('does not carry deals due this month or later', () => {
    expect(isCarriedOverDeal({ stage: 'proposal', expected_close_date: '2026-12-20' }, 11, 2026, now)).toBe(false);
    expect(isCarriedOverDeal({ stage: 'lead', expected_close_date: '2027-01-05' }, 11, 2026, now)).toBe(false);
  });

  it('never carries won or lost deals', () => {
    expect(isCarriedOverDeal({ stage: 'won', expected_close_date: '2026-06-30' }, 11, 2026, now)).toBe(false);
    expect(isCarriedOverDeal({ stage: 'lost', expected_close_date: '2026-06-30' }, 11, 2026, now)).toBe(false);
  });

  it('only carries when viewing the real current month', () => {
    expect(isCarriedOverDeal({ stage: 'proposal', expected_close_date: '2026-06-30' }, 9, 2026, now)).toBe(false);
  });

  it('falls back to created_at when there is no expected close date', () => {
    expect(isCarriedOverDeal({ stage: 'lead', created_at: '2026-05-18T03:00:00Z' }, 11, 2026, now)).toBe(true);
  });

  it('handles the year boundary', () => {
    const jan = new Date('2027-01-03T10:00:00+07:00');
    expect(isCarriedOverDeal({ stage: 'proposal', expected_close_date: '2026-12-28' }, 0, 2027, jan)).toBe(true);
  });
});
