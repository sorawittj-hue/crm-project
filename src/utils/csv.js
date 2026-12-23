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
