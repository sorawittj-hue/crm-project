/**
 * Takes a customer's TOR apart: which products it asks for, how many, the budget and the requirements of each.
 * Every agency writes its own way, so this looks for the few things they share: a product name with a quantity,
 * a price or a numbered list under it. What it cannot tell is left empty for a person to fill in.
 */
import { kindOfItem, kindOfName, needOf, unreadWords, topicOf } from './ictCheck.js';
import { normalize } from './ictFacts.js';
import { isChoiceOf, tidyThai } from './ictStandard.js';

const UNITS = 'เครื่อง|ชุด|ตัว|ระบบ|จอ|ตู้|อัน|เส้น|ลูก|กล่อง|สิทธิ์?|ลิขสิทธิ์|รายการ|หน่วย|licen[sc]es?|users?|units?|sets?|pcs?|ea';
const NOT_A_MARK = /^(?:k?VA|W|ภาพ|คน|ครั้ง|TOPS|[TGMK]B|[MG]Hz|นิ้ว|นาที|ช่อง|หน้า|แผ่น|แกน|cores?|threads?|บาท|ปี|วัน|เดือน|รอบ|dpi|ppm|[GM]bps|พอร์ต|ports?|bit|volts?|มิลลิ|เซนติ|ซม|มม|U|x|หรือ|และ|ถึง|เปอร์|[-–%/+±]|\d)(?![a-z])/i;
const UNIT_START = new RegExp(`^(?:${UNITS})(?![ก-๙a-z])`, 'i');
const MARK = /^((?:รายการ|ลำดับ|ข้อ)(?:ที่)?\s*)?\(?(\d{1,2}(?:\.\d{1,2}){0,4})\s*([.):]*)\s+(?=\S)|^((?:รายการ|ลำดับ|ข้อ)(?:ที่)?\s*)(\d{1,2})\s*[.):]*\s*(?=\S)|^(\d{1,2}(?:\.\d{1,2}){0,4})([.)])(?=[^\d\s])/;
const BULLET = /^[-–—•●▪◦*✓➢\uF0B7\uF02D\uF0FC\uF0D8]+\s*(?=\S)/;

