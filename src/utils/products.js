import { checkItem, detectKind, kindOfName, squash } from './ictCheck.js';
import { readFacts } from './ictFacts.js';
import { VAT_RATE } from './quote.js';

const satang = (n) => Math.round(n * 100) / 100;
/** Products are priced before VAT, the ICT standard and most TORs with it. */
export const withVat = (price) => (price ? satang(price * (1 + VAT_RATE / 100)) : null);
export const beforeVat = (price) => (price ? satang(price / (1 + VAT_RATE / 100)) : null);

export const productText = ({ name, brand, spec }) => [name, brand && !name.toLowerCase().includes(brand.toLowerCase()) ? brand : '', spec].filter(Boolean).join('\n');
/** What kind of product it is, from its name first and then from its whole text. */
export const guessKind = (product) => detectKind(productText(product)) || kindOfName(product.name) || 'other';

const cache = new WeakMap();
const factsOf = (product) => {
  if (!cache.has(product)) cache.set(product, readFacts(productText(product), { kind: product.kind }));
  return cache.get(product);
};

/** Reads the specs of a large library while the browser has nothing else to do. Returns a function that stops it. */
export function readAhead(products) {
  if (typeof window === 'undefined' || !window.requestIdleCallback) return undefined;
  let next = 0;
  let task;
  const work = (deadline) => {
    while (next < products.length && deadline.timeRemaining() > 4) { factsOf(products[next]); next += 1; }
    if (next < products.length) task = window.requestIdleCallback(work);
  };
  task = window.requestIdleCallback(work);
  return () => window.cancelIdleCallback(task);
}

/** A line that asks for something no reader understands passes only when the product says it in the same words. */
function doubtUnread(result, needs, product) {
  if (!needs?.some((n) => n.unread?.length)) return result;
  const text = squash(productText(product));
  const rows = result.rows.map((row, i) => {
    const missing = row.status === 'pass' && !row.edited ? (needs[i]?.unread || []).filter((word) => !text.includes(squash(word))) : [];
    return missing.length ? { ...row, status: 'ask', note: `ยังไม่ได้เช็ก ${missing.join(', ')}` } : row;
  });
  const tally = (status) => rows.filter((r) => r.status === status).length;
  return { ...result, rows, pass: tally('pass'), ask: tally('ask'), status: result.fail ? 'fail' : tally('ask') ? 'ask' : result.status };
}

/** One product against the requirements of one item. `price` is the offered price before VAT. */
export const checkProduct = (requirement, product, { price = product.price, edits } = {}) => (
  doubtUnread(checkItem({ ...requirement, kind: product.kind }, factsOf(product), { price: withVat(price), edits }), requirement.needs, product)
);

/** Products of the right kind, the ones to offer first: nothing failing, within the budget, least left to check, cheapest. */
export function rankProducts(requirement, products) {
  return products
    .filter((product) => product.kind === requirement.kind)
    .map((product) => ({ product, ...checkProduct(requirement, product) }))
    .sort((a, b) => a.fail - b.fail || a.overPrice - b.overPrice || a.ask - b.ask || (a.product.price ?? Infinity) - (b.product.price ?? Infinity) || a.product.name.localeCompare(b.product.name));
}

