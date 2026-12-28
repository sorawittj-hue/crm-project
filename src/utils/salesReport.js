import { STAGE_IDS } from '../lib/constants';
import { DEFAULT_STAGE_PROBABILITY } from './salesIntelligence';
import { buildCustomerHealth } from './customerIntelligence';

const DAY = 86400000;
const OPEN_STAGES = STAGE_IDS.filter((s) => s !== 'won' && s !== 'lost');

const money = (deal) => Number(deal.value) || 0;
const sum = (deals) => deals.reduce((total, d) => total + money(d), 0);
const isOpen = (deal) => deal.stage !== 'won' && deal.stage !== 'lost';
const toDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};
const closedAt = (deal) => toDate(deal.actual_close_date || deal.updated_at || deal.created_at);
const monthKey = (date) => date.getFullYear() * 12 + date.getMonth();
const within = (date, { from, to }) => Boolean(date) && (!from || date >= from) && (!to || date <= to);
const winRate = (won, lost) => (won + lost > 0 ? Math.round((won / (won + lost)) * 100) : null);

export const weightedValue = (deal) => {
  const chance = deal.probability === null || deal.probability === undefined || deal.probability === ''
    ? DEFAULT_STAGE_PROBABILITY[deal.stage] || 0
    : Number(deal.probability) || 0;
  return money(deal) * (chance / 100);
};

/** Turns a preset into real dates. `from: null` means everything. */
export function resolveRange(preset, now = new Date(), custom = {}) {
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (preset) {
    case '30days': return { from: startOfDay(new Date(now.getTime() - 29 * DAY)), to: now };
    case 'thisMonth': return { from: new Date(y, m, 1), to: now };
    case 'lastMonth': return { from: new Date(y, m - 1, 1), to: new Date(new Date(y, m, 1).getTime() - 1) };
    case '3months': return { from: new Date(y, m - 2, 1), to: now };
    case '6months': return { from: new Date(y, m - 5, 1), to: now };
    case 'thisYear': return { from: new Date(y, 0, 1), to: now };
    case 'custom': return {
      from: custom.from ? new Date(`${custom.from}T00:00:00`) : null,
      to: custom.to ? new Date(`${custom.to}T23:59:59.999`) : null,
    };
    default: return { from: null, to: null };
  }
}

const WHOLE_MONTHS = ['thisMonth', 'lastMonth', '3months', '6months', 'thisYear'];

/**
 * Puts the linked sales file next to the deals. The file only has monthly totals, so `total` is null for a
 * range that cuts through a month. Months the file does not have keep their won deals.
 * `fileMonths` come from sheetCheck.
 */
export function addFileSales({ history, preset, range, fileMonths }) {
  const files = new Map(fileMonths.filter((m) => m.hasFile).map((m) => [m.year * 12 + m.month - 1, m]));
  const months = history.map((m) => {
    const file = files.get(m.key);
    if (!file) return { ...m, sales: m.won, fromDeals: m.won, other: 0 };
    const fromDeals = Math.min(file.dealTotal, Math.max(0, file.file));
    return { ...m, sales: file.file, fromDeals, other: Math.max(0, file.file - fromDeals) };
  });
  const inRange = months.filter((m) => m.date >= range.from && m.date <= range.to);
  const total = WHOLE_MONTHS.includes(preset) && inRange.some((m) => files.has(m.key)) ? inRange.reduce((t, m) => t + m.sales, 0) : null;
  return { history: months, total };
}

function countReasons(deals, pick) {
  const groups = new Map();
  for (const deal of deals) {
    const label = String(pick(deal) || '').trim();
    const key = label.toLowerCase() || 'none';
    const group = groups.get(key) || { reason: label || null, count: 0, value: 0 };
    group.count += 1;
    group.value += money(deal);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || b.value - a.value);
}

const groupValue = (customers, pick) => {
  const groups = {};
  for (const customer of customers) {
    const name = pick(customer);
    groups[name] ??= { name, won: 0, open: 0, customers: 0 };
    groups[name].won += customer.dealStats.wonValue || 0;
    groups[name].open += customer.dealStats.activeValue || 0;
    groups[name].customers += 1;
  }
  return Object.values(groups).sort((a, b) => b.won - a.won || b.open - a.open);
};

/**
 * Everything the report page shows.
 * Closed deals are counted by the day they closed, inside `range`.
 * Open deals are always the ones open today, whatever the range.
 */
