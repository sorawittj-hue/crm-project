import { normalizeDealForIntelligence } from './salesIntelligence';

const DAY_MS = 86_400_000;
const CLOSED = new Set(['won', 'lost']);
const CLOSING_SOON_DAYS = 7;
const QUIET_DAYS = { lead: 10, contact: 10, proposal: 5, negotiation: 5 };

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

/** "2026-12-23" is a calendar day, not midnight UTC. */
export function toLocalDay(value) {
  if (!value) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  const d = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return Number.isNaN(d.getTime()) ? null : startOfDay(d);
}

/** Whole calendar days from `from` to `to`; negative when `to` is in the past. */
export function calendarDaysBetween(from, to) {
  const a = toLocalDay(from);
  const b = toLocalDay(to);
  if (!a || !b) return null;
  return Math.round((b - a) / DAY_MS);
}

/** Local calendar day as YYYY-MM-DD, the format date inputs and the DB use. */
export function toISODate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** True for a day in an earlier month than this one. No date counts as today. */
export const isPastMonth = (value, now = new Date()) => Boolean(value) && toISODate(toLocalDay(value)).slice(0, 7) < toISODate(now).slice(0, 7);

/** Open deals past their planned close date, grouped by that month, newest month first. */
export function overdueByMonth(deals, now = new Date()) {
  const groups = new Map();
  for (const deal of deals) {
    const days = calendarDaysBetween(now, deal.expected_close_date);
    if (CLOSED.has(deal.stage) || days === null || days >= 0) continue;
    const planned = toLocalDay(deal.expected_close_date);
    const key = toISODate(planned).slice(0, 7);
    const group = groups.get(key) || { key, year: planned.getFullYear(), month: planned.getMonth() + 1, deals: [] };
    group.deals.push({ ...deal, daysLate: -days });
    groups.set(key, group);
  }
  return [...groups.values()]
    .sort((a, b) => b.key.localeCompare(a.key))
    .map((g) => ({ ...g, deals: g.deals.sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0)) }));
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

const quietReason = (days) => ({
  kind: 'quiet',
  tone: 'warn',
  text: `ไม่มีความเคลื่อนไหว ${days} วัน`,
});

function reasonForDeal(deal, now) {
  const toClose = calendarDaysBetween(now, deal.expected_close_date);
  if (toClose !== null && toClose < 0) {
    return { kind: 'close_overdue', tone: 'bad', text: `เลยวันปิดมา ${-toClose} วัน` };
  }
  if (toClose !== null && toClose <= CLOSING_SOON_DAYS) {
    return {
      kind: 'close_soon',
      tone: 'warn',
      text: toClose === 0 ? 'ครบกำหนดปิดวันนี้' : `ครบกำหนดปิดใน ${toClose} วัน`,
    };
  }
  const quietDays = calendarDaysBetween(
    deal.last_activity || deal.updated_at || deal.created_at || now,
    now,
  );
  if (quietDays !== null && quietDays >= (QUIET_DAYS[deal.stage] ?? 10)) return quietReason(quietDays);
  return null;
}

function reasonForTask(task, now) {
  const days = calendarDaysBetween(now, task.scheduled_at);
  if (days < 0) return { kind: 'task_overdue', tone: 'bad', text: `เลยนัดมา ${-days} วัน` };
  const time = new Date(task.scheduled_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  return { kind: 'task_today', tone: 'brand', text: `นัดวันนี้ ${time} น.` };
}

/**
 * What needs a person today, one entry per deal.
 *
 * A deal leaves the queue once it has a follow-up scheduled for a later day,
 * and comes back when that day arrives. Appointments come first in time order;
 * everything else is ordered by expected money (value x chance of closing).
 */
export function buildWorkQueue({ deals = [], activities = [], now = new Date() }) {
  const dealById = new Map(deals.map((d) => [d.id, d]));
  const openTasks = activities.filter((a) => a.scheduled_at && !a.completed_at);

  const plannedDealIds = new Set();
  const dueByDeal = new Map();
  const looseTasks = [];

  for (const task of openTasks) {
    const days = calendarDaysBetween(now, task.scheduled_at);
    if (days === null) continue;
    const deal = task.deal_id ? dealById.get(task.deal_id) : null;
    // Leftover automatic tasks of finished deals are not today's work
    if (deal && CLOSED.has(deal.stage)) continue;
    if (days > 0) {
      if (deal) plannedDealIds.add(deal.id);
    } else if (deal) {
      const list = dueByDeal.get(deal.id) || [];
      list.push(task);
      dueByDeal.set(deal.id, list);
    } else if (!task.deal_id) {
      looseTasks.push(task);
    }
  }

  const byTime = (a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at);
  const items = [];

  for (const deal of deals) {
    if (CLOSED.has(deal.stage)) continue;
    const { weightedValue } = normalizeDealForIntelligence(deal, now);
    const tasks = (dueByDeal.get(deal.id) || []).sort(byTime);
    if (tasks.length) {
      items.push({ id: deal.id, deal, tasks, weightedValue, reason: reasonForTask(tasks[0], now) });
      continue;
    }
    if (plannedDealIds.has(deal.id)) continue;
    const reason = reasonForDeal(deal, now);
    if (reason) items.push({ id: deal.id, deal, tasks, weightedValue, reason });
  }

  for (const task of looseTasks) {
    items.push({ id: task.id, deal: null, tasks: [task], weightedValue: 0, reason: reasonForTask(task, now) });
  }

  const rank = (item) => (item.reason.kind === 'task_today' ? 0 : item.reason.kind === 'task_overdue' ? 1 : 2);
  return items.sort((a, b) => {
    const byRank = rank(a) - rank(b);
    if (byRank) return byRank;
    if (rank(a) === 0) return byTime(a.tasks[0], b.tasks[0]);
    return b.weightedValue - a.weightedValue;
  });
}

/** Everything marked done today: logged contacts and finished tasks. */
export function countDoneToday(activities = [], now = new Date()) {
  return activities.filter((a) => a.completed_at && calendarDaysBetween(now, a.completed_at) === 0).length;
}

/** Open appointments and expected closes for the next `days` days, grouped by day. */
export function buildAgenda({ deals = [], activities = [], now = new Date(), days = 7 }) {
  const dealById = new Map(deals.map((d) => [d.id, d]));
  const groups = Array.from({ length: days }, (_, i) => ({ date: startOfDay(addDays(now, i)), tasks: [], closing: [] }));

  for (const task of activities) {
    if (!task.scheduled_at || task.completed_at) continue;
    const deal = task.deal_id ? dealById.get(task.deal_id) || null : null;
    if (task.deal_id && (!deal || CLOSED.has(deal.stage))) continue;
    const offset = calendarDaysBetween(now, task.scheduled_at);
    if (offset >= 0 && offset < days) groups[offset].tasks.push({ task, deal });
  }
  for (const deal of deals) {
    if (CLOSED.has(deal.stage)) continue;
    const offset = calendarDaysBetween(now, deal.expected_close_date);
    if (offset !== null && offset >= 0 && offset < days) groups[offset].closing.push(deal);
  }
  for (const g of groups) g.tasks.sort((a, b) => new Date(a.task.scheduled_at) - new Date(b.task.scheduled_at));
  return groups.filter((g) => g.tasks.length || g.closing.length);
}

/** Working days left in the month, today included (Mon-Fri). */
export function workingDaysLeft(now = new Date()) {
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let count = 0;
  for (let day = now.getDate(); day <= last; day += 1) {
    const weekday = new Date(now.getFullYear(), now.getMonth(), day).getDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}
