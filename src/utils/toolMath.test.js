import { describe, expect, it } from 'vitest';
import { dealProfit, priceForMargin, sizeRaid, sizeUps } from './toolMath';

describe('sizeUps', () => {
  it('adds 25% headroom and gives every series battery the full Ah', () => {
    expect(sizeUps({ watts: 900, minutes: 60, powerFactor: 0.9, voltage: 48 })).toEqual({ baseVA: 1000, va: 1250, ah: 21, batteries: 4 });
  });
  it('needs a load and a time', () => {
    expect(sizeUps({ watts: 0, minutes: 30 })).toBeNull();
  });
});

describe('sizeRaid', () => {
  it('works out usable space per level', () => {
    const usable = (id) => sizeRaid(id, 4, 1000).usable;
    expect(['0', '1', '5', '6', '10'].map(usable)).toEqual([4000, 1000, 3000, 2000, 2000]);
  });
  it('counts only the losses that are always survivable', () => {
    expect(sizeRaid('10', 8, 1000)).toMatchObject({ survives: 1, survivesUpTo: 4 });
    expect(sizeRaid('1', 3, 1000).survives).toBe(2);
  });
  it('explains why a level is not possible', () => {
    expect(sizeRaid('6', 3, 1000).problem).toContain('4');
    expect(sizeRaid('10', 5, 1000).problem).toBe('ต้องเป็นจำนวนคู่');
  });
});

describe('deal profit', () => {
  it('separates margin from return on cost', () => {
    expect(dealProfit({ value: 100, cost: 80, probability: 50, months: 2 })).toMatchObject({ profit: 20, margin: 20, roi: 25, expectedProfit: 10, monthly: 50 });
  });
  it('finds the price for a margin', () => {
    expect(priceForMargin(80, 20)).toBeCloseTo(100);
    expect(priceForMargin(80, 100)).toBeNull();
  });
});
