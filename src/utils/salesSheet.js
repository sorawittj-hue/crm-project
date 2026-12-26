import { STAGE_IDS } from '../lib/constants';
import { toLocalDay } from './workQueue';
import { openWorkbook } from './xlsx';

/**
 * The team's sales workbook. Its data sheet has one row per month, found by its headings:
 * "ปี", "เดือนที่", "ยอด <name>" and "Target <name>" for every person, and "Last Year Sales".
 */

const SALES = /^ยอด\s+(?=\S)/;
const TARGET = /^Target\s+(?=\S)/;
const number = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const text = (value) => (typeof value === 'string' ? value.trim() : '');
const add = (values) => {
  const filled = values.filter((v) => v !== null && v !== undefined);
  return filled.length ? filled.reduce((a, b) => a + b, 0) : null;
};

function readFigures(rows) {
  const at = rows.findIndex((row) => row && row.some((c) => text(c) === 'เดือนที่') && row.some((c) => SALES.test(text(c))));
  if (at < 0) return null;
  const header = Array.from(rows[at], text);
  const [yearColumn, monthColumn, lastYearColumn] = ['ปี', 'เดือนที่', 'Last Year Sales'].map((name) => header.indexOf(name));
  const columns = (pattern) => header.flatMap((name, i) => (pattern.test(name) ? [i] : []));
  const targets = columns(TARGET);

  const months = [];
  let year = null;
  for (const row of rows.slice(at + 1)) {
    const month = row?.[monthColumn];
    if (!Number.isInteger(month) || month < 1 || month > 12) break;
    months[month - 1] = row;
    year ??= number(row[yearColumn]);
  }
  if (year > 2400) year -= 543; // พ.ศ.
  if (!months.length || !Number.isInteger(year) || year < 2000) return null;

  const pick = (column) => Array.from({ length: 12 }, (_, i) => number(months[i]?.[column]));
  return {
    year,
    people: columns(SALES).map((column, i) => ({ name: header[column].replace(SALES, ''), sales: pick(column), targets: pick(targets[i]) })),
    lastYear: pick(lastYearColumn),
  };
}

/**
 * `{ year, people: [{ name, sales, targets }], lastYear }`, each list with twelve months and null where the cell is empty.
 * Throws an error whose `code` is 'protected', 'damaged' or 'layout'.
 */
export async function readSalesWorkbook(buffer) {
  for (const sheet of await openWorkbook(buffer)) {
    const figures = readFigures(await sheet.rows());
    if (figures) return figures;
  }
  throw Object.assign(new Error('No sheet has the expected headings'), { code: 'layout' });
}

/** What gets saved: everyone for an admin, only the person's own column for anybody else. */
export function keepForAccount(figures, { me, everyone, useTargets }) {
  const person = figures.people[me];
  if (!person) throw Object.assign(new Error('The chosen person is no longer in the file'), { code: 'person' });
  return everyone
    ? { ...figures, me, everyone, useTargets }
    : { year: figures.year, people: [person], me: 0, everyone, useTargets };
}

/** Twelve months of `{ amount, target, lastYear }` for 'mine', 'team' or a person's position. Null means not in the file. */
export function sheetMonths(data, who) {
  if (!data || (who === 'team' && !data.everyone)) return null;
  const people = who === 'team' ? data.people : [data.people[who === 'mine' ? data.me : who]];
  if (!people[0]) return null;
  const withTargets = who !== 'mine' || data.useTargets;
  return Array.from({ length: 12 }, (_, i) => ({
    amount: add(people.map((p) => p.sales[i])),
    target: withTargets ? add(people.map((p) => p.targets[i])) : null,
    lastYear: who === 'team' ? data.lastYear?.[i] ?? null : null,
  }));
}

/** Which person in the file has the figures this account already knows. */
export function guessPerson(people, known, name = '') {
  const matches = people.map((p) => p.sales.filter((amount, i) => amount > 0 && Math.round(amount) === Math.round(known[i])).length);
  const best = Math.max(...matches);
  if (best > 0) return matches.indexOf(best);
  const wanted = name.trim().toLowerCase();
  return Math.max(0, people.findIndex((p) => wanted && p.name.trim().toLowerCase() === wanted));
}

/** What changed between one reading day and the next, newest first. `rows` holds one saved reading per day. */
export function dailyChanges(rows, who) {
  const days = [...rows].sort((a, b) => a.day.localeCompare(b.day)).map((row) => ({ day: row.day, months: sheetMonths(row.data, who) }));
  return days.flatMap(({ day, months }, i) => {
    const before = days[i - 1]?.months;
    if (!before || !months) return [];
    const changes = months.flatMap((m, index) => {
      const delta = (m.amount || 0) - (before[index].amount || 0);
      return Math.abs(delta) >= 1 ? [{ month: index + 1, delta }] : [];
    });
    return changes.length ? [{ day, changes }] : [];
  }).reverse();
}

const cell = (value) => {
  const flat = String(value ?? '').replace(/\s+/g, ' ').trim();
  return /^[=+\-@]/.test(flat) ? ` ${flat}` : flat; // Never paste as a formula
};
// Excel's own day number, so the paste does not depend on the date format of the computer
const excelDay = (value) => {
  const date = toLocalDay(value);
  return date ? Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(1899, 11, 30)) / 86_400_000) : '';
};
const SHEET_STAGES = ['1-Lead', '2-Qualified', '3-Proposal', '4-Negotiation', '5-Won', '6-Lost'];

/**
 * Open deals as two blocks to paste into the workbook's Pipeline sheet: columns B to G and J to L.
 * The columns between them are formulas and must not be pasted over.
 */
export function pipelineBlocks(deals, activities, person) {
  const next = new Map();
  for (const task of activities) {
    if (!task.deal_id || !task.scheduled_at || task.completed_at) continue;
    const known = next.get(task.deal_id);
    if (!known || new Date(task.scheduled_at) < new Date(known.scheduled_at)) next.set(task.deal_id, task);
  }
  const open = deals
    .filter((d) => d.stage !== 'won' && d.stage !== 'lost')
    .sort((a, b) => (a.expected_close_date || '9999').localeCompare(b.expected_close_date || '9999'));
  const lines = (columns) => open.map((d) => columns(d).join('\t')).join('\r\n');
  return {
    count: open.length,
    main: lines((d) => [excelDay(d.created_at), cell(person), cell(d.company || d.title), cell(d.title), Number(d.value) || 0, SHEET_STAGES[STAGE_IDS.indexOf(d.stage)]]),
    plan: lines((d) => [excelDay(d.expected_close_date), cell(d.next_step || next.get(d.id)?.title), excelDay(next.get(d.id)?.scheduled_at)]),
  };
}
