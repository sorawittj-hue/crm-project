import { describe, it, expect } from 'vitest';
import { buildBulkDealChange, isBulkPayloadValid, toLocalMorningISO } from './bulkDealUpdates';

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
