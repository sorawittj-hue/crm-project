import { useId, useRef, useState } from 'react';
import { Copy, Pencil, Printer } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { STATUS_TEXT, sheetColumns, sheetRows } from '../../../utils/ictCheck';
import { printElement } from '../../../utils/printElement';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';
import { STATUS, baht } from './ictText';

const SHEET_WIDTHS = [undefined, undefined, '50mm', '37mm'];
function Status({ status }) {
  const { icon: Icon, className } = STATUS[status];
  return <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-medium', status === 'fail' ? 'text-bad' : 'text-ink-2')}><Icon size={16} strokeWidth={2.4} className={className} /> {STATUS_TEXT[status]}</span>;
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

/**
 * The comparison table as it is printed and handed in with a bid.
 * `basis`: { column, project, lines, note }, what the product is compared with.
 */
export function CompareSheet({ result, title, price, basis }) {
  const columns = sheetColumns(basis.column);
  return (
    <article className="quote-sheet">
      <h1 className="qs-name">ตารางเปรียบเทียบคุณลักษณะ</h1>
      <p className="qs-pre">{[basis.project && `โครงการ: ${basis.project}`, `รายการ: ${result.item.name}`, `สินค้าที่เสนอ: ${title || '-'}`, ...(basis.lines || []), price && `ราคาที่เสนอ: ${baht(price)} บาท (รวมภาษีมูลค่าเพิ่ม)`].filter(Boolean).join('\n')}</p>
      <p className="qs-label" style={{ margin: '2mm 0 4mm' }}>{basis.note}</p>
      <table className="qs-items">
        <thead><tr>{columns.map((c, i) => <th key={c} className={i ? undefined : 'qs-no'} style={{ width: SHEET_WIDTHS[i] }}>{c}</th>)}</tr></thead>
        <tbody>{sheetRows(result).map((cells) => <tr key={cells[0]}>{cells.map((cell, i) => <td key={columns[i]} className={i ? 'qs-pre' : 'qs-no'}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </article>
  );
}

/** Every requirement next to what is offered. Any line can be corrected by hand. */
export function Comparison({ result, heading, detail, title, price, basis, fileName, onEdit, onReset }) {
  const { success, error } = useToast();
  const sheet = useRef(null);
  const { rows } = result;

  const copy = async () => {
    const columns = sheetColumns(basis.column);
    const table = sheetRows(result);
    const cells = (tag, row) => `<tr>${row.map((c) => `<${tag} style="border:1px solid #999;padding:4px 8px;vertical-align:top;text-align:left">${escape(c)}</${tag}>`).join('')}</tr>`;
    const html = `<table style="border-collapse:collapse">${cells('th', columns)}${table.map((r) => cells('td', r)).join('')}</table>`;
    const plain = [columns, ...table].map((r) => r.map((c) => c.replace(/\s+/g, ' ')).join('\t')).join('\n');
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
          <h3 className="font-semibold text-ink">{heading}</h3>
          <p className="mt-0.5 text-[13px] text-ink-3">{detail}</p>
        </div>
        {rows.length > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={copy}><Copy size={14} /> คัดลอกตาราง</Button>
            <Button variant="outline" size="sm" onClick={() => printElement(sheet.current, fileName)}><Printer size={14} /> พิมพ์ / PDF</Button>
          </div>
        )}
      </div>
      {rows.length > 0 ? (
        <>
          <div aria-hidden="true" className="mt-4 hidden gap-x-5 border-b border-line pb-2 text-[13px] text-ink-3 sm:grid sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_132px]">
            <span>ข้อกำหนดขั้นต่ำ</span><span>ที่เสนอ</span><span>ผล</span>
          </div>
          <ul className="divide-y divide-line border-b border-line">
            {rows.map((row, i) => <Row key={`${i}-${row.spec}`} row={row} onEdit={(change) => onEdit(i, { offer: row.offer, status: row.status, ...change })} onReset={() => onReset(i)} />)}
          </ul>
        </>
      ) : <p className="mt-3 text-sm text-ink-2">รายการนี้กำหนดแค่ชื่อกับราคา</p>}
      {result.item.note && <p className="mt-3 text-[13px] leading-relaxed text-ink-2">หมายเหตุ: {result.item.note}</p>}

      <div hidden><div ref={sheet}><CompareSheet result={result} title={title} price={price} basis={basis} /></div></div>
    </section>
  );
}
