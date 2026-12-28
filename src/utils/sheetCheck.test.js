import { describe, expect, it } from 'vitest';
import { dealCandidates, dealsAddingTo, likelyDeals, matchWaiting, sheetCheck, startingAmounts } from './sheetCheck';

const won = (id, value, day, pending = false) => ({ id, value, stage: 'won', actual_close_date: day, sheet_pending: pending });
const year = (values) => Array.from({ length: 12 }, (_, i) => values[i] ?? null);
const check = (over) => sheetCheck({ amounts: year([500]), checked: year([500]), deals: [], year: 2026, ...over });

describe('sheetCheck', () => {
  it('splits a month into deals, other sales and deals still waiting', () => {
    const [jan, feb] = check({ deals: [won('a', 200, '2026-01-10'), won('b', 70, '2026-01-20', true), won('c', 9, '2025-01-10'), { id: 'd', value: 5, stage: 'proposal' }] });
    expect(jan).toMatchObject({ file: 500, dealTotal: 200, other: 300, waitingTotal: 70, unexplained: 0 });
    expect(jan.waiting.map((d) => d.id)).toEqual(['b']);
    expect(feb).toMatchObject({ file: 0, hasFile: false, other: 0, waiting: [] });
  });

  it('notices when the file grows or shrinks, and ignores satang', () => {
    expect(check({ checked: year([400]) })[0].unexplained).toBe(100);
    expect(check({ checked: year([600]) })[0].unexplained).toBe(-100);
    expect(check({ checked: year([500.4]) })[0].unexplained).toBe(0);
    expect(check({ checked: null })[0].unexplained).toBe(0);
  });

  it('has nothing to type for a won deal without a value', () => {
    expect(check({ deals: [won('a', 0, '2026-01-10', true)] })[0].waiting).toEqual([]);
  });
});

describe('startingAmounts', () => {
  it('accepts the file as it is, unless a month may just be the deals that are waiting', () => {
    const months = check({ amounts: year([500, 80, 40]), checked: null, deals: [won('a', 30, '2026-02-03', true), won('b', 40, '2026-03-03', true)] });
    expect(startingAmounts(months).slice(0, 4)).toEqual([500, 80, 0, 0]);
  });
});

describe('matchWaiting', () => {
  const month = (unexplained, ...values) => {
    const waiting = values.map((value, i) => won(`d${i}`, value, '2026-01-10', true));
    return matchWaiting({ unexplained, waiting, waitingTotal: values.reduce((a, b) => a + b, 0) })?.map((d) => d.id) ?? null;
  };
  it('matches the whole list or exactly one deal', () => {
    expect(month(300, 100, 200)).toEqual(['d0', 'd1']);
    expect(month(200, 100, 200, 50)).toEqual(['d1']);
  });
  it('never guesses a combination, a near amount or a smaller file', () => {
    expect(month(150, 100, 200, 50)).toBeNull();
    expect(month(299, 100, 200)).toBeNull();
    expect(month(-300, 100, 200)).toBeNull();
    expect(month(100)).toBeNull();
  });
});

describe('suggestions', () => {
  it('finds the smallest group of deals that adds up', () => {
    const deals = [100, 200, 50, 150].map((value, i) => ({ id: i, value }));
    expect(dealsAddingTo(150, deals).map((d) => d.id)).toEqual([3]);
    expect(dealsAddingTo(250, deals).map((d) => d.id)).toEqual([1, 2]);
    expect(dealsAddingTo(7, deals)).toEqual([]);
  });

  it('ticks an open deal only when no other one has the same value', () => {
    const open = [70, 100, 40].map((value, i) => ({ id: i, value, stage: 'proposal' }));
    const waiting = [{ id: 'w', value: 40, stage: 'won' }];
    expect(likelyDeals(40, waiting, [...waiting, ...open]).map((d) => d.id)).toEqual(['w']);
    expect(likelyDeals(100, waiting, [...waiting, ...open]).map((d) => d.id)).toEqual([1]);
    expect(likelyDeals(100, [], [...open, { id: 9, value: 100, stage: 'lead' }])).toEqual([]);
  });

  it('lists waiting deals first, then an exact amount, then deals planned for that month', () => {
    const open = (id, value, day) => ({ id, value, stage: 'proposal', expected_close_date: day });
    const deals = [open('big', 900, '2026-01-05'), open('later', 60, '2026-03-05'), open('planned', 40, '2026-01-05'), open('exact', 100, '2026-05-05'), won('closed', 100, '2026-01-02')];
    const list = dealCandidates({ deals, amount: 100, year: 2026, month: 1, waiting: [won('w', 30, '2026-01-20', true)] });
    expect(list.map((d) => d.id)).toEqual(['w', 'exact', 'planned', 'later', 'big']);
  });
});
