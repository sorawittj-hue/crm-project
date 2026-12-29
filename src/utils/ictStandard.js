/**
 * Reads the Thai government's price and minimum-spec standard for computer equipment ("เกณฑ์ราคากลาง ICT")
 * from the text of its PDF. Every edition so far has the same shape:
 *   1. ชื่อรายการ ราคา 270,000 บาท
 *      คุณลักษณะพื้นฐาน
 *      - ข้อกำหนด
 */

const THAI = '\\u0E00-\\u0E7F';
const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];

const GAP = /(?<=[\u0E31\u0E34-\u0E39\u0E47-\u0E4C]) (?=[\u0E01-\u0E4E])/g;
const RUNS_ON = /(?:ที่|ไม่|มี|ใช้|ให้|ทั้ง|ซึ่ง|เป็น|กว่า|นี้)$/; // Nobody types a space after these inside a phrase

/** A gap inside a word, or after a word that always runs on, is not a real space. */
const isStray = (() => {
  let words = null;
  return (before, after) => {
    if (RUNS_ON.test(before) || typeof Intl.Segmenter !== 'function') return true;
    words ||= new Intl.Segmenter('th', { granularity: 'word' });
    const left = before.replace(GAP, '').match(new RegExp(`[${THAI}]+$`))?.[0] || '';
    const right = after.replace(GAP, '').match(new RegExp(`^[${THAI}]+`))?.[0] || '';
    return ![...words.segment(left + right)].some((s) => s.index === left.length);
  };
})();

/** PDF text has stray gaps after Thai vowels and tone marks ("หรื อ", "น้ อยกว่ า"). Closes them. */
export function tidyThai(text) {
  return String(text || '')
    .replace(/[\u00A0 ]+/g, ' ')
    // eslint-disable-next-line no-misleading-character-class -- the marks are meant one by one
    .replace(/ +(?=[\u0E31\u0E33-\u0E3A\u0E45\u0E47-\u0E4E])/g, '') // A mark can never start a word
    .replace(/\u0E4D([\u0E48-\u0E4B]?)\u0E32/g, '$1\u0E33') // ํ + า is one letter
    .replace(GAP, (gap, at, all) => (isStray(all.slice(0, at), all.slice(at + 1)) ? '' : gap))
    .replace(/ดี กว่า/g, 'ดีกว่า')
    .replace(/\( +/g, '(')
    .replace(/ +\)/g, ')')
    .trim();
}

const COLUMN_GAP = 9; // Points

/** Puts the words of one PDF page back into lines, top to bottom. `items`: [{ text, x, y, width }] */
export function pageLines(items) {
  const lines = [];
  [...items].filter((i) => i.text).sort((a, b) => b.y - a.y || a.x - b.x).forEach((item) => {
    const line = lines.find((l) => Math.abs(l.y - item.y) < 3);
    if (line) line.items.push(item);
    else lines.push({ y: item.y, items: [item] });
  });
  return lines
    .map(({ items: words }) => {
      words.sort((a, b) => a.x - b.x);
      const raw = words.map((w, i) => {
        const before = words[i - 1];
        const newColumn = before?.width > 0 && w.x - before.x - before.width > COLUMN_GAP;
        return (newColumn ? ' ' : '') + w.text;
      }).join('');
      return { text: tidyThai(raw), gapAfter: /\s$/.test(raw) };
    })
    .filter((l) => l.text);
}

const isThai = (char) => new RegExp(`[${THAI}]`).test(char || '');
const join = (text, next, gap) => (text && !gap && isThai(text.at(-1)) && isThai(next[0]) ? text + next : `${text} ${next}`.trim());

const GROUPS = [
  ['software', 'ซอฟต์แวร์', /^ชุดโปรแกรม|^โปรแกรม/],
  ['service', 'บริการเช่า', /^ค่าเช่า|^ค่าบริการ/],
  ['network', 'เครือข่าย', /^อุปกรณ์กระจาย|^อุปกรณ์ค้นหาเส้นทาง|Switch|Router|Access Point/i],
  ['security', 'ความปลอดภัยเครือข่าย', /ป้องกันเครือข่าย|บุกรุก|Firewall|Intrusion|e-?Mail Security/i],
  ['log', 'จัดเก็บ Log', /Log File/i],
  ['storage', 'จัดเก็บข้อมูล', /จัดเก็บข้อมูล|\bNAS\b|\bSAN\b/i],
  ['rack', 'ตู้ Rack', /^ตู้/],
  ['server', 'เซิร์ฟเวอร์', /แม่ข่าย/],
  ['tablet', 'แท็บเล็ต', /แท็[บป]เล็ต|Tablet/i],
  ['notebook', 'โน้ตบุ๊ก', /โน้ตบุ๊ก|โน๊ตบุ๊ค|Notebook/i],
  ['desktop', 'คอมพิวเตอร์', /^เครื่องคอมพิวเตอร์/],
  ['printer', 'เครื่องพิมพ์', /^เครื่องพิมพ์/],
  ['scanner', 'สแกนเนอร์และเครื่องอ่านบัตร', /สแกนเนอร์|อ่านบัตร/],
  ['monitor', 'จอภาพ', /^จอ/],
  ['ups', 'เครื่องสำรองไฟ', /สำรองไฟ/],
];
export const ICT_GROUPS = ['server', 'desktop', 'notebook', 'tablet', 'monitor', 'printer', 'scanner', 'ups', 'network', 'security', 'storage', 'log', 'rack', 'software', 'service', 'other']
  .map((id) => [id, GROUPS.find((g) => g[0] === id)?.[1] || 'อื่น ๆ']);
