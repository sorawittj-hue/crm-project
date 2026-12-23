import { describe, expect, it } from 'vitest';
import { activityStatus, pendingByDeal } from './dealActivity';

const now = new Date(2026, 11, 23, 10);
const at = (day, extra) => ({ deal_id: 'a', scheduled_at: new Date(2026, 11, day, 9).toISOString(), ...extra });

describe('deal activity status', () => {
  it('groups only unfinished, dated appointments, soonest first', () => {
    const map = pendingByDeal([at(28), at(24), at(20, { completed_at: 'x' }), { deal_id: 'a' }, { scheduled_at: 'x' }]);
    expect(map.size).toBe(1);
    expect(map.get('a').map((a) => new Date(a.scheduled_at).getDate())).toEqual([24, 28]);
  });

  it('is decided by the soonest appointment and by calendar day, not by hour', () => {
    expect(activityStatus(undefined, now).kind).toBe('none');
    expect(activityStatus([at(22), at(30)], now)).toEqual({ kind: 'overdue', text: 'เลยนัด 1 วัน' });
    expect(activityStatus([at(23)], now).kind).toBe('today');
    expect(activityStatus([at(24)], now)).toEqual({ kind: 'planned', text: 'นัดพรุ่งนี้' });
  });
});
