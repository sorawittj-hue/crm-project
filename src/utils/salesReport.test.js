import { describe, expect, it } from 'vitest';
import { addFileSales, buildSalesReport, resolveRange, weightedValue } from './salesReport';

const now = new Date(2026, 5, 15, 12);
const at = (y, m, d) => new Date(y, m - 1, d, 12).toISOString();
const deal = (stage, value, extra = {}) => ({ id: Math.random(), stage, value, created_at: at(2026, 1, 1), ...extra });

describe('resolveRange', () => {
  it('covers whole calendar months', () => {
    expect(resolveRange('3months', now).from).toEqual(new Date(2026, 3, 1));
    expect(resolveRange('lastMonth', now).from).toEqual(new Date(2026, 4, 1));
    expect(resolveRange('lastMonth', now).to < new Date(2026, 5, 1)).toBe(true);
    expect(resolveRange('all', now)).toEqual({ from: null, to: null });
  });
});

describe('weightedValue', () => {
  it('respects a probability of zero and falls back to the stage default when it is missing', () => {
    expect(weightedValue({ stage: 'proposal', value: 100, probability: 0 })).toBe(0);
    expect(weightedValue({ stage: 'negotiation', value: 100, probability: null })).toBeGreaterThan(0);
  });
});

describe('buildSalesReport', () => {
  const deals = [
    deal('won', 100, { actual_close_date: at(2026, 6, 2), expected_close_date: at(2026, 5, 20) }),
    deal('won', 40, { actual_close_date: at(2026, 5, 25) }),
    deal('lost', 60, { actual_close_date: at(2026, 6, 3), lost_reason: 'ราคา' }),
    deal('proposal', 200, { probability: 50, expected_close_date: at(2026, 7, 10) }),
    deal('lead', 30, { probability: 10, expected_close_date: at(2026, 5, 1) }),
    deal('lead', 5),
  ];
  const report = buildSalesReport({ deals, range: resolveRange('thisMonth', now), now });

  it('counts closed deals inside the range and compares with the period before', () => {
    expect(report.wonValue).toBe(100);
    expect(report.winRate).toBe(50);
    expect(report.previousWonValue).toBe(40);
  });

  it('keeps every open deal regardless of the range', () => {
    expect(report.openValue).toBe(235);
    expect(report.overdue).toEqual({ count: 1, value: 30 });
    expect(report.undated.count).toBe(1);
  });

  it('puts open deals in the month they are expected to close', () => {
    expect(report.outlook[1]).toMatchObject({ count: 1, open: 200, weighted: 100 });
  });

  it('compares what was planned for a month with what was won from that plan', () => {
    const may = report.history.at(-2);
    expect(may).toMatchObject({ won: 40, planned: 130, plannedWon: 100 });
  });

  it('counts a later stage as having passed the earlier ones', () => {
    expect(report.funnel.map((f) => f.reached)).toEqual([4, 2, 2, 1, 1]);
  });

  it('returns no rate instead of zero when nothing closed', () => {
    expect(buildSalesReport({ deals: [], now }).winRate).toBeNull();
  });
});

describe('addFileSales', () => {
  const now = new Date(2026, 11, 28);
  const { history } = buildSalesReport({ deals: [{ stage: 'won', value: 40, actual_close_date: '2026-10-05' }], now });
  const fileMonths = [{ year: 2026, month: 11, hasFile: true, file: 100, dealTotal: 30 }, { year: 2026, month: 12, hasFile: true, file: 50, dealTotal: 80 }, { year: 2026, month: 10, hasFile: false, file: 0, dealTotal: 40 }];
  const run = (preset) => addFileSales({ history, preset, range: resolveRange(preset, now), fileMonths });

  it('uses the file where it has a month and won deals elsewhere', () => {
    expect(run('3months').total).toBe(190);
    expect(run('lastMonth').total).toBe(100);
    expect(run('3months').history.slice(-3).map((m) => [m.sales, m.fromDeals, m.other])).toEqual([[40, 40, 0], [100, 30, 70], [50, 50, 0]]);
  });

  it('gives no total for a range that cuts through a month', () => {
    expect(run('30days').total).toBeNull();
    expect(run('all').total).toBeNull();
  });
});
