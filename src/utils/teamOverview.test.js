import { describe, expect, it } from 'vitest';
import { summarizeMember, summarizeTeam } from './teamOverview';

const now = new Date('2026-12-26T09:00:00+07:00');
const row = {
  id: 'a', full_name: 'เอ', email: 'a@x.co', personal_target: '1000000', won_value: '400000', won_count: 2, won_total: 3, lost_total: 1,
  open_count: 5, open_value: '900000', overdue_count: 2, quiet_count: 0, late_tasks: 1, last_seen_at: '2026-12-26T01:00:00Z',
};

describe('team overview', () => {
  it('turns database text into numbers and rates', () => {
    expect(summarizeMember(row, now)).toMatchObject({ percent: 40, winRate: 75, openValue: 900000, seenDays: 0 });
  });

  it('lists only what needs attention', () => {
    expect(summarizeMember(row, now).flags.map((f) => f.text)).toEqual(['เลยวันปิด 2 ดีล', 'งานเลยกำหนด 1']);
    expect(summarizeMember({ id: 'b', email: 'b@x.co' }, now).flags.map((f) => f.text)).toEqual(['ยังไม่เคยเข้าใช้']);
  });

  it('compares the target only with people who have one', () => {
    const members = [summarizeMember(row, now), summarizeMember({ id: 'b', won_value: 9000000 }, now)];
    expect(summarizeTeam(members)).toMatchObject({ won: 9400000, target: 1000000, percent: 40, withoutTarget: 1 });
    expect(summarizeTeam([]).percent).toBeNull();
  });
});
