import { useDeferredValue, useId, useMemo, useRef, useState } from 'react';
import { Check, Copy, FileText, HelpCircle, Loader2, Pencil, Printer, X } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { KIND_LABEL, SHEET_COLUMNS, STATUS_TEXT, checkItem, detectKind, kindsIn, rankItems, sheetRows } from '../../../utils/ictCheck';
import { normalize } from '../../../utils/ictFacts';
import { printElement } from '../../../utils/printElement';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';
import { NumberField, SelectField } from '../fields';

const SAMPLE = `Notebook 14" สำหรับงานสำนักงาน
Intel Core Ultra 7 155U
16GB DDR5 5600 MT/s
1TB PCIe NVMe SSD
จอ 14" WUXGA (1920 x 1200) IPS
กล้อง 5 MP
USB-C 2 ช่อง, USB-A 2 ช่อง, HDMI 2.1, RJ-45 Gigabit LAN
Wi-Fi 6E + Bluetooth 5.3
Windows 11 Pro`;
const SHOWN = 3;
const SHEET_WIDTHS = [undefined, undefined, '50mm', '37mm'];
const titleOf = (text) => text.split('\n').map((l) => l.trim()).find(Boolean)?.slice(0, 160) || '';
const baht = (n) => n.toLocaleString('th-TH');
const priceOf = (item) => (item.price ? `${baht(item.price)} บาท${item.per || ''}` : 'ไม่ระบุราคา');

const STATUS = {
  pass: { icon: Check, className: 'text-brand-ink' },
  fail: { icon: X, className: 'text-bad' },
  ask: { icon: HelpCircle, className: 'text-ink-3' },
};
function Status({ status }) {
  const { icon: Icon, className } = STATUS[status];
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium', status === 'fail' ? 'text-bad' : 'text-ink-2')}><Icon size={16} strokeWidth={2.4} className={className} /> {STATUS_TEXT[status]}</span>;
}

function summary(result, price) {
  const { rows, pass, fail, ask, overPrice, item } = result;
  const parts = [];
  if (!rows.length) parts.push('เกณฑ์ข้อนี้ไม่มีคุณลักษณะให้เทียบ');
  else if (fail) parts.push(`ไม่ผ่าน ${fail} ข้อ${fail < 3 ? `: ${rows.filter((r) => r.status === 'fail').map((r) => r.bad || r.offer).filter(Boolean).join(', ')}` : ''}`);
  else if (ask) parts.push(`ผ่าน ${pass} จาก ${rows.length} ข้อ · ต้องเช็กเอง ${ask}`);
  else parts.push(`ผ่านครบ ${rows.length} ข้อ`);
  if (overPrice) parts.push(`ราคาเกินเกณฑ์ ${baht(price - item.price)} บาท`);
  return parts.join(' · ');
}