/** Words typed in any order, found anywhere in the product. */
export function searchProducts(products, query, kind = '') {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return products.filter((p) => {
    if (kind && p.kind !== kind) return false;
    if (!words.length) return true;
    const text = `${p.name} ${p.brand} ${p.code} ${p.spec}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

// ── Import ───────────────────────────────────────────────────────────────────

const COLUMNS = [
  ['code', /^(?:sku|รหัส(?:สินค้า)?(?:\s*\(?sku\)?)?|part\s*(?:no|number|#)?\.?|p\/?n|product code|item code|code|model\s*(?:no|number)\.?|mtm)$/i],
  ['name', /^(?:name|product(?: name)?|title|ชื่อ(?:สินค้า|รุ่น)?|รุ่น|ชื่อรุ่น|สินค้า|รายการ|model|item)$/i],
  ['brand', /^(?:brands?|ยี่ห้อ|แบรนด์|ผู้ผลิต|manufacturer|vendor|meta: _?brand)$/i],
  ['kind', /^(?:kind|type of product|ประเภท(?:สินค้า)?|หมวด(?:หมู่|สินค้า)?|categor(?:y|ies)|กลุ่มสินค้า)$/i],
  ['sale', /^(?:sale price|ราคาพิเศษ|ราคาลด|ราคาโปร\S*)$/i],
  ['price', /^(?:(?:regular |unit |selling |list )?price.*|ราคา.*|srp|msrp)$/i],
  ['url', /^(?:url|link|permalink|ลิงก์|ลิ้งค์|เว็บ|product url|external url)$/i],
  ['spec', /^(?:(?:short )?description|spec(?:ification)?s?|รายละเอียด(?:สินค้า)?|คำอธิบาย.*|สเปก|สเปค|คุณสมบัติ|คุณลักษณะ.*|details?)$/i],
];
// Bookkeeping columns of a WooCommerce or stock export, which say nothing about the product
const IGNORED = /^(?:id|type|published|is featured\??|visibility.*|date.*|tax.*|in stock\??|stock|low stock.*|backorders.*|sold individually\??|weight.*|length.*|width.*|height.*|allow customer.*|purchase note|shipping.*|tags|images?|download.*|parent|grouped.*|upsells|cross-sells|button.*|position|gtin.*|meta:.*|attribute \d+ (?:visible|global|default)|ลำดับ(?:ที่)?|no\.?|#|จำนวน|qty|stock.*|คงเหลือ|รูป(?:ภาพ)?|ต้นทุน.*|cost.*|หมายเหตุ)$/i;

export const plainText = (html) => String(html ?? '')
  .replace(/\\n/g, '\n')
  .replace(/<\/t[dh]>\s*<t[dh][^>]*>/gi, ': ')
  .replace(/<(?:br|\/p|\/li|\/tr|\/h\d|\/div)[^>]*>/gi, '\n')
  .replace(/<(?:style|script)[\s\S]*?<\/(?:style|script)>/gi, '')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;|\u00a0/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;|&#8221;|&#8243;/g, '"').replace(/&#0?39;|&#8217;/g, "'").replace(/&#8211;/g, '–').replace(/&amp;/g, '&')
  .split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');

const amount = (value) => {
  const typed = String(value ?? '').replace(/[฿,\s]|บาท|THB/gi, '');
  return typed && Number.isFinite(Number(typed)) && Number(typed) > 0 ? satang(Number(typed)) : null;
};
const cell = (value) => plainText(value).slice(0, 20000);

// Lenovo's own spec site (psref.lenovo.com) has an Excel button that lists every model sold anywhere, one column per topic
const PSREF_SKIP = /^(?:model|product|region|country.*|machine type|topseller|ean.*|end of support|announce date|withdra.*|ai pc category|chipset|memory slots?|max memory|storage slots?|max storage.*|storage support|docking|thinkshield|audio chip|case .*|screen-to-body.*|bundled software|physical locks|(?:max )?monitor support|expansion slots?|included upgrade|max view area|packaging.*|stand.*package.*)$/i;
const ABSENT = /^(?:none|no\b.*|non-touch|.*\bnot (?:supported|included|available))$/i;

const isPsref = (titles) => ['Model', 'Machine Type', 'Region', 'Product', 'Announce Date'].every((t) => titles.includes(t));
/** The warranty a model is sold with: "3Y Onsite upgrade from 1Y Courier" is three years, not a choice of one or three. */
const warrantyOf = (base, upgrade) => {
  const longer = upgrade.split(', ').filter((part) => /\d\s*-?\s*Y/i.test(part)).map((part) => part.replace(/\s*upgrade from.*/i, ''));
  return longer.length ? longer.join(', ') : base;
};

function psrefProducts(titles, rows) {
  const at = (title) => titles.indexOf(title);
  // Monitors come without a country: their region is the closest there is
  const thai = rows.filter((row) => (at('Country/Region') < 0 ? /^(?:AS(?:EA)?N|APS?|WW|worldwide)\b/i.test(row[at('Region')] || '') : /thailand/i.test(row[at('Country/Region')] || '')));
  const products = new Map();
  thai.forEach((row) => {
    const code = cell(row[at('Model')]);
    const family = cell(row[at('Product')]);
    if (!code || !family) return;
    const valueAt = (i) => cell(String(row[i] ?? '').replace(/\^\|\^/g, '\n')).replace(/\n/g, ', ');
    const spec = titles.map((title, i) => {
      const value = PSREF_SKIP.test(title) ? '' : valueAt(i);
      if (!value || value === '-') return '';
      if (title === 'Base Warranty') return `Warranty: ${warrantyOf(value, valueAt(at('Included Upgrade')))}`;
      // "(configured)" ports are fitted on this model
      return ABSENT.test(value) ? `No ${title}` : `${title.replace(/^Optional (.*\(configured\))$/, '$1')}: ${value}`;
    }).filter(Boolean).join('\n').slice(0, 20000);
    const product = { code, name: `${family} ${code}`.slice(0, 300), brand: 'Lenovo', spec, price: null, url: `https://psref.lenovo.com/Detail/${family.replace(/[^\w]+/g, '_').replace(/_$/, '')}?M=${encodeURIComponent(code)}` };
    product.kind = guessKind(product);
    products.set(code.toLowerCase(), product);
  });
  return { rows: [...products.values()], unnamed: 0, repeated: thai.length - products.size, elsewhere: rows.length - thai.length };
}