export function buildSalesReport({ deals = [], customers = [], team = [], range = { from: null, to: null }, now = new Date() }) {
  const closed = deals.filter((d) => !isOpen(d) && within(closedAt(d), range));
  const won = closed.filter((d) => d.stage === 'won');
  const lost = closed.filter((d) => d.stage === 'lost');
  const open = deals.filter(isOpen);

  // Same length of time, right before this range
  let previousWonValue = null;
  if (range.from) {
    const end = range.to || now;
    const length = end - range.from;
    const before = { from: new Date(range.from.getTime() - length), to: new Date(range.from.getTime() - 1) };
    previousWonValue = sum(deals.filter((d) => d.stage === 'won' && within(closedAt(d), before)));
  }

  const daysToClose = won
    .map((d) => [toDate(d.created_at), closedAt(d)])
    .filter(([a, b]) => a && b && b >= a)
    .map(([a, b]) => (b - a) / DAY)
    .sort((a, b) => a - b);

  const thisMonth = monthKey(now);
  const month = (offset) => {
    const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    return { key: monthKey(date), date, name: date.toLocaleDateString('th-TH', { month: 'short' }), full: date.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' }) };
  };
  const planned = (d) => toDate(d.expected_close_date);
  const inMonth = (date, key) => Boolean(date) && monthKey(date) === key;

  const history = Array.from({ length: 12 }, (_, i) => month(i - 11)).map((m) => ({
    ...m,
    isCurrent: m.key === thisMonth,
    won: sum(deals.filter((d) => d.stage === 'won' && inMonth(closedAt(d), m.key))),
    planned: sum(deals.filter((d) => inMonth(planned(d), m.key))),
    plannedWon: sum(deals.filter((d) => d.stage === 'won' && inMonth(planned(d), m.key))),
  }));

  const outlook = Array.from({ length: 6 }, (_, i) => month(i)).map((m) => {
    const due = open.filter((d) => inMonth(planned(d), m.key));
    return { ...m, count: due.length, open: sum(due), weighted: Math.round(due.reduce((t, d) => t + weightedValue(d), 0)) };
  });
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const overdue = open.filter((d) => planned(d) && planned(d) < today);
  const undated = open.filter((d) => !planned(d));

  // A deal that got further has also passed the earlier steps
  const path = [...OPEN_STAGES, 'won'];
  const funnelDeals = [...open, ...won];
  const reached = path.map((stage, i) => funnelDeals.filter((d) => path.indexOf(d.stage) >= i).length);
  const funnel = path.map((stage, i) => {
    const here = funnelDeals.filter((d) => d.stage === stage);
    const quiet = here
      .map((d) => toDate(d.last_activity || d.updated_at || d.created_at))
      .filter(Boolean)
      .map((d) => Math.max(0, (now - d) / DAY));
    return {
      stage,
      count: here.length,
      value: sum(here),
      reached: reached[i],
      passRate: i === 0 || !reached[i - 1] ? null : Math.round((reached[i] / reached[i - 1]) * 100),
      quietDays: stage === 'won' || !quiet.length ? null : Math.round(quiet.reduce((a, b) => a + b, 0) / quiet.length),
    };
  });

  const members = team
    .map((m) => {
      const mine = (list) => list.filter((d) => d.assigned_to === m.id || (m.user_id && d.assigned_to === m.user_id));
      const memberWon = mine(won);
      const monthWon = sum(mine(deals).filter((d) => d.stage === 'won' && inMonth(closedAt(d), thisMonth)));
      return {
        ...m,
        won: sum(memberWon),
        wonCount: memberWon.length,
        open: sum(mine(open)),
        openCount: mine(open).length,
        winRate: winRate(memberWon.length, mine(lost).length),
        monthWon,
        goalPercent: m.goal > 0 ? Math.round((monthWon / m.goal) * 100) : null,
        deals: mine([...open, ...closed]),
      };
    })
    .sort((a, b) => b.won - a.won || b.open - a.open);

  const accounts = buildCustomerHealth(customers, [...open, ...closed], { now });

  return {
    won,
    lost,
    open,
    wonValue: sum(won),
    previousWonValue,
    openValue: sum(open),
    weightedOpen: Math.round(open.reduce((t, d) => t + weightedValue(d), 0)),
    winRate: winRate(won.length, lost.length),
    averageDeal: won.length ? Math.round(sum(won) / won.length) : null,
    // The middle deal: one very old deal should not move this number
    medianDays: daysToClose.length ? Math.round(daysToClose[Math.floor(daysToClose.length / 2)]) : null,
    history,
    outlook,
    overdue: { count: overdue.length, value: sum(overdue) },
    undated: { count: undated.length, value: sum(undated) },
    funnel,
    wonReasons: countReasons(won, (d) => d.metadata?.win_reason || d.metadata?.close_reason),
    lostReasons: countReasons(lost, (d) => d.lost_reason || d.metadata?.close_reason),
    members,
    byGrade: groupValue(accounts, (c) => c.grade || 'C').sort((a, b) => a.name.localeCompare(b.name)),
    byTier: groupValue(accounts, (c) => c.tier || 'Silver'),
    byIndustry: groupValue(accounts, (c) => c.industry || 'ไม่ระบุ'),
  };
}
