// Generates proactive notification payloads from deals + activities.
//
// One open deal produces at most ONE notification. Every signal on the deal
// (inactive, overdue close date, closing soon, follow-up due) is folded into
// that single card, and the strongest signal sets its type and priority.
// The notification_key carries the priority, so a deal that gets worse shows
// up again as unread, while the previous card is cleaned up as resolved
// (see getResolvedNotificationIds / useProactiveEngine).

import { STAGE_LABELS } from '../lib/constants';

const PRIORITY_RANK = { low: 1, medium: 2, high: 3, critical: 4 };

// When two signals share a priority, the one that asks for a concrete action wins.
const TYPE_RANK = {
  follow_up_overdue: 5,
  deal_closing_overdue: 4,
  deal_at_risk: 3,
  deal_closing_soon: 2,
  deal_stale: 1,
};

const TITLE_PREFIX = {
  follow_up_overdue: '📌 ถึงนัดติดตาม',
  deal_closing_overdue: '⏰ เลยกำหนดปิด',
  deal_closing_soon: '🎯 ใกล้วันปิด',
  deal_stale: 'ดีลหยุดนิ่ง',
};

const AT_RISK_PREFIX = {
  critical: '🔴 ดีลวิกฤต',
  high: '🟠 เสี่ยงหลุด',
  medium: '🟡 ต้องติดตาม',
};

const DAY_MS = 86_400_000;