/** A product read again. What the new one leaves out stays, and the fuller spec wins: a price list must not wipe a datasheet. */
export const mergeProduct = (before, next) => ({
  code: next.code || before.code,
  name: next.name && next.name !== next.code ? next.name : before.name,
  brand: next.brand || before.brand,
  kind: next.kind && next.kind !== 'other' ? next.kind : before.kind,
  spec: (next.spec || '').length >= (before.spec || '').length ? next.spec : before.spec,
  price: next.price ?? before.price,
  url: next.url || before.url,
});

const PAGE_END = /^(?:สินค้าที่เกี่ยวข้อง|สินค้าแนะนำ|สินค้าใกล้เคียง|เพิ่งดู|related products|you may also like|recently viewed|customers? (?:also|who)|(?:รีวิว|บทวิจารณ์|reviews?)\s*(?:\(\d+\))?$)/i;
const PAGE_CHROME = /^(?:home|หน้าแรก|add to (?:cart|quote|wishlist)|buy now|(?:หยิบ|เพิ่ม)(?:ใส่|ลง)?.*(?:ตะกร้า|รายการ).*|ซื้อเลย|สั่งซื้อ.*|quantity|จำนวน|\d{1,3}|[-+]|share|แชร์|compare|เปรียบเทียบ|description|รายละเอียด(?:สินค้า)?|additional information|ข้อมูลเพิ่มเติม|sale!?|ราคา.{0,12}(?:ภาษี|vat).*|(?:sku|รหัสสินค้า)\s*:.*|(?:categor(?:y|ies)|tags?|หมวดหมู่|ป้ายกำกับ)\s*:.*)$/i;
const PAGE_PRICE = /(?:฿|THB)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:บาท|฿|THB)/i;