function Row({ row, onEdit, onReset }) {
  const [editing, setEditing] = useState(false);
  const id = useId();
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-1.5 py-3.5 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_132px]">
      <p className="col-span-2 whitespace-pre-line text-sm leading-relaxed text-ink-2 sm:col-span-1">{row.spec}</p>
      <div className={cn('min-w-0 text-sm', editing && 'col-span-2 sm:col-span-1')}>
        {editing ? (
          <div className="space-y-2">
            <label htmlFor={id} className="sr-only">สเปกที่เสนอ</label>
            <input id={id} autoFocus value={row.offer} onChange={(e) => onEdit({ offer: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && setEditing(false)} placeholder="สเปกที่เสนอ" className="field" />
            <div className="seg" role="group" aria-label="ผล">
              {Object.keys(STATUS_TEXT).map((status) => (
                <button key={status} type="button" aria-pressed={row.status === status} onClick={() => onEdit({ status })}>{status === 'ask' ? 'เช็กเอง' : STATUS_TEXT[status]}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setEditing(false)}>เสร็จ</Button>
              {row.edited && <Button size="sm" variant="ghost" onClick={() => { onReset(); setEditing(false); }}>ใช้ค่าที่ระบบอ่านได้</Button>}
            </div>
          </div>
        ) : (
          <>
            <p className={cn('font-medium text-ink', !row.offer && 'font-normal text-ink-3')}>{row.offer || row.note || 'ยังไม่มีข้อมูล'}</p>
            {row.offer && row.note && <p className="mt-0.5 text-[13px] text-ink-2">{row.note}</p>}
            {row.edited ? <p className="mt-0.5 text-[13px] text-ink-3">แก้เอง</p> : row.from && <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-[13px] text-ink-3 [overflow-wrap:anywhere]" title={row.from}>{row.from}</p>}
          </>
        )}
      </div>
      <div className={cn('flex items-start gap-1 sm:justify-between', editing && 'hidden sm:flex')}>
        <span className="pt-0.5"><Status status={row.status} /></span>
        {!editing && <button type="button" className="icon-btn -mr-2 -mt-1.5 touch:-mt-2.5" aria-label="แก้ข้อนี้" onClick={() => setEditing(true)}><Pencil size={15} /></button>}
      </div>
    </li>
  );
}

const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');

function Comparison({ standard, result, title, price, onEdit, onReset }) {
  const { success, error } = useToast();
  const sheet = useRef(null);
  const { item, rows } = result;
  const table = sheetRows(result);

  const copy = async () => {
    const cells = (tag, row) => `<tr>${row.map((c) => `<${tag} style="border:1px solid #999;padding:4px 8px;vertical-align:top;text-align:left">${escape(c)}</${tag}>`).join('')}</tr>`;
    const html = `<table style="border-collapse:collapse">${cells('th', SHEET_COLUMNS)}${table.map((r) => cells('td', r)).join('')}</table>`;
    const plain = [SHEET_COLUMNS, ...table].map((r) => r.map((c) => c.replace(/\s+/g, ' ')).join('\t')).join('\n');
    try {
      if (window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) })]);
      else await navigator.clipboard.writeText(plain);
      success('คัดลอกแล้ว วางใน Word หรือ Excel ได้เลย');
    } catch {
      error('คัดลอกไม่ได้ เบราว์เซอร์ไม่อนุญาต');
    }
  };

  return (
    <section aria-label="ตารางเปรียบเทียบ" className="section">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <h3 className="font-semibold text-ink">ข้อ {item.no} {item.name}</h3>
          <p className="mt-0.5 text-[13px] text-ink-3">ราคากลาง {priceOf(item)} รวม VAT{price ? ` · เสนอ ${baht(price)} บาท` : ''}</p>
        </div>
        {rows.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={copy}><Copy size={14} /> คัดลอกตาราง</Button>
            <Button variant="outline" size="sm" onClick={() => printElement(sheet.current, `ตารางเปรียบเทียบ ข้อ ${item.no}`)}><Printer size={14} /> พิมพ์ / PDF</Button>
          </div>
        )}
      </div>
      {rows.length > 0 ? (
        <>
          <div aria-hidden="true" className="mt-4 hidden gap-x-5 border-b border-line pb-2 text-[13px] text-ink-3 sm:grid sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_132px]">
            <span>ข้อกำหนดขั้นต่ำ</span><span>ที่เสนอ</span><span>ผล</span>
          </div>
          <ul className="divide-y divide-line border-b border-line">
            {rows.map((row, i) => <Row key={`${item.no}-${row.spec}`} row={row} onEdit={(change) => onEdit(i, { offer: row.offer, status: row.status, ...change })} onReset={() => onReset(i)} />)}
          </ul>
        </>
      ) : <p className="mt-3 text-sm text-ink-2">เกณฑ์ข้อนี้กำหนดแค่ชื่อรายการกับราคา</p>}
      {item.note && <p className="mt-3 text-[13px] leading-relaxed text-ink-2">หมายเหตุ: {item.note}</p>}

      <div hidden>
        <article ref={sheet} className="quote-sheet">
          <h1 className="qs-name">ตารางเปรียบเทียบคุณลักษณะ</h1>
          <p className="qs-pre">{`รายการ: ${item.name}\nสินค้าที่เสนอ: ${title || '-'}\nราคากลาง: ${priceOf(item)} (รวมภาษีมูลค่าเพิ่ม)${price ? `\nราคาที่เสนอ: ${baht(price)} บาท (รวมภาษีมูลค่าเพิ่ม)` : ''}`}</p>
          <p className="qs-label" style={{ margin: '2mm 0 4mm' }}>อ้างอิงเกณฑ์ราคากลางและคุณลักษณะพื้นฐานการจัดหาอุปกรณ์และระบบคอมพิวเตอร์ ฉบับเดือน{standard.label} ข้อ {item.no}</p>
          <table className="qs-items">
            <thead><tr>{SHEET_COLUMNS.map((c, i) => <th key={c} className={i ? undefined : 'qs-no'} style={{ width: SHEET_WIDTHS[i] }}>{c}</th>)}</tr></thead>
            <tbody>{table.map((cells) => <tr key={cells[0]}>{cells.map((cell, i) => <td key={SHEET_COLUMNS[i]} className={i ? 'qs-pre' : 'qs-no'}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </article>
      </div>
    </section>
  );
}

/** Paste a spec or choose a datasheet, and see which items of the standard it meets. */
export default function IctCheck({ standard, product, onChange, onClear }) {
  const { error } = useToast();
  const fileInput = useRef(null);
  const textId = useId();
  const [reading, setReading] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const text = useDeferredValue(product.text);
  const price = Number(String(product.price).replace(/,/g, '')) || null;
  const kinds = useMemo(() => kindsIn(standard), [standard]);
  const guess = useMemo(() => (text.trim() ? detectKind(text) : null), [text]);
  const kind = product.kind || (kinds.some(([id]) => id === guess) ? guess : '');

  const checked = useMemo(
    () => (text.trim() && kind ? rankItems(standard, text, { kind, cpuName: product.cpu || null, price }) : null),
    [standard, text, kind, product.cpu, price],
  );
  const results = checked?.results || [];
  const best = results.find((r) => r.item.no === product.item) || results[0];
  const editsOf = (item) => product.edits[`${standard.key}-${item.no}`] || {};
  const withEdits = (result) => checkItem(result.item, checked.facts, { price, edits: editsOf(result.item) });
  const shown = best && withEdits(best);
  const listed = results.filter((r, i) => showAll || i < SHOWN || r === best);

  const setEdits = (next) => onChange({ edits: { ...product.edits, [`${standard.key}-${best.item.no}`]: next } });
  // The first line names the product. What was filled in by hand belongs to that product only.
  const write = (next) => onChange(titleOf(next) === titleOf(product.text) ? { text: next } : { text: next, cpu: '', edits: {} });
  const chooseFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setReading(true);
    try {
      const [{ readPdf }, { pageLines }] = await Promise.all([import('../../../utils/readPdf'), import('../../../utils/ictStandard')]);
      const pages = await readPdf(file);
      onChange({ text: pages.flatMap((page) => pageLines(page).map((l) => l.text)).join('\n'), cpu: '', kind: '', item: null, edits: {} });
    } catch (err) {
      error(err.message);
    }
    setReading(false);
  };

  return (
    <div className="space-y-7">
      <div className="grid gap-x-8 gap-y-5 xl:grid-cols-[minmax(0,1fr)_260px]">
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <label htmlFor={textId} className="text-[13px] font-medium text-ink-2">สเปกสินค้าที่จะเสนอ</label>
            {product.text
              ? <button type="button" className="link text-[13px]" onClick={onClear}>ล้าง</button>
              : <button type="button" className="link text-[13px]" onClick={() => onChange({ text: SAMPLE })}>ลองตัวอย่าง</button>}
          </div>
          <textarea
            id={textId} rows={9} value={product.text} onChange={(e) => write(e.target.value)}
            placeholder="วางสเปกจากใบเสนอราคา เว็บผู้ผลิต หรือ TOR ไทยหรืออังกฤษก็ได้"
            className="field h-auto resize-y py-2.5 leading-relaxed"
          />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button variant="outline" size="sm" disabled={reading} onClick={() => fileInput.current.click()}>
              {reading ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />} {reading ? 'กำลังอ่าน' : 'เลือกไฟล์ PDF'}
            </Button>
            <input ref={fileInput} type="file" accept="application/pdf,.pdf" className="hidden" onChange={chooseFile} aria-label="เลือก datasheet PDF" tabIndex={-1} />
            <p className="text-[13px] text-ink-3">อ่านในเครื่องของคุณ ไม่ส่งไฟล์ออกไปไหน</p>
          </div>
        </div>
        <div className="grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <SelectField
            label="ประเภทสินค้า" value={product.kind} onChange={(value) => { onChange({ kind: value, item: null }); setShowAll(false); }}
            options={[['', guess && kind && !product.kind ? `${KIND_LABEL[guess]} (ระบบเดาให้)` : 'ให้ระบบดูจากสเปก'], ...kinds]}
          />
          <NumberField label="ราคาที่จะเสนอ รวม VAT" unit="บาท" money value={product.price} onChange={(value) => onChange({ price: value })} />
          {checked?.facts.cpus.length > 1 && (
            <SelectField label="CPU ของรุ่นที่เสนอ" value={checked.facts.cpu.name} onChange={(value) => onChange({ cpu: value })} options={checked.facts.cpus.map((c) => [c.name, c.name])} />
          )}
        </div>
      </div>

      {normalize(text).trim() && !kind && <p role="status" className="text-sm text-ink-2">ยังดูไม่ออกว่าเป็นสินค้าประเภทไหน เลือกประเภทสินค้าก่อน</p>}

      {best && (
        <>
          <section aria-label="รายการในเกณฑ์" aria-live="polite">
            <h3 className="mb-2 text-[13px] font-medium text-ink-2">เทียบกับเกณฑ์ {KIND_LABEL[kind]} {results.length} รายการ เรียงจากที่ตรงที่สุด</h3>
            <ul className="space-y-1">
              {listed.map((result) => {
                const active = result === best;
                const now = withEdits(result);
                const { icon: Icon, className } = STATUS[now.fail || now.overPrice ? 'fail' : now.status];
                return (
                  <li key={result.item.no}>
                    <button type="button" aria-pressed={active} onClick={() => onChange({ item: result.item.no })} className={cn('flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors', active ? 'bg-brand-soft' : 'hover:bg-sunken')}>
                      <Icon size={18} strokeWidth={2.4} className={cn('mt-0.5 shrink-0', className)} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-ink">ข้อ {result.item.no} {result.item.name}</span>
                        <span className="mt-0.5 block text-[13px] text-ink-2">{summary(now, price)}</span>
                      </span>
                      <span className="shrink-0 text-sm tabular-nums text-ink-2">{result.item.price ? baht(result.item.price) : '-'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {results.length > SHOWN && (
              <Button variant="ghost" size="sm" className="mt-1" onClick={() => setShowAll(!showAll)}>{showAll ? 'ย่อรายการ' : `ดูอีก ${results.length - SHOWN} รายการ`}</Button>
            )}
          </section>
          <Comparison
            standard={standard} result={shown} price={price} title={titleOf(product.text)}
            onEdit={(i, change) => setEdits({ ...editsOf(best.item), [i]: change })}
            onReset={(i) => setEdits(Object.fromEntries(Object.entries(editsOf(best.item)).filter(([key]) => Number(key) !== i)))}
          />
          <p className="text-xs leading-relaxed text-ink-3">ระบบอ่านจากข้อความที่ให้มา และใช้ข้อมูลผู้ผลิตเมื่อบอกแค่รุ่น CPU ตรวจกับเอกสารผู้ผลิตอีกครั้งก่อนยื่นเสนอราคา</p>
        </>
      )}
    </div>
  );
}
