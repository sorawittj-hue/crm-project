import { describe, it, expect } from 'vitest';
import { beforeChange, buildBulkDealChange, isBulkPayloadValid, toLocalMorningISO } from './bulkDealUpdates';

const NOW = '2026-12-12T03:00:00.000Z';

describe('buildBulkDealChange', () => {
  it('closes a deal as lost and keeps its metadata', () => {
    const { updates, activity } = buildBulkDealChange(
      'lost',
      { id: 'd1', metadata: { source: 'pdf' } },
      { lostReason: 'no_response', note: '' },
      NOW,
    );
    expect(activity).toBeNull();
    expect(updates).toMatchObject({
      stage: 'lost',
      probability: 0,
      lost_reason: 'no_response',
      actual_close_date: NOW,
      metadata: { source: 'pdf', close_reason: 'no_response', closed_in_bulk: true },
    });
  });

  it('closes deals as won on their planned day, but never in the future', () => {
    const change = (deal, payload) => buildBulkDealChange('won', deal, payload, NOW).updates;
    const day = (updates) => new Date(updates.actual_close_date).toLocaleDateString('en-CA');
    const late = { id: 'd1', expected_close_date: '2026-08-20', metadata: { source: 'pdf' } };
    expect(change(late, { date: null, waiting: false })).toMatchObject({ stage: 'won', probability: 100, sheet_pending: false, lost_reason: null, metadata: { source: 'pdf' } });
    expect(day(change(late, { date: null }))).toBe('2026-08-20');
    expect(day(change(late, { date: '2026-12-01' }))).toBe('2026-12-01');
    expect(day(change({ id: 'd2', expected_close_date: '2027-02-01' }, { date: null }))).toBe('2026-12-12');
    expect(change(late, { date: null, waiting: true }).sheet_pending).toBe(true);
  });

  it('remembers what a change overwrote', () => {
    const deal = { id: 'd1', stage: 'proposal', probability: 50, value: 10 };
    expect(beforeChange(deal, { stage: 'lost', probability: 0, lost_reason: 'x' })).toEqual({ stage: 'proposal', probability: 50, lost_reason: null });
  });

  it('moves only the close date when rescheduling', () => {
    expect(buildBulkDealChange('reschedule', { id: 'd1' }, { date: '2027-01-15' }, NOW)).toEqual({
      updates: { expected_close_date: '2027-01-15' },
      activity: null,
    });
  });

  it('sets next step and books a dated task', () => {
    const { updates, activity } = buildBulkDealChange('next_step', { id: 'd1' }, { text: ' โทรถามผล ', date: '2026-12-15' }, NOW);
    expect(updates).toEqual({ next_step: 'โทรถามผล', last_activity: NOW });
    expect(activity).toMatchObject({ deal_id: 'd1', type: 'task', title: 'โทรถามผล' });
    expect(new Date(activity.scheduled_at).getHours()).toBe(9);
    expect(new Date(activity.scheduled_at).getDate()).toBe(15);
  });
});

describe('isBulkPayloadValid', () => {
  it('checks the fields each action needs', () => {
    expect(isBulkPayloadValid('lost', {})).toBe(false);
    expect(isBulkPayloadValid('lost', { lostReason: 'ราคา' })).toBe(true);
    expect(isBulkPayloadValid('reschedule', { date: '' })).toBe(false);
    expect(isBulkPayloadValid('next_step', { text: '  ', date: '2026-12-15' })).toBe(false);
    expect(isBulkPayloadValid('next_step', { text: 'โทร', date: '2026-12-15' })).toBe(true);
    expect(toLocalMorningISO('bad')).toBeNull();
  });
});