export const groupOf = (name) => GROUPS.find(([, , pattern]) => pattern.test(name))?.[0] || 'other';

const PRICE = /ราคา\s*([\d,]+(?:\.\d+)?)\s*บาท\s*(ต่อ\s*[^\s(]+)?\s*(.*)$/;
const HEADING = /^(\d{1,3})\s*\.\s*(?!\d)(.+)$/;
const BULLET = /^[-–—•\u2022\uF0B7\uF02D]\s*(?=\S)/;
const FOOTER = /^ประกาศ ณ วันที่|^เกณฑ์ราคากลางและคุณลักษณะพื้นฐาน.*ฉบับ/;

const readHeading = (item) => {
  const found = item.heading.match(PRICE);
  item.name = (found ? item.heading.slice(0, found.index) : item.heading).replace(/\s*\*\s*/g, ' ').replace(/ {2,}/g, ' ').trim();
  item.price = found ? Number(found[1].replace(/,/g, '')) : null;
  item.per = found?.[2] ? found[2].replace(/\s+/g, '') : '';
  if (found?.[3]) item.priceNote = found[3].replace(/^\(|\)$/g, '');
  item.group = groupOf(item.name);
  delete item.heading;
  return item;
};

/** The choices of "อย่างใดอย่างหนึ่ง ดังนี้" sometimes have a dash of their own. They belong to the line above. */
export const isChoiceOf = (above, text) => {
  if (!above || !/อย่างใดอย่างหนึ่ง/.test(above)) return false;
  if (/หรือ$/.test(above)) return true;
  const subject = above.split('\n')[0].match(/^มี(.+?)\s*โดยมี/)?.[1];
  return Boolean(subject) && text.includes(subject.slice(-12));
};

const NOTE_TITLE = /^(แนวทางการพิจารณาเบื้องต้น|ข้อแนะนำประกอบการพิจารณา|หมายเหตุ \* ลักษณะการใช้งาน)/;

/** The advice around the items: numbered points under a few known titles. */
function readNotes(pages) {
  const notes = [];
  let note = null;
  let gap = false;
  pages.forEach((lines) => {
    if (note && !NOTE_TITLE.test(lines[1]?.text) && lines.some((l) => PRICE.test(l.text) && HEADING.test(l.text))) note = null; // The items start
    lines.forEach((line, index) => {
      if (FOOTER.test(line.text) || (index === 0 && /^\d{1,3}$/.test(line.text))) return;
      const title = line.text.match(NOTE_TITLE)?.[1];
      if (title) { note = { title: title.replace('หมายเหตุ * ', ''), points: [] }; notes.push(note); return; }
      if (!note) return;
      const point = line.text.match(HEADING);
      const last = note.points.length - 1;
      if (point && Number(point[1]) === note.points.length + 1) note.points.push(point[2]);
      else if (last >= 0) {
        const own = /^(?:-\s|\(\d+\)\s|\d+\.\d+\s|“|ลักษณะการใช้งาน$)/.test(line.text);
        note.points[last] = own ? `${note.points[last]}\n${line.text.replace(/^-\s*/, '• ')}` : join(note.points[last], line.text, gap);
      }
      gap = line.gapAfter;
    });
  });
  return notes.filter((n) => n.points.length);
}

/** `pages`: the lines of each page (see pageLines). Returns null when it is not the standard. */
export function parseIctStandard(pages) {
  const all = pages.flat();
  const text = all.map((l) => l.text).join('\n');
  const edition = text.match(/ฉบับ\s*เดือน\s*([\u0E01-\u0E4E]+)\s*(\d{4})/);
  const announced = text.match(/ประกาศ ณ วันที่\s*(\d{1,2})\s*([\u0E01-\u0E4E]+)\s*(\d{4})/);
  const month = MONTHS.indexOf(edition?.[1]) + 1;

  const items = [];
  let item = null;
  let part = 'before';
  pages.forEach((lines) => lines.forEach((line, index) => {
    if (FOOTER.test(line.text) || (index === 0 && /^\d{1,3}$/.test(line.text))) return;
    if (items.length && NOTE_TITLE.test(line.text)) part = 'after';
    if (part === 'after') return;

    const heading = line.text.match(HEADING);
    const no = Number(heading?.[1]);
    const last = items.at(-1)?.no || 0;
    if (heading && no > last && no <= last + 3) {
      // Other lists are numbered too. An item is a number with a price or its specs right after it.
      const start = all.indexOf(line);
      const rest = all.slice(start + 1, start + 4);
      const next = rest.findIndex((l) => HEADING.test(l.text));
      const ahead = [line, ...(next < 0 ? rest : rest.slice(0, next))].map((l) => l.text).join(' ');
      if (PRICE.test(ahead) || (last && no === last + 1 && /คุณลักษณะพื้นฐาน/.test(ahead))) {
        item = { no, heading: heading[2], specs: [] };
        items.push(item);
        part = PRICE.test(item.heading) ? 'item' : 'heading';
        return;
      }
    }
    if (!item) return;
    if (/^คุณลักษณะพื้นฐาน/.test(line.text)) { part = 'specs'; return; }
    if (part === 'heading' || part === 'item') {
      if (part === 'item' && !/^\(|^ต่อ/.test(line.text)) return;
      item.heading = `${item.heading} ${line.text}`;
      if (PRICE.test(item.heading)) part = 'item';
      return;
    }
    if (/^หมายเหตุ/.test(line.text)) part = 'note';
    if (part === 'note') {
      item.note = join(item.note || '', line.text.replace(/^หมายเหตุ\s*/, ''), item.gap);
      item.gap = line.gapAfter;
      return;
    }

    const at = item.specs.length - 1;
    const bullet = BULLET.test(line.text);
    const words = line.text.replace(BULLET, '');
    if (bullet && !isChoiceOf(item.specs[at], words)) item.specs.push(words);
    else if (at >= 0) {
      const startsChoice = bullet || /^\d\s*[.)]\s/.test(words);
      item.specs[at] = startsChoice ? `${item.specs[at]}\n${words}` : join(item.specs[at], words, item.gap);
    }
    item.gap = line.gapAfter;
  }));

  if (!items.length || !edition) return null;
  items.forEach((i) => { readHeading(i); delete i.gap; });
  return {
    key: month ? `${edition[2]}-${String(month).padStart(2, '0')}` : `${edition[2]}-${edition[1]}`,
    label: `${edition[1]} ${edition[2]}`,
    announced: announced ? `${Number(announced[1])} ${announced[2]} ${announced[3]}` : '',
    items,
    notes: readNotes(pages),
  };
}

/** Some programs write PDF files that lose their tone marks ("ไมนอยกวา"). Nothing can be compared with such text. */
export function hasLostMarks(standard) {
  const text = standard.items.flatMap((item) => item.specs).join('\n');
  const count = (all, phrase) => all.split(phrase).length - 1;
  return count(text, 'ไม่น้อยกว่า') < count(text.replace(/[\u0E47-\u0E4E]/g, ''), 'ไมนอยกวา') * 0.8;
}

/** What a person should look at before trusting a file that was just read. */
export function standardProblems({ items }) {
  const list = [];
  const noPrice = items.filter((i) => !(i.price > 0)).map((i) => i.no);
  const missing = Array.from({ length: items.at(-1).no }, (_, i) => i + 1).filter((n) => !items.some((i) => i.no === n));
  const noSpec = items.filter((i) => !i.specs.length && i.group !== 'software').map((i) => i.no);
  if (missing.length) list.push(`หาไม่พบ ข้อ ${missing.join(', ')}`);
  if (noPrice.length) list.push(`อ่านราคาไม่ได้ ข้อ ${noPrice.join(', ')}`);
  if (noSpec.length) list.push(`ไม่พบคุณลักษณะ ข้อ ${noSpec.join(', ')}`);
  return list;
}

const plain = (text) => String(text).replace(/[\s,]/g, '').toLowerCase();

/** What a new edition changes. Items are matched by name, since their numbers move between editions. */
export function compareStandards(before, after) {
  const old = new Map(before.items.map((i) => [plain(i.name), i]));
  const added = [];
  const changed = [];
  after.items.forEach((item) => {
    const was = old.get(plain(item.name));
    old.delete(plain(item.name));
    if (!was) { added.push(item); return; }
    const had = new Set(was.specs.map(plain));
    const has = new Set(item.specs.map(plain));
    const newSpecs = item.specs.filter((s) => !had.has(plain(s)));
    const goneSpecs = was.specs.filter((s) => !has.has(plain(s)));
    if (was.price !== item.price || newSpecs.length || goneSpecs.length) changed.push({ item, was, newSpecs, goneSpecs });
  });
  return { added, removed: [...old.values()], changed };
}
