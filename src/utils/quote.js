import { toISODate } from './workQueue';

export const VAT_RATE = 7;
export const VAT_MODES = { add: 'บวก VAT 7%', included: 'ราคารวม VAT แล้ว', none: 'ไม่มี VAT' };

const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (value) => Number(value) || 0;

export const lineTotal = (item) => round(num(item.qty) * num(item.price));

/** Every amount on the quotation, to the satang. `net` is the price before VAT. */
export function quoteTotals({ items = [], discount = 0, vat = 'add' }) {
  const subtotal = round(items.reduce((sum, item) => sum + lineTotal(item), 0));
  const off = Math.min(subtotal, Math.max(0, round(num(discount))));
  const after = round(subtotal - off);
  if (vat === 'included') {
    const net = round(after / (1 + VAT_RATE / 100));
    return { subtotal, discount: off, net, vat: round(after - net), total: after };
  }
  const tax = vat === 'add' ? round((after * VAT_RATE) / 100) : 0;
  return { subtotal, discount: off, net: after, vat: tax, total: round(after + tax) };
}

export const formatAmount = (n) => num(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const DIGITS = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const PLACES = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน'];

function readNumber(digits, follows = false) {
  if (digits.length > 6) return `${readNumber(digits.slice(0, -6))}ล้าน${readNumber(digits.slice(-6), true)}`;
  return [...digits].map((d, i) => {
    const place = digits.length - 1 - i;
    if (d === '0') return '';
    if (place === 1 && d === '1') return 'สิบ';
    if (place === 1 && d === '2') return 'ยี่สิบ';
    if (place === 0 && d === '1' && (follows || Number(digits) > 1)) return 'เอ็ด';
    return DIGITS[d] + PLACES[place];
  }).join('');
}

/** The amount in Thai words, as printed on business documents. */
export function bahtText(amount) {
  const [baht, satang] = round(Math.abs(num(amount))).toFixed(2).split('.');
  const whole = readNumber(baht);
  const part = readNumber(satang);
  if (!whole && !part) return 'ศูนย์บาทถ้วน';
  return `${whole ? `${whole}บาท` : ''}${part ? `${part}สตางค์` : 'ถ้วน'}`;
}

export const quotesOf = (deal) => (Array.isArray(deal?.metadata?.quotes) ? deal.metadata.quotes : []);

/** QT2612-001, then -002: the running number starts again every month. */
export function nextQuoteNumber(deals, prefix = 'QT', now = new Date()) {
  const [year, month] = toISODate(now).split('-');
  const start = `${prefix}${year.slice(2)}${month}-`;
  const used = deals.flatMap(quotesOf).map((q) => q.number || '').filter((n) => n.startsWith(start)).map((n) => parseInt(n.slice(start.length), 10) || 0);
  return start + String(Math.max(0, ...used) + 1).padStart(3, '0');
}

export function addDays(isoDate, days) {
  const date = new Date(`${isoDate}T12:00:00`);
  date.setDate(date.getDate() + num(days));
  return toISODate(date);
}

export const emptyItem = () => ({ description: '', qty: 1, unit: '', price: '' });

/** A quotation ready to edit, filled from the deal, its customer and the company settings. */
export function newQuote({ deal, customer, profile = {}, number, now = new Date() }) {
  const date = toISODate(now);
  return {
    number,
    date,
    valid_until: addDays(date, num(profile.quote_valid_days) || 30),
    customer: {
      company: customer?.company || deal.company || customer?.name || '',
      contact: deal.contact || (customer?.company ? customer.name : '') || '',
      address: customer?.address || '',
      tax_id: customer?.tax_id || '',
      phone: deal.contact_phone || customer?.phone || '',
      email: deal.contact_email || customer?.email || '',
    },
    items: [{ ...emptyItem(), description: deal.title || '', price: num(deal.value) || '' }],
    discount: '',
    vat: 'add',
    terms: profile.quote_terms || '',
  };
}

/** The first thing that stops a quotation from being saved, or an empty string. */
export function quoteProblem(quote, others = []) {
  if (!quote.number.trim()) return 'ใส่เลขที่ใบเสนอราคา';
  if (others.some((q) => q.id !== quote.id && q.number === quote.number.trim())) return `เลขที่ ${quote.number.trim()} ใช้ไปแล้ว`;
  if (!quote.customer.company.trim()) return 'ใส่ชื่อลูกค้า';
  if (!quote.items.some((item) => item.description.trim())) return 'ใส่รายการอย่างน้อยหนึ่งรายการ';
  if (quote.valid_until && quote.valid_until < quote.date) return 'วันยืนราคาต้องไม่ก่อนวันที่ออก';
  if (num(quote.discount) > quoteTotals(quote).subtotal) return 'ส่วนลดมากกว่ายอดรวม';
  return '';
}

/** Numbers as numbers, and without the empty lines. */
export function cleanQuote(quote) {
  return {
    ...quote,
    number: quote.number.trim(),
    customer: Object.fromEntries(Object.entries(quote.customer).map(([key, value]) => [key, String(value || '').trim()])),
    items: quote.items.filter((item) => item.description.trim()).map((item) => ({ description: item.description.trim(), qty: num(item.qty), unit: item.unit.trim(), price: num(item.price) })),
    discount: num(quote.discount),
    terms: quote.terms.trim(),
  };
}
