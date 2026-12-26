import { describe, it, expect } from 'vitest';
import { generateNotifications, getResolvedNotificationIds } from './notificationEngine';

const NOW = new Date('2026-12-12T10:00:00+07:00').getTime();
const daysAgo = (n) => new Date(NOW - n * 86_400_000).toISOString();
const daysAhead = (n) => new Date(NOW + n * 86_400_000).toISOString();

const baseDeal = (overrides = {}) => ({
  id: 'd1',
  title: 'Firewall',
  company: 'Acme',
  stage: 'proposal',
  value: 250000,
  created_at: daysAgo(40),
  last_activity: daysAgo(40),
  expected_close_date: daysAgo(20),
  ...overrides,
});

describe('generateNotifications', () => {
  it('folds every signal on a deal into one notification', () => {
    const activities = [
      { id: 'a1', deal_id: 'd1', title: 'โทรตาม', scheduled_at: daysAgo(3) },
      { id: 'a2', deal_id: 'd1', title: 'ส่งเอกสาร', scheduled_at: daysAgo(1) },
    ];
    const notifs = generateNotifications({ deals: [baseDeal()], activities, userId: 'u1', now: NOW });
    expect(notifs).toHaveLength(1);
    const [n] = notifs;
    // inactivity 40 days in proposal is critical and beats the high signals
    expect(n.priority).toBe('critical');
    expect(n.type).toBe('deal_at_risk');
    expect(n.notification_key).toBe('deal_d1_critical');
    expect(n.message).toContain('ไม่มีความเคลื่อนไหว 40 วัน');
    expect(n.message).toContain('เลยกำหนดปิด 20 วัน');
    expect(n.message).toContain('เลยนัด 3 วัน: โทรตาม (+1)');
  });

  it('skips inactivity when a follow-up is already booked', () => {
    const activities = [{ id: 'a1', deal_id: 'd1', title: 'นัดเดโม', scheduled_at: daysAhead(2) }];
    const deal = baseDeal({ expected_close_date: daysAhead(30) });
    expect(generateNotifications({ deals: [deal], activities, userId: 'u1', now: NOW })).toHaveLength(0);
  });

  it('prefers the actionable follow-up when priorities tie', () => {
    const deal = baseDeal({ last_activity: daysAgo(1), expected_close_date: daysAgo(2) });
    const activities = [{ id: 'a1', deal_id: 'd1', title: 'โทรตาม', scheduled_at: daysAgo(4) }];
    const [n] = generateNotifications({ deals: [deal], activities, userId: 'u1', now: NOW });
    expect(n.type).toBe('follow_up_overdue');
    expect(n.related_activity_id).toBe('a1');
  });

  it('ignores closed deals and their tasks', () => {
    const deals = [baseDeal({ stage: 'won' }), baseDeal({ id: 'd2', stage: 'lost' })];
    const activities = [{ id: 'a1', deal_id: 'd1', title: 'ออก Invoice', scheduled_at: daysAgo(10) }];
    expect(generateNotifications({ deals, activities, userId: 'u1', now: NOW })).toHaveLength(0);
  });

  it('respects disabled categories', () => {
    const notifs = generateNotifications({
      deals: [baseDeal({ last_activity: daysAgo(0) })],
      userId: 'u1',
      now: NOW,
      enabledCategories: { deal_closing_overdue: false },
    });
    expect(notifs).toHaveLength(0);
  });

  it('judges the monthly goal by real sales when they are known', () => {
    const now = new Date('2026-12-25T10:00:00+07:00').getTime();
    const goal = (monthlySales) => generateNotifications({ deals: [], userId: 'u1', now, monthlyTarget: 100, monthlySales }).map((n) => n.type);
    expect(goal(undefined)).toEqual(['monthly_goal_at_risk']);
    expect(goal(95)).toEqual([]);
  });
});

describe('getResolvedNotificationIds', () => {
  it('returns only this owner\'s engine cards that are no longer active', () => {
    const existing = [
      { id: '1', notification_key: 'u1:deal_d1_critical' },
      { id: '2', notification_key: 'u1:deal_at_risk_medium_d1' },
      { id: '3', notification_key: 'u1:deal_d2_high' },
      { id: '4', notification_key: 'u2:deal_d9_high' },
      { id: '5', notification_key: null },
    ];
    expect(getResolvedNotificationIds(existing, ['deal_d1_critical'], 'u1')).toEqual(['2', '3']);
  });

  it('removes nothing without an owner id', () => {
    expect(getResolvedNotificationIds([{ id: '1', notification_key: 'u1:x' }], [], undefined)).toEqual([]);
  });
});
