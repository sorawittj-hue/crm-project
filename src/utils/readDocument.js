import { pageLines, tidyThai } from './ictStandard';
import { decode, openWorkbook, openZip } from './xlsx';

export const DOCUMENT_TYPES = '.pdf,.docx,.xlsx,.txt';
const MAX_BYTES = 25 * 1024 * 1024;

const attributeOf = (tag, name) => tag.match(new RegExp(`w:${name}="([^"]*)"`))?.[1];

/** How each numbered list of a Word file writes its levels: `${list}-${level}` → 'bullet', 'decimal'... */
function listFormats(xml) {
  const levels = new Map([...xml.matchAll(/<w:abstractNum\s[^>]*w:abstractNumId="(\d+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g)]
    .map(([, id, body]) => [id, [...body.matchAll(/<w:lvl\s[^>]*w:ilvl="(\d)"[^>]*>([\s\S]*?)<\/w:lvl>/g)].map(([, level, inner]) => [level, inner.match(/<w:numFmt[^>]*w:val="(\w+)"/)?.[1]])]));
  const formats = new Map();
  [...xml.matchAll(/<w:num\s[^>]*w:numId="(\d+)"[^>]*>[\s\S]*?<w:abstractNumId[^>]*w:val="(\d+)"/g)]
    .forEach(([, list, id]) => (levels.get(id) || []).forEach(([level, format]) => formats.set(`${list}-${level}`, format)));
  return formats;
}

/** The paragraphs of a Word document in reading order. A table row with short cells becomes one line. */
export function docxLines(documentXml, numberingXml = '') {
  const formats = listFormats(numberingXml);
  const counts = new Map(); // Word stores the number of a list line nowhere, so it is counted here
  const lines = [];
  const rows = []; // Open table rows: [[cell lines]]
  let paragraph = null;

  const numberOf = ({ list, level }) => {
    if (!list || list === '0') return '';
    if (formats.get(`${list}-${level}`) === 'bullet') return '- ';
    const count = counts.get(list) || [];
    count.length = Math.min(count.length, level + 1);
    for (let i = 0; i <= level; i += 1) count[i] = (count[i] || 0) + (i === level || !count[i] ? 1 : 0);
    counts.set(list, count);
    return `${count.join('.')}. `;
  };
  const write = (text) => {
    const cells = rows.at(-1);
    if (cells) cells.at(-1)?.push(text);
    else lines.push(text);
  };

  for (const [tag, , closed, opened, text] of documentXml.matchAll(/<(\/w:(p|tr|tc)|w:(p|tr|tc)(?=[\s>])[^>]*|w:(?:tab|br|cr|numId|ilvl)(?=[\s/>])[^>]*)>|<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)) {
    if (text !== undefined) { if (paragraph) paragraph.text += decode(text); } else if (tag.endsWith('/>') && opened) continue;
    else if (opened === 'p') paragraph = { text: '', level: 0 };
    else if (opened === 'tr') rows.push([]);
    else if (opened === 'tc') rows.at(-1)?.push([]);
    else if (closed === 'p' && paragraph) {
      paragraph.text.split('\n').forEach((part, i) => part.trim() && write((i ? '' : numberOf(paragraph)) + part.trim()));
      paragraph = null;
    } else if (closed === 'tr') {
      const cells = rows.pop() || [];
      const short = cells.filter((cell) => cell.length === 1).map((cell) => cell[0]).join(' ');
      if (short) write(short);
      cells.filter((cell) => cell.length > 1).flat().forEach(write);
    } else if (paragraph && tag.startsWith('<w:numId')) paragraph.list = attributeOf(tag, 'val');
    else if (paragraph && tag.startsWith('<w:ilvl')) paragraph.level = Number(attributeOf(tag, 'val')) || 0;
    else if (paragraph && /^<w:(?:tab|br|cr)/.test(tag) && !/w:pos=/.test(tag)) paragraph.text += /^<w:tab/.test(tag) ? ' ' : '\n';
  }
  return lines;
}

const EDGE = 2; // Lines at the top and bottom of a page where headers and footers stand
/** The lines of all pages without the header and footer every page repeats. `pages`: [[text]] */
export function withoutRunningHeads(pages) {
  const place = (page, i) => (i < EDGE ? i : i >= page.length - EDGE ? i - page.length : null);
  const seen = new Map();
  const key = (page, i) => `${place(page, i)}|${page[i].replace(/\d+/g, '#')}`;
  pages.forEach((page) => page.forEach((_, i) => place(page, i) !== null && seen.set(key(page, i), (seen.get(key(page, i)) || 0) + 1)));
  return pages.flatMap((page) => page.filter((_, i) => place(page, i) === null || seen.get(key(page, i)) < Math.max(3, pages.length * 0.5)));
}

const readers = {
  pdf: async (file) => {
    const { readPdf } = await import('./readPdf');
    return withoutRunningHeads((await readPdf(file)).map((page) => pageLines(page).map((line) => line.text)));
  },
  docx: async (file) => {
    const read = openZip(await file.arrayBuffer());
    const [body, numbering] = await Promise.all([read('word/document.xml'), read('word/numbering.xml')]);
    if (!body) throw new Error('No document inside');
    return docxLines(body, numbering).map(tidyThai);
  },
  xlsx: async (file) => {
    const sheets = await openWorkbook(await file.arrayBuffer());
    const rows = (await Promise.all(sheets.map((sheet) => sheet.rows()))).flat();
    return Array.from(rows, (row) => (row || []).filter((cell) => cell !== undefined).join(' ')).flatMap((row) => row.split('\n')).map(tidyThai);
  },
  txt: async (file) => (await file.text()).split('\n').map(tidyThai),
};

/** The lines of text in a PDF, Word, Excel or text file. Read on this device; throws a readable reason when it cannot be. */
export async function readDocument(file) {
  const type = file.name.split('.').pop().toLowerCase();
  if (type === 'doc' || type === 'xls') throw new Error(`${file.name} เป็นไฟล์รุ่นเก่า เปิดแล้วบันทึกเป็น .${type}x ก่อน`);
  if (!readers[type]) throw new Error('ใช้ได้กับไฟล์ PDF, Word (.docx), Excel (.xlsx) และ .txt');
  if (file.size > MAX_BYTES) throw new Error('ไฟล์ใหญ่เกิน 25 MB');
  let lines;
  try {
    lines = (await readers[type](file)).filter(Boolean);
  } catch (error) {
    if (type === 'pdf') throw error; // Already says why
    throw new Error(`เปิด ${file.name} ไม่ได้ ไฟล์อาจเสียหรือใส่รหัสไว้`, { cause: error });
  }
  if (!lines.length) throw new Error(`ไม่พบตัวหนังสือใน ${file.name}`);
  return lines;
}
