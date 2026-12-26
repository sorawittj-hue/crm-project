import { parseYearMonth } from '../lib/utils';

const FORMAT = { short: { month: 'short' }, full: { month: 'long' } };
const name = (month, style) => new Date(2024, month, 1).toLocaleDateString('th-TH', FORMAT[style]);

/**
 * Twelve months of closed revenue for one year.
 * `sheet` holds twelve months from the linked sales file and comes first. Without it the
 * running month comes from won deals, and a past month uses the figure someone typed in
 * when there is one, and won deals otherwise. `target` is for months without one in the file.
 */
export function buildYearSales({ deals = [], records = [], sheet = null, target: usualTarget = 0, year, now = new Date() }) {
  const fromDeals = Array(12).fill(0);
  for (const deal of deals) {
    if (deal.stage !== 'won') continue;
    const closed = parseYearMonth(deal.actual_close_date || deal.updated_at || deal.created_at);
    if (closed?.year === year) fromDeals[closed.month] += Number(deal.value) || 0;
  }

  let cumulative = 0;
  let goal = 0;
  return fromDeals.map((dealTotal, index) => {
    const isCurrent = year === now.getFullYear() && index === now.getMonth();
    const record = isCurrent ? null : records.find((r) => Number(r.month) === index + 1);
    const inSheet = sheet?.[index]?.amount ?? null;
    const amount = inSheet ?? (record ? Number(record.amount) || 0 : dealTotal);
    const target = sheet?.[index]?.target ?? usualTarget;
    cumulative += amount;
    goal += target;
    return {
      month: index + 1,
      short: name(index, 'short'),
      full: name(index, 'full'),
      amount,
      fromDeals: dealTotal,
      source: inSheet !== null ? 'sheet' : record ? 'manual' : dealTotal > 0 ? 'deals' : null,
      cumulative,
      target,
      goal, // Targets added up so far
      lastYear: sheet?.[index]?.lastYear ?? null,
      isCurrent,
    };
  });
}
