import { describe, expect, it } from 'vitest';
import { buildAgenda, buildWorkQueue, calendarDaysBetween, countDoneToday, toISODate, workingDaysLeft } from './workQueue';

const now = new Date(2026, 11, 23, 10, 0);
const at = (days, hour = 9) => new Date(2026, 11, 23 + days, hour).toISOString();
const deal = (over) => ({
  id: 'd1', title: 'Deal', stage: 'proposal', value: 100000, probability: 50,
  created_at: at(-1), last_activity: at(-1), ...over,
});
const task = (over) => ({ id: 't1', type: 'task', title: 'โทร', deal_id: 'd1', scheduled_at: at(0, 14), ...over });

describe('buildWorkQueue', () => {
  it('skips deals that need nothing', () => {
    expect(buildWorkQueue({ deals: [deal()], now })).toEqual([]);
  });

  it('explains why a deal is in the queue', () => {
    const reasons = buildWorkQueue({
      now,
      deals: [
        deal({ id: 'a', value: 3, expected_close_date: '2026-12-20' }),
        deal({ id: 'b', value: 2, expected_close_date: '2026-12-23' }),
        deal({ id: 'c', value: 1, last_activity: at(-6) }),
      ],
    }).map((i) => [i.id, i.reason.kind, i.reason.text]);
    expect(reasons).toEqual([
      ['a', 'close_overdue', 'เลยวันปิดมา 3 วัน'],
      ['b', 'close_soon', 'ครบกำหนดปิดวันนี้'],
      ['c', 'quiet', 'ไม่มีความเคลื่อนไหว 6 วัน'],
    ]);
  });

  it('puts appointments first, then orders by expected money', () => {
    const ids = buildWorkQueue({
      now,
      deals: [
        deal({ id: 'small', value: 10, expected_close_date: '2026-12-01' }),
        deal({ id: 'big', value: 9_000_000, expected_close_date: '2026-12-22' }),
        deal({ id: 'appt', value: 1 }),
      ],
      activities: [task({ deal_id: 'appt' })],
    }).map((i) => i.id);
    expect(ids).toEqual(['appt', 'big', 'small']);
  });

  it('drops a deal once a later follow-up is planned and lists each deal once', () => {
    const overdue = deal({ expected_close_date: '2026-12-01' });
    expect(buildWorkQueue({ deals: [overdue], activities: [task({ scheduled_at: at(3) })], now })).toEqual([]);
    const due = buildWorkQueue({ deals: [overdue], activities: [task(), task({ id: 't2' })], now });
    expect(due).toHaveLength(1);
    expect(due[0].tasks).toHaveLength(2);
  });

  it('ignores closed deals and their leftover tasks, keeps tasks without a deal', () => {
    const items = buildWorkQueue({
      now,
      deals: [deal({ stage: 'won', expected_close_date: '2026-12-01' })],
      activities: [task(), task({ id: 'own', deal_id: null })],
    });
    expect(items.map((i) => i.id)).toEqual(['own']);
  });
});

describe('calendar helpers', () => {
  it('counts calendar days, not 24-hour blocks', () => {
    expect(calendarDaysBetween(new Date(2026, 11, 23, 23, 59), new Date(2026, 11, 24, 0, 1))).toBe(1);
    expect(calendarDaysBetween(now, '2026-12-23')).toBe(0);
    expect(calendarDaysBetween(now, null)).toBeNull();
    expect(toISODate(now)).toBe('2026-12-23');
  });

  it('counts remaining working days including today', () => {
    expect(workingDaysLeft(now)).toBe(7); // Wed 23 - Thu 31, minus one weekend
  });

  it('counts only work finished today', () => {
    expect(countDoneToday([{ completed_at: at(0) }, { completed_at: at(-1) }, { completed_at: null }], now)).toBe(1);
  });

  it('puts each appointment on its real date', () => {
    const groups = buildAgenda({
      now,
      deals: [deal({ expected_close_date: '2026-12-25' })],
      activities: [task({ scheduled_at: at(2) }), task({ id: 'far', scheduled_at: at(9) }), task({ id: 'done', completed_at: at(0) })],
    });
    expect(groups).toHaveLength(1);
    expect(toISODate(groups[0].date)).toBe('2026-12-25');
    expect(groups[0].tasks.map((t) => t.task.id)).toEqual(['t1']);
    expect(groups[0].closing).toHaveLength(1);
  });
});