const SPEC_START = /^(?:มี|สามารถ|ต้อง|เป็น|รองรับ|สนับสนุน|ได้รับ|ผ่าน|หน่วยประมวลผล|หน่วยความจำ|หน่วยจัดเก็บ|ติดตั้ง|ใช้|มาพร้อม|รับประกัน|ผู้|ความ|พร้อม|ขนาด|จำนวน|ชนิด|แบบ|ระบบปฏิบัติการ|ระบบเสียง|ช่อง|พอร์ต|กำหนด|แป้นพิมพ์|เมาส์|กล้องเว็บ|เครื่อง(?:คอมพิวเตอร์)?(?:ต้อง|ที่เสนอ|มี)|CPU|RAM|SSD|HDD|Hard ?disk|Processor|Memory|Storage|Display|Graphics?|Network(?! Attached)|Interface|Wi-?Fi|Bluetooth|USB|HDMI|Power|Operating|OS\b|Warranty|Weight|Battery|Keyboard|Mouse|Camera)/i;
const LABELLED = /^[A-Za-zก-๙][A-Za-zก-๙/() -]{1,32}\s*:\s*\S/; // "Monitor: 24 inch"
const beginsSpec = (text) => SPEC_START.test(text) || LABELLED.test(text);
const SPEC_TITLE = /^(?:คุณลักษณะ(?:พื้นฐาน|เฉพาะ|ทั่วไป|ทางเทคนิค)?|รายละเอียด(?:คุณลักษณะ(?:เฉพาะ|พื้นฐาน)?)?|โดยมี(?:รายละเอียด|คุณลักษณะ)\S*|มี(?:รายละเอียด)?คุณลักษณะ\S*|specifications?)\s*(?:ดังนี้|ดังต่อไปนี้|อย่างน้อยดังนี้|ขั้นต่ำ|อย่างน้อยดังต่อไปนี้)?\s*:?$/i;
const PRODUCT = /^(?:เครื่อง|คอมพิวเตอร์|ไมโครคอม|จอ|อุปกรณ์|สแกนเนอร์|ตู้|ชุดโปรแกรม|โปรแกรม|ซอฟต์แวร์|ค่าเช่า|ค่าบริการ|โน้?๊?ตบุ|แท็[บป]เล็ต|แล็ปท็อป|เซิร์ฟเวอร์|เซิฟเวอร์|เราเตอร์|สวิตช์|ปริ้น|กล้อง|โปรเจ[คก]|ฉาก|ลำโพง|ไมโครโฟน|สาย|[A-Z]|notebook|laptop|pc\b|printer|server|ups\b)/;
const LEAD = /^(?:จะ\s*)?(?:(?:งาน|การ|โครงการ)?(?:จัด)?ซื้อ(?:พร้อมติดตั้ง)?|(?:งาน|การ|โครงการ)?(?:จัด)?จ้าง|(?:งาน|การ)?เช่า(?=เครื่อง|คอม)|จัดหา|ครุภัณฑ์คอมพิวเตอร์\s*(?=[:-]|เครื่อง|อุปกรณ์)|(?:รายละเอียด)?คุณลักษณะ(?:เฉพาะ|พื้นฐาน)?(?:ของ|ครุภัณฑ์)?|รายละเอียด(?:ของ)?|spec(?:ification)?s?(?: of)?|เสนอราคา|ขอราคา)\s*[:-]?\s*/i;
const STOP = /^(?:ความเป็นมา|แนวทางการ|ข้อแนะนำ|หลักการและเหตุผล|วัตถุประสงค์|คุณสมบัติ(?:ของ)?(?:ผู้|บริษัท)|ระยะเวลา|กำหนด(?:การ)?(?:ส่ง|เวลา|ยืน|แล้วเสร็จ)|สถานที่|การส่งมอบ|การตรวจรับ|เงื่อนไข|ข้อกำหนด(?:อื่น|ทั่วไป|และเงื่อนไข)|การจ่ายเงิน|การชำระเงิน|งวด(?:งาน|เงิน)|วงเงิน|งบประมาณ|ราคากลาง|แหล่งที่มา|ค่าปรับ|อัตราค่าปรับ|หลักเกณฑ์|เกณฑ์การ|การรับประกัน|การยื่น|การเสนอราคา|การฝึกอบรม|เอกสาร|หลักฐาน|ผู้(?:ยื่น|เสนอราคา|รับจ้าง|ขาย|ประสงค์|จัดทำ|รับผิดชอบ)|ข้อสงวน|หมายเหตุ|ลงชื่อ|\(?ลงนาม|หน่วยงาน(?:ที่)?(?:รับผิดชอบ|เจ้าของ)|รวม(?:เป็นเงิน|ทั้งสิ้น|เงิน|ราคา)|ภาษีมูลค่าเพิ่ม|ยอดรวม)/;
const CONDITION = /รับประกัน|ส่งมอบ.*ภายใน|ภายใน\s*\d+\s*(?:\([^)]*\)\s*)?วัน|ยืนราคา|\bมอก\b|มอก\.|\bISO\b|หนังสือ(?:รับรอง|แต่งตั้ง|ยืนยัน)|ศูนย์บริการ|เครื่องใหม่|ของแท้|ค่าปรับ|ผลงาน/;

