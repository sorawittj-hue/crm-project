import { Check, HelpCircle, X } from 'lucide-react';

export const baht = (n) => n.toLocaleString('th-TH', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
export const titleOf = (text) => text.split('\n').map((l) => l.trim()).find(Boolean)?.slice(0, 160) || '';
export const priceOf = (item) => (item.price ? `${baht(item.price)} บาท${item.per || ''}` : 'ไม่ระบุราคา');

/** How a result is shown: a mark and its colour. */
export const STATUS = {
  pass: { icon: Check, className: 'text-brand-ink' },
  fail: { icon: X, className: 'text-bad' },
  ask: { icon: HelpCircle, className: 'text-ink-3' },
};

/** One line that says how a product did. `limit` names what the price is held against. */
export function summary(result, price, limit = 'เกณฑ์') {
  const { rows, pass, fail, ask, overPrice, item } = result;
  const parts = [];
  if (!rows.length) parts.push('ไม่มีข้อกำหนดให้เทียบ');
  else if (fail) parts.push(`ไม่ผ่าน ${fail} ข้อ${fail < 3 ? `: ${rows.filter((r) => r.status === 'fail').map((r) => r.bad || r.offer).filter(Boolean).join(', ')}` : ''}`);
  else if (ask) parts.push(`ผ่าน ${pass} จาก ${rows.length} ข้อ · ต้องเช็กเอง ${ask}`);
  else parts.push(`ผ่านครบ ${rows.length} ข้อ`);
  if (overPrice) parts.push(`ราคาเกิน${limit} ${baht(Math.ceil(price - item.price))} บาท`);
  return parts.join(' · ');
}
