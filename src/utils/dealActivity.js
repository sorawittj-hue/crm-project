import { calendarDaysBetween } from './workQueue';

/** Unfinished appointments per deal, soonest first. */
export function pendingByDeal(activities = []) {
  const map = new Map();
  for (const a of activities) {
    if (!a.deal_id || !a.scheduled_at || a.completed_at) continue;
    if (!map.has(a.deal_id)) map.set(a.deal_id, []);
    map.get(a.deal_id).push(a);
  }
  for (const list of map.values()) list.sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at));
  return map;
}

/** What a deal's next appointment says about it: none, overdue, today or planned. */
export function activityStatus(pending = [], now = new Date()) {
  if (!pending.length) return { kind: 'none', text: 'ยังไม่มีนัด' };
  const days = calendarDaysBetween(now, pending[0].scheduled_at);
  if (days < 0) return { kind: 'overdue', text: `เลยนัด ${-days} วัน` };
  if (days === 0) return { kind: 'today', text: 'มีนัดวันนี้' };
  return { kind: 'planned', text: days === 1 ? 'นัดพรุ่งนี้' : `นัดอีก ${days} วัน` };
}