const NUMBER = '([\\d,]+(?:\\.\\d+)?)';
const EACH = new RegExp(`(?:ราคา(?:กลาง)?\\s*(?:ต่อหน่วย|หน่วยละ|เครื่องละ|ชุดละ|ตัวละ|ต่อเครื่อง|ต่อชุด)|หน่วยละ|เครื่องละ|ชุดละ|ตัวละ)\\s*(?:ไม่เกิน|:)?\\s*${NUMBER}|${NUMBER}\\s*(?:บาท\\s*)?(?:ต่อ|/)\\s*(?:เครื่อง|หน่วย|ชุด|ตัว)`);
const TOTAL = new RegExp(`(?:วงเงิน(?:งบประมาณ)?|งบประมาณ|รวม(?:เป็นเงิน|เงิน)?|เป็นเงิน(?:ทั้งสิ้น|รวม)?)(?:\\s*(?:ทั้งสิ้น|จำนวน|รวม|ไม่เกิน|:))*\\s*${NUMBER}`);
const PRICE = new RegExp(`(?:ราคา(?:กลาง)?|งบ|budget)\\s*(?:ไม่เกิน|ประมาณ|:)?\\s*${NUMBER}|(?<![\\d.,])((?:\\d{1,3}(?:,\\d{3})+|\\d{4,8})(?:\\.\\d{2})?)\\s*(?:บาท|฿|-?\\s*$)`, 'i');
const QTY = new RegExp(`จำนวน\\s*(\\d[\\d,]*)\\s*(?:\\([^)]*\\)\\s*)?(${UNITS})(?![ก-๙a-z])`, 'i');
const LOOSE_QTY = new RegExp(`(?<![\\d.,])(\\d{1,5})\\s*(${UNITS})(?![ก-๙a-z])`, 'i');
const BARE_QTY = /(?:จำนวน|qty|x)\s*:?\s*(\d{1,5})(?![\d.,])\s*$/i;

const mentionsCondition = (text) => CONDITION.test(text) && text.length > 16 && text.length < 400;

const amount = (text) => Number(String(text || '').replace(/,/g, '')) || null;

/** One line: its number or bullet, how deep the number goes ("4.1.2" is 3) and the words after it. */
function readLine(raw) {
  const text = tidyThai(String(raw).replace(/[๐-๙]/g, (digit) => digit.charCodeAt(0) - 0x0E50)).replace(/\s+/g, ' ');
  const bullet = text.match(BULLET);
  if (bullet) return { text, body: text.slice(bullet[0].length), bullet: true, depth: 0 };
  const mark = text.match(MARK);
  if (mark) {
    const body = text.slice(mark[0].length);
    const number = mark[2] || mark[5] || mark[6];
    const named = Boolean(mark[1] || mark[4]);
    const closed = Boolean(mark[3] || mark[7]) || named;
    // "15 นาที" and "2.4 GHz" at the start of a wrapped line are figures, not list numbers
    if (!NOT_A_MARK.test(body) && (closed || number.includes('.') || PRODUCT.test(body)) && !(UNIT_START.test(body) && !closed)) {
      const parts = number.split('.').map(Number);
      return { text, body, depth: parts.length, no: parts.at(-1), named };
    }
  }
  return { text, body: text, depth: 0 };
}

