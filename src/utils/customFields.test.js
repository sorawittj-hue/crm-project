import { describe, expect, it } from 'vitest';
import { addCustomField } from './customFields';

describe('addCustomField', () => {
  it('gives Thai names their own keys', () => {
    const fields = addCustomField(addCustomField([], 'เลขที่ใบเสนอราคา'), 'วันส่งของ', 'date');
    expect(new Set(fields.map((f) => f.key)).size).toBe(2);
    expect(fields.every((f) => f.key)).toBe(true);
  });
  it('keeps readable keys for English names', () => {
    expect(addCustomField([], 'PO Number')[0]).toEqual({ key: 'po_number', label: 'PO Number', type: 'text' });
  });
});
