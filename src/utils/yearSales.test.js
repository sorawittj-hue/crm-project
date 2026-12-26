import { describe, expect, it } from 'vitest';
import { buildYearSales } from './yearSales';

const now = new Date(2026, 2, 15);
const won = (value, date) => ({ stage: 'won', value, actual_close_date: date });

describe('buildYearSales', () => {
  it('uses won deals when nobody typed a figure in', () => {
    const months = buildYearSales({ year: 2026, now, deals: [won(100, '2026-01-10'), won(50, '2026-01-31'), won(9, '2025-01-10')] });
    expect(months[0]).toMatchObject({ amount: 150, source: 'deals' });
    expect(months[1]).toMatchObject({ amount: 0, source: null });
  });

  it('prefers a typed figure for a past month, including zero, and keeps the deal total for comparison', () => {
    const months = buildYearSales({ year: 2026, now, deals: [won(100, '2026-01-10')], records: [{ month: 1, amount: 0 }] });
    expect(months[0]).toMatchObject({ amount: 0, fromDeals: 100, source: 'manual' });
  });

  it('always takes the running month from deals', () => {
    const months = buildYearSales({ year: 2026, now, deals: [won(70, '2026-03-02')], records: [{ month: 3, amount: 5 }] });
    expect(months[2]).toMatchObject({ amount: 70, isCurrent: true });
  });

  it('ignores open and lost deals and accumulates', () => {
    const months = buildYearSales({ year: 2026, now, deals: [won(10, '2026-01-05'), won(20, '2026-02-05'), { stage: 'lost', value: 99, actual_close_date: '2026-02-05' }] });
    expect(months[11].cumulative).toBe(30);
  });

  it('puts the sales file first, even for the running month, and fills its gaps as before', () => {
    const sheet = Array.from({ length: 12 }, () => ({ amount: null, target: null, lastYear: null }));
    sheet[0] = { amount: 500, target: 300, lastYear: 400 };
    sheet[2] = { amount: 0, target: 300, lastYear: null };
    const months = buildYearSales({ year: 2026, now, sheet, target: 200, records: [{ month: 1, amount: 7 }, { month: 2, amount: 8 }], deals: [won(70, '2026-03-02')] });
    expect(months[0]).toMatchObject({ amount: 500, source: 'sheet', target: 300, lastYear: 400 });
    expect(months[1]).toMatchObject({ amount: 8, source: 'manual', target: 200, goal: 500 });
    expect(months[2]).toMatchObject({ amount: 0, fromDeals: 70, source: 'sheet', goal: 800 });
  });
});
