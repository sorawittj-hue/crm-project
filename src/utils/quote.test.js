import { describe, expect, it } from 'vitest';
import { bahtText, cleanQuote, newQuote, nextQuoteNumber, quoteProblem, quoteTotals } from './quote';

const now = new Date('2026-12-26T09:00:00+07:00');
const items = [{ description: 'Server', qty: 2, unit: 'เครื่อง', price: 50000 }, { description: 'ติดตั้ง', qty: 1, unit: '', price: 5000.5 }];

describe('quotation', () => {
  it('adds VAT after the discount', () => {
    expect(quoteTotals({ items, discount: 5000, vat: 'add' })).toEqual({ subtotal: 105000.5, discount: 5000, net: 100000.5, vat: 7000.04, total: 107000.54 });
  });

  it('takes VAT out of a price that includes it, and the parts add up', () => {
    const t = quoteTotals({ items: [{ qty: 1, price: 107 }], vat: 'included' });
    expect(t).toMatchObject({ net: 100, vat: 7, total: 107 });
    expect(quoteTotals({ items: [{ qty: 1, price: 107 }], vat: 'none' })).toMatchObject({ vat: 0, total: 107 });
  });

  it('never discounts below zero', () => {
    expect(quoteTotals({ items: [{ qty: 1, price: 100 }], discount: 500, vat: 'add' }).total).toBe(0);
  });

  it('reads amounts in Thai', () => {
    expect(bahtText(0)).toBe('ศูนย์บาทถ้วน');
    expect(bahtText(11)).toBe('สิบเอ็ดบาทถ้วน');
    expect(bahtText(101)).toBe('หนึ่งร้อยเอ็ดบาทถ้วน');
    expect(bahtText(121.21)).toBe('หนึ่งร้อยยี่สิบเอ็ดบาทยี่สิบเอ็ดสตางค์');
    expect(bahtText(1000001)).toBe('หนึ่งล้านเอ็ดบาทถ้วน');
    expect(bahtText(12500000)).toBe('สิบสองล้านห้าแสนบาทถ้วน');
    expect(bahtText(0.5)).toBe('ห้าสิบสตางค์');
  });

  it('counts numbers up within the month and prefix', () => {
    const deals = [{ metadata: { quotes: [{ number: 'QT2612-004' }, { number: 'QT2611-009' }, { number: 'AB2612-020' }] } }, { metadata: null }];
    expect(nextQuoteNumber(deals, 'QT', now)).toBe('QT2612-005');
    expect(nextQuoteNumber([], 'QT', now)).toBe('QT2612-001');
  });

  it('starts from the deal and the customer', () => {
    const quote = newQuote({ deal: { title: 'งาน A', value: 900, contact: 'คุณเอ' }, customer: { company: 'บริษัท ก', name: 'คุณบี', address: 'กรุงเทพ' }, profile: { quote_valid_days: 15 }, number: 'QT2612-001', now });
    expect(quote).toMatchObject({ date: '2026-12-26', valid_until: '2027-01-10', customer: { company: 'บริษัท ก', contact: 'คุณเอ', address: 'กรุงเทพ' } });
    expect(quoteProblem(quote)).toBe('');
    expect(quoteProblem(quote, [{ id: 'x', number: 'QT2612-001' }])).toContain('ใช้ไปแล้ว');
    expect(quoteProblem({ ...quote, discount: '1000' })).toContain('ส่วนลด');
    expect(cleanQuote({ ...quote, items: [...quote.items, { description: ' ', qty: 1, unit: '', price: '' }] }).items).toHaveLength(1);
  });
});