/** What a chat message says after the name: "โน้ตบุ๊ก 3 เครื่อง ram 16 ssd 512" asks for RAM 16 GB and SSD 512 GB. */
const HAS_FIGURES = /\b(?:i[3579]|ultra|ryzen|xeon)\b|\d+\s*(?:GB|TB|GHz|core|นิ้ว|ppm|["”])|\b(?:ram|ssd|hdd|cpu)\b/i;
const inlineSpecs = (text) => text
  .replace(/\s*(?:งบ|ราคา)[^,;/]*$/, '')
  .replace(/(\d\s*[TG]B)\s*,?\s*(ssd|hdd|nvme)\b/gi, '$2 $1')
  .split(/\s*[,;/+]\s*|\s+(?=(?:ram|ssd|hdd|cpu|จอ|แรม|ประกัน|windows|win)\b|จอ|แรม|ประกัน)/i)
  .map((part) => part.trim()
    .replace(/^(?:ram|แรม)\s*(\d+)\s*(?:GB?)?$/i, 'RAM $1 GB')
    .replace(/^(ssd|hdd)\s*(\d{3,4})\s*(?:GB?)?$/i, (_, type, size) => `${type.toUpperCase()} ${size} GB`)
    .replace(/^(ssd|hdd)\s*(\d)\s*(?:TB?)?$/i, (_, type, size) => `${type.toUpperCase()} ${size} TB`)
    .replace(/^(\d+)\s*GB?$/i, (all, size) => (Number(size) <= 128 ? `RAM ${size} GB` : all))
    .replace(/^(i[3579])\b/i, (tier) => `CPU Core ${tier.toLowerCase()}`))
  .filter((part) => part.length > 1 && !/^(?:ครับ|ค่ะ|คะ|นะ)/.test(part));

const FIRST_QTY = new RegExp(`^(\\d{1,4})\\s*(?:x|×|(${UNITS}))\\s+(?:of\\s+)?(?=[A-Za-zก-๙\\d])`, 'i');

/** The name, quantity and budget written on the line of an item. */
function readHeading(line) {
  const first = line.match(FIRST_QTY); // "10 x Dell Latitude"
  const text = first ? line.slice(first[0].length) : line;
  const qty = first ? [first[0], first[1], first[2]] : text.match(QTY) || text.match(LOOSE_QTY) || text.match(BARE_QTY);
  const each = text.match(EACH);
  const total = !each && text.match(TOTAL);
  // A table row ends with the unit price and the amount: "10 เครื่อง 28,000.00 280,000.00"
  const row = !each && !total && qty && !first && text.slice(qty.index + qty[0].length).match(/^\s*([\d,]{3,}(?:\.\d+)?)\s+([\d,]{3,}(?:\.\d+)?)\s*(?:บาท)?$/);
  const loose = !each && !total && !row && text.match(PRICE);
  const cuts = [first ? null : qty, each, total, loose].filter(Boolean).map((m) => m.index).filter((at) => at > 3);
  let name = text.slice(0, Math.min(text.length, ...cuts))
    .replace(/^.{0,90}?(?:ประสงค์|ต้องการ)(?:ที่)?จะ?\s*(?=(?:จัด)?ซื้อ|เช่า|จัดหา)/, '')
    .replace(LEAD, '')
    .replace(/\s*\*+\s*/g, ' ')
    .replace(/\s*(?:โดย|ซึ่ง)?(?:มี)?(?:รายละเอียด|คุณลักษณะ)[^)]*(?:ดังนี้|ดังต่อไปนี้)?\s*:?\s*$/, '')
    .replace(/\s*(?:ราคา(?:กลาง)?|งบ|จำนวน)?[\s:,(–-]*$/, '')
    .trim();
  // Figures written on the same line, after the quantity or after a comma
  const [head, ...listed] = name.split(/\s*,\s*/);
  const tail = [...(HAS_FIGURES.test(listed.join(' ')) ? listed : []), first || !qty ? '' : text.slice(qty.index + qty[0].length)].join(' , ');
  const extra = HAS_FIGURES.test(tail) ? inlineSpecs(tail) : [];
  if (extra.length && listed.length && HAS_FIGURES.test(listed.join(' '))) name = head;
  const count = qty ? amount(qty[1]) : null;
  const rowIsRight = row && Math.abs(amount(row[1]) * count - amount(row[2])) <= 1;
  const sum = total ? amount(total[1]) : null;
  return {
    name,
    qty: count,
    unit: qty?.[2] || '',
    price: each ? amount(each[1] || each[2]) : rowIsRight ? amount(row[1]) : sum && count ? Math.round((sum / count) * 100) / 100 : loose ? amount(loose[1] || loose[2]) : null,
    total: sum,
    extra,
  };
}

/** Lines that carry on the name of an item: "(จอแสดงภาพ…)", "จำนวน 10 เครื่อง", "ราคา 28,000 บาท". */
const CARRIES_ON = /^(?:\(|จำนวน|ราคา|แบบที่|สำหรับ|พร้อม|ชนิด|ขนาด|หน่วยละ|เครื่องละ|วงเงิน|งบ)/;

const PAGE_NUMBER = /^(?:หน้า(?:ที่)?\s*\d{1,3}(?:\s*(?:\/|จาก|ของ)\s*\d{1,3})?|-\s*\d{1,3}\s*-|\d{1,3}(?:\s*\/\s*\d{1,3})?|page \d{1,3}.{0,8})$/i;

/** `input`: text, or lines. Returns { title, budget, items: [{ name, kind, qty, unit, price, specs }], conditions }. */
export function parseTor(input) {
  const lines = (Array.isArray(input) ? input : String(input || '').split('\n')).map(readLine).filter((l) => l.text && !PAGE_NUMBER.test(l.text));
  const items = [];
  const conditions = [];
  let item = null;
  let budget = null;
  let title = '';

  const startsList = (from) => {
    const next = lines.slice(from + 1, from + 5);
    const at = next.findIndex((l) => SPEC_TITLE.test(l.body) || /^คุณลักษณะ/.test(l.body) || (beginsSpec(l.body) && !CARRIES_ON.test(l.body)));
    return at >= 0 && next.slice(0, at).every((l) => CARRIES_ON.test(l.body) || (!l.depth && !l.bullet));
  };
  const headingAt = (line, index) => {
    const { body, bullet, depth, no, named } = line;
    if (body.length > 320 || SPEC_TITLE.test(body) || STOP.test(body)) return null;
    if (SPEC_START.test(body) && !named) return null;
    const lead = LEAD.test(body);
    const found = readHeading(body);
    if (found.name.length < 3) return null;
    const kind = kindOfName(found.name);
    if (!kind && !PRODUCT.test(found.name) && !named) return null;

    const inside = item && item.specs.length > 0;
    const counted = FIRST_QTY.test(body) && kind;
    if ((inside || item?.open) && !counted) {
      if (bullet) return null;
      if (inside && depth > item.depth && !named) return null; // A requirement under the item
      if (inside && item.depth && !depth && !(found.qty && kind)) return null;
      const last = item.lastSpec;
      if (inside && depth && depth === item.depth && no !== item.no + 1 && !named) return null;
      if (inside && last?.depth === depth && last.no + 1 === no && /ไม่น้อยกว่า|ไม่ต่ำกว่า|หรือดีกว่า/.test(body) && !(found.qty && kind)) return null;
    }
    const asks = Boolean(found.qty || found.price);
    if (!(asks && (kind || depth || named || !inside)) && !(startsList(index) && (kind || named))) return null;
    if (!kind && !found.qty) return null;
    if (!asks && !PRODUCT.test(found.name)) return null;
    return { ...found, kind, depth, no, weak: lead || (!depth && !named && !bullet && /โครงการ|ประกาศ|ขอบเขต/.test(body)) };
  };

  lines.forEach((line, index) => {
    const { text, body, bullet, depth, no } = line;
    if (!title && /โครงการ|ซื้อ|จัดหา|จ้าง|เช่า/.test(body) && body.length < 220 && !SPEC_START.test(body)) title = body.replace(/^(?:ขอบเขตของงาน|ร่าง|ประกาศ|เรื่อง|terms? of reference)\s*(?:\((?:TOR|Terms? of Reference[^)]*)\))?\s*:?\s*/i, '');
    const whole = body.match(TOTAL);
    if (whole && (!item || STOP.test(body))) budget = Math.max(budget || 0, amount(whole[1])) || null;

    const heading = headingAt(line, index);
    if (heading) {
      item = { ...heading, text: body, specs: [...heading.extra], open: true };
      items.push(item);
      return;
    }
    if (STOP.test(body) && !(item && (bullet || depth > item.depth))) { item = null; if (mentionsCondition(body)) conditions.push(body); return; }
    if (!item) { if (mentionsCondition(body)) conditions.push(body); return; }

    const unfinished = /(?:รองรับ|สำหรับ|และ|หรือ|พร้อม|ของ|\()$/.test(item.text) || (!item.price && !item.qty && !beginsSpec(body) && [body, lines[index + 1]?.body].some((l) => /ราคา\s*[\d,]+\s*บาท|จำนวน\s*\d+/.test(l)));
    if (item.open && !item.specs.length && !bullet && !depth && (CARRIES_ON.test(body) || unfinished) && item.text.split('\n').length < 4) {
      item.text += `\n${body}`;
      Object.assign(item, { ...readHeading(item.text.replace(/\n/g, ' ')) });
      return;
    }
    if (SPEC_TITLE.test(body)) return;
    const own = body.replace(/^คุณลักษณะ(?:พื้นฐาน|เฉพาะ|ทั่วไป)?\s*(?:ดังนี้)?\s*:?\s*/, '');
    if (!own) return;
    const at = item.specs.length - 1;
    const above = item.specs[at];
    const deeper = depth && item.lastSpec?.depth && depth > item.lastSpec.depth;
    // Numbers under a dashed line, or dashes under a numbered one, are parts of it
    const otherMark = (bullet && item.marks === 'number') || (depth && item.marks === 'dash');
    const choice = above && (deeper || otherMark || isChoiceOf(above, own));
    // A wrapped line carries on the one above. Where every requirement has a mark, any line without one is wrapped.
    const wrapped = above && !bullet && !depth && (item.marks || !beginsSpec(own) || /(?:หรือ|และ|ที่|โดย|กว่า|ใน|การ|,|\()$/.test(above));
    if (choice) item.specs[at] = `${above}\n${bullet ? own : text}`;
    else if (wrapped) item.specs[at] = /[ก-๙]$/.test(above) && /^[ก-๙]/.test(own) ? above + own : `${above} ${own}`;
    else { item.specs.push(own); item.lastSpec = { depth, no }; if (at < 0) item.marks = bullet ? 'dash' : depth ? 'number' : ''; }
    if (/^มี.{0,3}$/.test(text)) item.specs.pop();
  });

  return { title: title.slice(0, 200), budget, items: joinRepeats(items, budget), conditions: [...new Set(conditions)].slice(0, 12) };
}

const letters = (text) => normalize(text).toLowerCase().replace(/[^\u0E01-\u0E4Ea-z0-9]/g, '');
const pairs = (text) => {
  const clean = letters(text);
  const found = new Map();
  for (let i = 0; i < clean.length - 1; i += 1) { const pair = clean.slice(i, i + 2); found.set(pair, (found.get(pair) || 0) + 1); }
  return { found, size: Math.max(0, clean.length - 1) };
};
/** How alike two texts are, 0 to 1, by the letter pairs they share. */
export function likeness(a, b) {
  const [one, two] = [pairs(a), pairs(b)];
  if (!one.size || !two.size) return 0;
  let shared = 0;
  one.found.forEach((n, pair) => { shared += Math.min(n, two.found.get(pair) || 0); });
  return (2 * shared) / (one.size + two.size);
}

/** A TOR often lists its items in a table first and describes them later: those are one item. */
function joinRepeats(found, budget) {
  const items = [];
  found.forEach((next) => {
    const same = items.find((i) => (!i.specs.length || !next.specs.length) && i.kind === next.kind && likeness(i.name, next.name) > 0.86);
    if (!same) { items.push(next); return; }
    Object.assign(same, { qty: same.qty || next.qty, unit: same.unit || next.unit, price: same.price || next.price, specs: same.specs.length ? same.specs : next.specs });
  });
  const strong = items.filter((i) => !i.weak || i.specs.length);
  return (strong.length ? strong : items).map(({ name, kind, qty, unit, price, total, specs }, _, all) => {
    const only = all.length === 1 && budget && !price;
    return { name, kind: kind || 'other', qty: qty || 1, unit: (/[a-z]/i.test(unit) ? '' : unit) || (/^(?:ชุดโปรแกรม|โปรแกรม)/.test(name) ? 'ชุด' : 'เครื่อง'), price: only ? Math.round((budget / (qty || 1)) * 100) / 100 : price ?? (total && !qty ? total : null), specs };
  });
}

// ── Against the ICT standard ─────────────────────────────────────────────────

const figures = (text) => (normalize(text).match(/\d+(?:\.\d+)?/g) || []).sort().join(' ');
const ALIKE = 0.62;

/** For each requirement: the line of the standard about the same thing, and whether the figures agree. */
function pairLines(specs, standardItem) {
  const free = new Set(standardItem.specs.keys());
  const topics = standardItem.specs.map(topicOf);
  const pick = (spec, ok) => {
    let best = null;
    free.forEach((i) => {
      if (!ok(i)) return;
      const alike = likeness(spec, standardItem.specs[i]) + (figures(spec) === figures(standardItem.specs[i]) ? 0.15 : 0);
      if (alike > (best?.alike || 0)) best = { i, alike };
    });
    return best;
  };
  const result = specs.map((spec) => {
    const best = pick(spec, () => true);
    if (!best || best.alike < ALIKE) return null;
    free.delete(best.i);
    return standardItem.specs[best.i];
  });
  // Worded differently but about the same part: "SSD 512 GB" and "หน่วยจัดเก็บข้อมูลชนิด Solid State Drive…"
  return specs.map((spec, at) => {
    const topic = topicOf(spec);
    const best = !result[at] && topic ? pick(spec, (i) => topics[i] === topic) : null;
    if (best) { free.delete(best.i); result[at] = standardItem.specs[best.i]; }
    if (!result[at]) return { status: 'extra' };
    const line = result[at];
    const short = needOf(spec, kindOfItem(standardItem)).short;
    const same = figures(spec) === figures(line) || (short && short === needOf(line, kindOfItem(standardItem)).short);
    return { status: same ? 'same' : 'changed', line };
  });
}

/** The item of the standard this TOR item was written from, or the nearest of its kind. Null when there is none. */
export function matchStandard(item, standard) {
  const sameKind = standard.items.filter((candidate) => kindOfItem(candidate) === item.kind);
  const named = sameKind.find((candidate) => letters(candidate.name) === letters(item.name));
  if (named) return named;
  const ranked = sameKind
    .map((candidate) => {
      const lines = item.specs.length > 2 && candidate.specs.length ? pairLines(item.specs, candidate) : [];
      const same = lines.filter((l) => l.status === 'same').length;
      const near = lines.filter((l) => l.status === 'changed').length;
      return { item: candidate, score: likeness(item.name, candidate.name) + (lines.length ? (2 * same + 0.5 * near) / Math.max(item.specs.length, candidate.specs.length) : 0) };
    })
    .sort((a, b) => b.score - a.score || (a.item.price || 0) - (b.item.price || 0));
  return ranked[0]?.item || null;
}

/** What a product must meet: the TOR's own lines, or the standard's when the TOR only names the product. */
export function requirementsOf(item, standardItem, standard) {
  const borrowed = item.specs.length < 2 && standardItem?.specs.length > 0;
  const specs = borrowed ? [...standardItem.specs, ...item.specs] : item.specs;
  const lines = borrowed || !standardItem ? [] : pairLines(specs, standardItem);
  return {
    name: item.name,
    kind: item.kind,
    price: item.price || standardItem?.price || null,
    priceFrom: item.price ? 'tor' : standardItem?.price ? 'standard' : null,
    borrowed,
    specs,
    needs: specs.map((spec, i) => {
      const { topic, short } = needOf(spec, item.kind);
      const standardLine = borrowed || standardItem?.specs.includes(spec);
      const unread = standardLine ? [] : unreadWords(spec, item.kind, standard, short);
      const against = lines[i]?.status === 'same' && unread.length ? { ...lines[i], status: 'changed' } : lines[i] || null;
      return { topic, short: short && [short, ...unread].join(' · '), spec, against, unread };
    }),
  };
}