function fmt(value) {
  const n = Number(value || 0);
  if (n >= 1_000_000) return `฿${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `฿${(n / 1_000).toFixed(0)}K`;
  return `฿${n.toLocaleString()}`;
}

function isEnabled(enabledCategories, key) {
  return !enabledCategories || enabledCategories[key] !== false;
}

function pickStrongest(signals) {
  return signals.reduce((best, s) => {
    if (!best) return s;
    const p = PRIORITY_RANK[s.priority] - PRIORITY_RANK[best.priority];
    if (p !== 0) return p > 0 ? s : best;
    return TYPE_RANK[s.type] > TYPE_RANK[best.type] ? s : best;
  }, null);
}

export function getDealSignals(deal, { now, dueTasks = [], hasUpcomingTask = false, enabledCategories, staleDaysThreshold = 3 }) {
  const signals = [];
  const lastMs = new Date(deal.last_activity || deal.created_at).getTime();
  const daysInactive = Math.floor((now - lastMs) / DAY_MS);
  const isHotStage = ['proposal', 'negotiation'].includes(deal.stage);

  // Follow-ups that are due today or overdue
  if (dueTasks.length && isEnabled(enabledCategories, 'follow_up_overdue')) {
    const first = dueTasks[0];
    const overdueDays = Math.floor((now - new Date(first.scheduled_at).getTime()) / DAY_MS);
    const more = dueTasks.length > 1 ? ` (+${dueTasks.length - 1})` : '';
    signals.push({
      type: 'follow_up_overdue',
      priority: overdueDays > 1 ? 'high' : 'medium',
      label: overdueDays > 0
        ? `เลยนัด ${overdueDays} วัน: ${first.title}${more}`
        : `นัดวันนี้: ${first.title}${more}`,
      activityId: first.id,
    });
  }

  // Close date passed or coming up
  if (deal.expected_close_date) {
    const closeMs = new Date(deal.expected_close_date).getTime();
    const daysToClose = Math.ceil((closeMs - now) / DAY_MS);
    if (daysToClose <= 0) {
      if (isEnabled(enabledCategories, 'deal_closing_overdue')) {
        signals.push({
          type: 'deal_closing_overdue',
          priority: 'high',
          label: daysToClose === 0 ? 'ครบกำหนดปิดวันนี้' : `เลยกำหนดปิด ${Math.abs(daysToClose)} วัน`,
        });
      }
    } else if (daysToClose <= 7 && isEnabled(enabledCategories, 'deal_closing_soon')) {
      signals.push({
        type: 'deal_closing_soon',
        priority: daysToClose <= 3 ? 'high' : 'medium',
        label: `ปิดใน ${daysToClose} วัน`,
      });
    }
  }

  // Inactivity. A deal that already has a follow-up booked has a plan, so
  // inactivity alone is not worth a notification.
  if (!hasUpcomingTask) {
    if (isHotStage && isEnabled(enabledCategories, 'deal_at_risk') && daysInactive >= 3) {
      signals.push({
        type: 'deal_at_risk',
        priority: daysInactive >= 7 ? 'critical' : daysInactive >= 5 ? 'high' : 'medium',
        label: `ไม่มีความเคลื่อนไหว ${daysInactive} วัน`,
      });
    }
    if (!isHotStage && isEnabled(enabledCategories, 'deal_stale') && daysInactive >= staleDaysThreshold) {
      signals.push({
        type: 'deal_stale',
        priority: daysInactive >= 10 ? 'high' : daysInactive >= 7 ? 'medium' : 'low',
        label: `ไม่มีความเคลื่อนไหว ${daysInactive} วัน`,
      });
    }
  }

  return signals;
}

export function buildDealNotification(deal, signals, userId) {
  if (!signals.length) return null;
  const top = pickStrongest(signals);
  const name = deal.company || deal.title;
  const prefix = top.type === 'deal_at_risk'
    ? AT_RISK_PREFIX[top.priority] || AT_RISK_PREFIX.medium
    : TITLE_PREFIX[top.type];
  const ordered = [top, ...signals.filter((s) => s !== top)];
  const stageLabel = STAGE_LABELS[deal.stage] || deal.stage;

  return {
    notification_key: `deal_${deal.id}_${top.priority}`,
    user_id: userId,
    type: top.type,
    priority: top.priority,
    title: `${prefix}: ${name}`,
    message: `${ordered.map((s) => s.label).join(' · ')} — ${stageLabel} · ${fmt(deal.value)}`,
    related_deal_id: deal.id,
    related_activity_id: top.activityId || null,
  };
}

export function generateNotifications({
  deals = [],
  activities = [],
  userId,
  monthlyTarget,
  monthlySales = null, // Real sales from the linked file; won deals are counted when there are none
  enabledCategories,
  staleDaysThreshold,
  now = Date.now(),
}) {
  const notifs = [];
  const threshold = staleDaysThreshold ?? 3;
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  // Group pending follow-ups by deal
  const dueByDeal = new Map();
  const upcomingDeals = new Set();
  for (const activity of activities) {
    if (!activity.scheduled_at || activity.completed_at || !activity.deal_id) continue;
    const scheduledMs = new Date(activity.scheduled_at).getTime();
    if (scheduledMs > endOfToday.getTime()) {
      upcomingDeals.add(activity.deal_id);
      continue;
    }
    if (!dueByDeal.has(activity.deal_id)) dueByDeal.set(activity.deal_id, []);
    dueByDeal.get(activity.deal_id).push(activity);
  }
  for (const list of dueByDeal.values()) {
    list.sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  }

  for (const deal of deals) {
    if (['won', 'lost'].includes(deal.stage)) continue;
    const signals = getDealSignals(deal, {
      now,
      dueTasks: dueByDeal.get(deal.id) || [],
      hasUpcomingTask: upcomingDeals.has(deal.id),
      enabledCategories,
      staleDaysThreshold: threshold,
    });
    const notif = buildDealNotification(deal, signals, userId);
    if (notif) notifs.push(notif);
  }

  // Monthly goal at risk
  if (monthlyTarget && monthlyTarget > 0) {
    if (!enabledCategories || enabledCategories.monthly_goal_at_risk) {
      const today = new Date(now);
      const wonThisMonth = monthlySales ?? deals
        .filter(d => {
          if (d.stage !== 'won') return false;
          const cd = new Date(d.actual_close_date || d.created_at);
          return cd.getMonth() === today.getMonth() && cd.getFullYear() === today.getFullYear();
        })
        .reduce((s, d) => s + Number(d.value || 0), 0);

      const progress = wonThisMonth / monthlyTarget;
      const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
      const daysPassed = today.getDate();
      const expectedProgress = daysPassed / daysInMonth;

      if (daysPassed >= 7 && progress < expectedProgress * 0.7) {
        notifs.push({
          notification_key: `monthly_goal_at_risk_${today.getFullYear()}_${today.getMonth()}`,
          user_id: userId,
          type: 'monthly_goal_at_risk',
          priority: progress < 0.3 ? 'critical' : 'high',
          title: 'เป้าเดือนนี้เสี่ยงไม่ถึง',
          message: `ทำได้ ${Math.round(progress * 100)}% จากเป้า ${fmt(monthlyTarget)} — เหลือ ${daysInMonth - daysPassed} วัน`,
          related_deal_id: null,
        });
      }
    }
  }

  return notifs;
}

/**
 * Engine notifications that no longer match any current signal: the deal was
 * closed, snoozed, followed up, or moved to another priority. They are safe to
 * remove because the engine re-creates a card as soon as the signal returns.
 *
 * @param {Array<{id: string, notification_key?: string}>} existing rows owned by the user
 * @param {string[]} activeKeys raw keys from generateNotifications (without owner prefix)
 * @param {string} ownerId the user id used as key prefix
 */
export function getResolvedNotificationIds(existing = [], activeKeys = [], ownerId) {
  if (!ownerId) return [];
  const prefix = `${ownerId}:`;
  const active = new Set(activeKeys.map((key) => `${prefix}${key}`));
  return existing
    .filter((row) => row?.notification_key?.startsWith(prefix) && !active.has(row.notification_key))
    .map((row) => row.id);
}
