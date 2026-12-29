/**
 * Reads the cell values of an .xlsx file. It only reads: nothing here can write a workbook.
 * Formulas give the result Excel saved with them.
 */

const PART = '(?:\\w+:)?'; // Some programs prefix every tag, e.g. <x:c>
const CELL = new RegExp(`<${PART}c\\s([^>]*?)(?:/>|>([\\s\\S]*?)</${PART}c>)`, 'g');
const VALUE = new RegExp(`<${PART}v(?:\\s[^>]*)?>([\\s\\S]*?)</${PART}v>`);
const TEXT = new RegExp(`<${PART}t(?:\\s[^>]*)?>([\\s\\S]*?)</${PART}t>`, 'g');
const SHARED = new RegExp(`<${PART}si(?:\\s[^>]*)?>([\\s\\S]*?)</${PART}si>|<${PART}si\\s*/>`, 'g');
const PHONETIC = new RegExp(`<${PART}rPh[\\s\\S]*?</${PART}rPh>`, 'g');
const SHEET = new RegExp(`<${PART}sheet\\s([^>]*?)/?>`, 'g');
const RELATION = new RegExp(`<${PART}Relationship\\s([^>]*?)/?>`, 'g');
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const fail = (code) => Object.assign(new Error(`xlsx: ${code}`), { code });
export const decode = (text) => text.replace(/&(#x?[\da-f]+|\w+);/gi, (whole, name) => {
  if (name[0] !== '#') return ENTITIES[name] ?? whole;
  return String.fromCodePoint(name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
});
const attribute = (text, name) => {
  const found = text.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*"([^"]*)"`));
  return found && decode(found[1]);
};
const plainText = (xml) => [...xml.replace(PHONETIC, '').matchAll(TEXT)].map((m) => decode(m[1])).join('');

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** A function that returns the text of one file inside the zip, or '' when it is not there. */
export function openZip(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  // A password or a company protection label turns the workbook into an encrypted container
  if (bytes.length > 8 && view.getUint32(0) === 0xd0cf11e0) throw fail('protected');

  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw fail('damaged');

  const entries = new Map();
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i -= 1) {
    if (view.getUint32(at, true) !== 0x02014b50) throw fail('damaged');
    const nameLength = view.getUint16(at + 28, true);
    entries.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)), {
      method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), offset: view.getUint32(at + 42, true),
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }

  return async (name) => {
    const entry = entries.get(name);
    if (!entry) return '';
    const start = entry.offset + 30 + view.getUint16(entry.offset + 26, true) + view.getUint16(entry.offset + 28, true);
    const packed = bytes.subarray(start, start + entry.size);
    return new TextDecoder().decode(entry.method === 0 ? packed : await inflate(packed));
  };
}

const columnIndex = (letters) => [...letters].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1;

function readRows(xml, shared) {
  const rows = [];
  for (const [, attributes, inner = ''] of xml.matchAll(CELL)) {
    const [, letters, row] = attribute(attributes, 'r')?.match(/^([A-Z]+)(\d+)$/) || [];
    const raw = inner.match(VALUE)?.[1];
    const type = attribute(attributes, 't');
    let value;
    if (type === 'inlineStr') value = plainText(inner);
    else if (raw === undefined || type === 'e') continue;
    else if (type === 's') value = shared[Number(raw)];
    else value = type === 'str' ? decode(raw) : Number(raw);
    if (row && value !== undefined && value !== '') (rows[row - 1] ||= [])[columnIndex(letters)] = value;
  }
  return rows;
}

/**
 * The sheets of a workbook as `[{ name, rows() }]`; `rows()` resolves to rows of cells, with gaps where a cell is empty.
 * Throws an error whose `code` is 'protected' or 'damaged'.
 */
export async function openWorkbook(buffer) {
  try {
    const read = openZip(buffer);
    const [workbook, relations, strings] = await Promise.all(['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/sharedStrings.xml'].map(read));
    const paths = Object.fromEntries([...relations.matchAll(RELATION)].map(([, a]) => [attribute(a, 'Id'), attribute(a, 'Target')]));
    const shared = [...strings.matchAll(SHARED)].map((m) => plainText(m[1] || ''));
    const sheets = [...workbook.matchAll(SHEET)].map(([, a]) => {
      const target = paths[attribute(a, '[\\w]+:id')] || '';
      const path = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
      return { name: attribute(a, 'name'), rows: async () => readRows(await read(path), shared) };
    });
    if (!sheets.length) throw fail('damaged');
    return sheets;
  } catch (error) {
    throw error.code ? error : fail('damaged'); // A half-written file fails in many ways
  }
}
