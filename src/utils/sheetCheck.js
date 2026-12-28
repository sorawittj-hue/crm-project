import { parseYearMonth } from '../lib/utils';

/**
 * Keeps won deals and the linked sales file in step. The file only holds one total per month, so
 * a deal is either in that total already or waiting to be typed into it (`sheet_pending`).
 * `checked` is the part of the file that has been accounted for; anything beyond it is new.
 */

const money = (deal) => Number(deal.value) || 0;
export const sumValue = (deals) => deals.reduce((total, deal) => total + money(deal), 0);
const same = (a, b) => Math.abs(a - b) < 1;
const isOpen = (deal) => deal.stage !== 'won' && deal.stage !== 'lost';
export const monthName = (month, style = 'long') => new Date(2024, month - 1, 1).toLocaleDateString('th-TH', { month: style });

/** Twelve months. `amounts` are the file's totals (null when empty), `checked` the accounted part or null. */
export function sheetCheck({ amounts, checked = null, deals = [], year }) {
  const won = Array.from({ length: 12 }, () => ({ inFile: [], waiting: [] }));
  for (const deal of deals) {
    if (deal.stage !== 'won') continue;
    const closed = parseYearMonth(deal.actual_close_date || deal.updated_at || deal.created_at);
    if (closed?.year === year) won[closed.month][deal.sheet_pending && money(deal) > 0 ? 'waiting' : 'inFile'].push(deal);
  }
  return won.map(({ inFile, waiting }, i) => {
    const file = amounts[i] ?? 0;
    const extra = checked ? file - (Number(checked[i]) || 0) : 0;
    return {
      year,
      month: i + 1,
      file,
      hasFile: amounts[i] !== null && amounts[i] !== undefined,
      dealTotal: sumValue(inFile),
      other: file - sumValue(inFile), // Sold without a deal in the app
      unexplained: same(extra, 0) ? 0 : extra,
      waiting,
      waitingTotal: sumValue(waiting),
    };
  });
}

/** Where a year starts: the file is right as it is, unless a month holds no more than the deals that are waiting. */
export const startingAmounts = (months) => months.map((m) => (m.waiting.length && m.file < m.waitingTotal + 1 ? 0 : m.file));

/** The waiting deals that a rise in the file stands for, or null when that is not certain. */
export function matchWaiting({ unexplained, waiting, waitingTotal }) {
  if (unexplained <= 0 || !waiting.length) return null;
  if (same(unexplained, waitingTotal)) return waiting;
  const one = waiting.find((deal) => same(money(deal), unexplained));
  return one ? [one] : null;
}

const MOST_TRIED = 14; // 2^14 combinations is instant, more is not

/** The smallest group of deals that adds up to `amount`. Only a suggestion: other groups may fit too. */
export function dealsAddingTo(amount, deals) {
  const tried = deals.slice(0, MOST_TRIED);
  let best = null;
  for (let mask = 1; mask < 1 << tried.length; mask += 1) {
    const picked = tried.filter((_, i) => mask & (1 << i));
    if ((!best || picked.length < best.length) && same(sumValue(picked), amount)) best = picked;
  }
  return best || [];
}

/** What to tick at first: waiting deals that add up to the amount, else the only open deal of exactly that value. */
export function likelyDeals(amount, waiting, candidates) {
  const adding = dealsAddingTo(amount, waiting);
  if (adding.length) return adding;
  const exact = candidates.filter((deal) => same(money(deal), amount));
  return exact.length === 1 ? exact : [];
}

/** Deals that may be behind `amount` in a month: waiting ones, then open ones, likeliest first. */
export function dealCandidates({ deals, amount, year, month, waiting = [] }) {
  const rank = (deal) => {
    const value = money(deal);
    if (same(value, amount)) return 0;
    if (value > amount) return 3;
    const planned = parseYearMonth(deal.expected_close_date);
    return planned?.year === year && planned.month === month - 1 ? 1 : 2;
  };
  const open = deals.filter((deal) => isOpen(deal) && money(deal) > 0);
  return [...waiting, ...open.sort((a, b) => rank(a) - rank(b) || money(b) - money(a))];
}