/** A shop's product page, copied whole, as { name, code, price, spec }. What it cannot tell is left empty. */
export function readProductPage(text) {
  const lines = String(text).split('\n').map((l) => l.replace(/\t+/g, ': ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const priceOf = (line) => { const m = line.match(PAGE_PRICE); return m && amount(m[1] || m[2]); };
  const isTitle = (line) => line.length > 7 && line.length < 200 && /[A-Za-z]/.test(line) && (line.match(/ [/>»›] /g) || []).length < 2 && !priceOf(line) && !PAGE_CHROME.test(line);
  const priceAt = lines.findIndex((line, i) => priceOf(line) && lines.slice(0, i).some(isTitle));
  const above = priceAt < 0 ? [] : lines.slice(0, priceAt).map((line, i) => [line, i]).filter(([line]) => isTitle(line));
  const titleAt = above.length ? (above.filter(([line]) => /\d/.test(line)).at(-1) || above.at(-1))[1] : lines.findIndex(isTitle);
  if (titleAt < 0) return { name: '', code: '', price: null, spec: lines.join('\n') };
  const end = lines.findIndex((line, i) => i > titleAt + 1 && PAGE_END.test(line));
  const body = lines.slice(titleAt + 1, end < 0 ? undefined : end);
  const name = lines[titleAt];
  const code = name.match(/^([A-Z0-9][A-Z0-9#/-]*\d[A-Z0-9#/-]*)\s+[-–—]\s/)?.[1] || body.join('\n').match(/(?:\bsku|รหัสสินค้า|part\s*(?:no|number)|\bp\/n)\s*[:.]*\s*([A-Z0-9][\w#/-]{3,})/i)?.[1] || '';
  const raw = priceAt < 0 ? null : priceOf(lines[priceAt]);
  const withTax = priceAt >= 0 && /(?<!ไม่|ยังไม่)รวม\s*(?:ภาษี|vat)|inc\w*\.?\s*vat/i.test(lines.slice(priceAt, priceAt + 2).join(' '));
  return { name, code, price: withTax ? beforeVat(raw) : raw, spec: body.filter((l) => !PAGE_CHROME.test(l) && !(priceOf(l) && l.length < 60)).join('\n').slice(0, 20000) };
}

/**
 * Rows of a CSV or Excel sheet as products. Any table with a header row works: columns it does not know become spec lines.
 * Returns { rows, unnamed, repeated } or { error: 'columns' }. Lenovo's worldwide list keeps the models sold in Thailand
 * and counts the others as `elsewhere`.
 */
export function rowsToProducts(rows) {
  const filled = rows.filter((row) => row?.some((c) => String(c ?? '').trim()));
  const headerAt = filled.slice(0, 15).findIndex((row) => {
    const known = Array.from(row, (c) => COLUMNS.find(([, pattern]) => pattern.test(String(c ?? '').trim()))?.[0]).filter(Boolean);
    return known.includes('name') || (known.includes('code') && known.length > 1) || (known.includes('spec') && known.length > 1);
  });
  if (headerAt < 0) return { error: 'columns' };
  const titles = Array.from(filled[headerAt], (c) => String(c ?? '').replace(/\s+/g, ' ').trim());
  if (isPsref(titles)) return psrefProducts(titles, filled.slice(headerAt + 1));
  const columns = titles.map((title) => (IGNORED.test(title) ? null : COLUMNS.find(([, pattern]) => pattern.test(title))?.[0] || 'more'));

  const products = new Map();
  let unnamed = 0;
  let repeated = 0;
  filled.slice(headerAt + 1).forEach((row) => {
    const p = { code: '', name: '', brand: '', kind: '', price: null, url: '' };
    const lines = [];
    let sale = null;
    titles.forEach((title, i) => {
      const value = cell(row[i]);
      const column = columns[i];
      if (!value || !column) return;
      const attribute = title.match(/^attribute (\d+) name$/i);
      if (attribute) { // WooCommerce keeps a spec row in two columns
        const values = titles.findIndex((t) => new RegExp(`^attribute ${attribute[1]} value`, 'i').test(t));
        if (values >= 0 && cell(row[values])) lines.push(`${value}: ${cell(row[values])}`);
      } else if (/^attribute \d+/i.test(title)) return;
      else if (column === 'spec') lines.push(value);
      else if (column === 'more') lines.push(`${title}: ${value}`);
      else if (column === 'price') p.price = p.price || (/(?:รวม|inc\w*\.?)\s*(?:ภาษี|vat)/i.test(title) && !/ไม่รวม|ก่อน|exc/i.test(title) ? beforeVat(amount(value)) : amount(value));
      else if (column === 'sale') sale = amount(value);
      else p[column] = p[column] || value.replace(/\n/g, ' ');
    });
    const model = p.name || p.code;
    if (!model) { unnamed += 1; return; }
    const url = /^https?:\/\//i.test(p.url) ? p.url.slice(0, 1000) : '';
    const product = { code: p.code.slice(0, 120), name: model.slice(0, 300), brand: p.brand.slice(0, 80), spec: lines.join('\n').slice(0, 20000), price: sale || p.price, url };
    product.kind = (p.kind && kindOfName(p.kind)) || guessKind(product);
    const key = (product.code || product.name).toLowerCase();
    if (products.has(key)) repeated += 1;
    products.set(key, product); // The last row of the same code wins
  });
  return { rows: [...products.values()], unnamed, repeated };
}
