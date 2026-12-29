/** The text of a CSV file, whichever way it was saved. */
export async function readCsvText(file) {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    // Excel on a Thai Windows machine saves CSV as windows-874
    return new TextDecoder('windows-874').decode(bytes);
  }
}

/** Reads CSV text into rows of cells. Handles quotes, commas and line breaks inside quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const input = String(text || '').replace(/^\uFEFF/, '');
  // Excel saves with ";" in some regions
  const firstLine = input.split(/\r?\n/, 1)[0];
  const separator = !firstLine.includes(',') && firstLine.includes(';') ? ';' : ',';

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i];
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { cell += '"'; i += 1; }
      else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === separator) { row.push(cell); cell = ''; }
    else if (char === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (char !== '\r') cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const HEADERS = {
  name: ['ชื่อลูกค้า', 'ชื่อ', 'ผู้ติดต่อ', 'name', 'customer name', 'contact', 'contact name'],
  company: ['บริษัท', 'ชื่อบริษัท', 'company', 'company name'],
  email: ['อีเมล', 'email', 'e-mail'],
  phone: ['เบอร์โทร', 'เบอร์', 'โทรศัพท์', 'phone', 'tel', 'mobile'],
  industry: ['อุตสาหกรรม', 'ประเภทธุรกิจ', 'industry'],
  tier: ['ระดับ', 'ระดับ (tier)', 'tier'],
  tax_id: ['เลขผู้เสียภาษี', 'tax id', 'tax_id'],
  address: ['ที่อยู่', 'address'],
  notes: ['บันทึก', 'หมายเหตุ', 'notes', 'note'],
};
const TIERS = ['Silver', 'Gold', 'Platinum'];
const norm = (v) => String(v || '').trim().toLowerCase();
const identity = (c) => `${norm(c.company)}|${norm(c.name)}`;

/**
 * Turns a CSV file into customers ready to save.
 * Rows without a name or already in `existing` are counted, not returned.
 */
export function csvToCustomers(text, existing = []) {
  const [header = [], ...lines] = parseCsv(text);
  const columns = header.map((h) => Object.keys(HEADERS).find((key) => HEADERS[key].includes(norm(h))));
  if (!columns.includes('name') && !columns.includes('company')) return { error: 'columns' };

  const seen = new Set(existing.map(identity));
  const customers = [];
  let duplicates = 0;
  let unnamed = 0;
  let badEmails = 0;
  lines.forEach((cells) => {
    const c = {};
    columns.forEach((key, i) => { if (key) c[key] = (cells[i] || '').trim(); });
    c.name = c.name || c.company || '';
    if (!c.name) { unnamed += 1; return; }
    if (seen.has(identity(c))) { duplicates += 1; return; }
    seen.add(identity(c));
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) { c.email = ''; badEmails += 1; }
    c.tier = TIERS.find((t) => norm(t) === norm(c.tier)) || 'Silver';
    customers.push(c);
  });
  return { customers, duplicates, unnamed, badEmails };
}

const DEAL_HEADERS = {
  title: ['ชื่อดีล', 'ชื่องาน', 'งาน', 'โครงการ', 'title', 'deal', 'deal name', 'project'],
  company: HEADERS.company.concat('ลูกค้า', 'ชื่อลูกค้า', 'customer'),
  value: ['มูลค่า', 'มูลค่า (บาท)', 'ราคา', 'ยอด', 'value', 'amount', 'price'],
  stage: ['ขั้นตอน', 'สถานะ', 'stage', 'status'],
  expected_close_date: ['วันที่คาดว่าจะปิด', 'วันปิดที่ตั้งไว้', 'วันปิด', 'วันที่', 'expected close date', 'close date', 'date'],
  contact: ['ผู้ติดต่อ', 'ชื่อผู้ติดต่อ', 'contact', 'contact name'],
  contact_phone: HEADERS.phone,
  contact_email: HEADERS.email,
  description: ['รายละเอียด', 'หมายเหตุ', 'บันทึก', 'description', 'notes', 'note'],
};

/** 2026-12-31, 31/12/2026 or 31/12/2569 as an ISO date. Null when it is not a real date. */
export function parseDate(text) {
  const value = String(text || '').trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value);
  const thai = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value);
  if (!iso && !thai) return null;
  const [day, month] = iso ? [iso[3], iso[2]] : [thai[1], thai[2]];
  let year = Number(iso ? iso[1] : thai[3]);
  if (year > 2400) year -= 543;
  const result = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const date = new Date(`${result}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(result) ? result : null;
}

const dealIdentity = (d) => `${norm(d.company)}|${norm(d.title)}|${Number(d.value) || 0}`;

/** Turns a CSV file into deals ready to save. `stages` maps ids to Thai names. */
export function csvToDeals(text, existing = [], stages = {}) {
  const [header = [], ...lines] = parseCsv(text);
  const columns = header.map((h) => Object.keys(DEAL_HEADERS).find((key) => DEAL_HEADERS[key].includes(norm(h))));
  if (!columns.includes('title') && !columns.includes('company')) return { error: 'columns' };

  const seen = new Set(existing.map(dealIdentity));
  const result = { deals: [], duplicates: 0, unnamed: 0, badDates: 0, badValues: 0, unknownStages: 0 };
  lines.forEach((cells) => {
    const d = {};
    columns.forEach((key, i) => { if (key) d[key] = (cells[i] || '').trim(); });
    d.title = d.title || d.company || '';
    if (!d.title) { result.unnamed += 1; return; }
    const typed = (d.value || '').replace(/[฿,\s]|บาท|THB/gi, '');
    d.value = Math.max(0, Number(typed) || 0);
    if (typed && !Number.isFinite(Number(typed))) result.badValues += 1;
    if (seen.has(dealIdentity(d))) { result.duplicates += 1; return; }
    seen.add(dealIdentity(d));
    if (d.expected_close_date) {
      const date = parseDate(d.expected_close_date);
      if (!date) result.badDates += 1;
      d.expected_close_date = date;
    }
    const stage = Object.keys(stages).find((id) => norm(d.stage) === id || norm(d.stage) === norm(stages[id]));
    if (d.stage && !stage) result.unknownStages += 1;
    d.stage = stage || 'lead';
    // A closed deal is counted in the month it closed
    if (d.stage === 'won' || d.stage === 'lost') d.actual_close_date = d.expected_close_date || null;
    if (d.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contact_email)) d.contact_email = '';
    result.deals.push(d);
  });
  return result;
}
