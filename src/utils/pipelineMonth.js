import { parseYearMonth } from '../lib/utils';

const CLOSED_STAGES = ['won', 'lost'];

/**
 * True when an open deal's expected close month is before the month being
 * viewed, and the viewed month is the real current month. Such deals are
 * carried forward onto the current board instead of disappearing.
 */
export function isCarriedOverDeal(deal, targetMonth, targetYear, now = new Date()) {
  if (!deal || CLOSED_STAGES.includes(deal.stage)) return false;
  const targetIndex = targetYear * 12 + targetMonth;
  const isCurrentMonthView = targetIndex === now.getFullYear() * 12 + now.getMonth();
  if (!isCurrentMonthView) return false;
  const parsed = parseYearMonth(deal.expected_close_date || deal.created_at);
  return !!parsed && parsed.year * 12 + parsed.month < targetIndex;
}
