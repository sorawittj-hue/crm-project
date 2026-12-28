import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Sparkles } from 'lucide-react';
import CompanyTile from '../../ui/CompanyTile';
import RowCheck from '../../ui/RowCheck';
import { useGrowingList } from '../../../hooks/useGrowingList';
import { STAGE_COLORS, STAGE_IDS, STAGE_LABELS } from '../../../lib/constants';
import { formatFullCurrency, formatThaiDate } from '../../../lib/formatters';
import { cn } from '../../../lib/utils';

const isClosed = (deal) => ['won', 'lost'].includes(deal.stage);
const closeDate = (deal) => (isClosed(deal) ? deal.actual_close_date : deal.expected_close_date) || '';

const COLUMNS = [
  { key: 'company', label: 'ดีล', sort: (a, b) => (a.company || a.title || '').localeCompare(b.company || b.title || '', 'th'), first: 'asc' },
  { key: 'stage', label: 'ขั้นตอน', sort: (a, b) => STAGE_IDS.indexOf(a.stage) - STAGE_IDS.indexOf(b.stage), first: 'desc' },
  { key: 'value', label: 'มูลค่า', sort: (a, b) => Number(a.value || 0) - Number(b.value || 0), first: 'desc', right: true },
  { key: 'probability', label: 'โอกาส', sort: (a, b) => Number(a.probability || 0) - Number(b.probability || 0), first: 'desc', right: true },
  { key: 'close', label: 'วันปิด', sort: (a, b) => (closeDate(a) || '9999').localeCompare(closeDate(b) || '9999'), first: 'asc' },
  { key: 'aging', label: 'เงียบมา', sort: (a, b) => (a.agingDays || 0) - (b.agingDays || 0), first: 'desc', right: true },
];

/** Every deal on one sheet. The stage can be changed in place. */
export default function DealTable({ deals, selectedIds, onSelect, onOpen, onMove, onDraft }) {
  const [sort, setSort] = useState({ key: 'value', dir: 'desc' });

  const rows = useMemo(() => {
    const { sort: compare } = COLUMNS.find((c) => c.key === sort.key);
    return [...deals].sort((a, b) => compare(a, b) * (sort.dir === 'asc' ? 1 : -1));
  }, [deals, sort]);

  const { shown, end } = useGrowingList(rows);

  const sortBy = (column) => setSort((s) => ({ key: column.key, dir: s.key === column.key ? (s.dir === 'asc' ? 'desc' : 'asc') : column.first }));

  if (!rows.length) return <p className="px-6 py-14 text-center text-sm text-ink-3">ไม่มีดีลที่ตรงกับตัวกรอง</p>;

  return (
    <div className="table-open">
      <table className="text-sm">
        <thead>
          <tr className="border-b border-line">
            <th className="w-10 py-2">
              <RowCheck label="เลือกดีลทั้งหมด" checked={rows.every((d) => selectedIds.includes(d.id))} onChange={(e) => onSelect(e.target.checked ? rows.map((d) => d.id) : [])} />
            </th>
            {COLUMNS.map((column) => {
              const active = sort.key === column.key;
              const Arrow = sort.dir === 'asc' ? ArrowUp : ArrowDown;
              return (
                <th key={column.key} className={cn('px-3 py-2', column.right && '!text-right')} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <button type="button" onClick={() => sortBy(column)} className={cn('inline-flex h-8 items-center gap-1 hover:text-ink', active && 'text-ink')}>
                    {column.label} {active && <Arrow size={13} />}
                  </button>
                </th>
              );
            })}
            <th className="w-12" aria-label="ร่างข้อความ" />
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {shown.map((deal) => {
            const closed = isClosed(deal);
            const overdue = !closed && (deal.urgency === 'overdue' || deal.carriedOver);
            const checked = selectedIds.includes(deal.id);
            return (
              <tr key={deal.id} onClick={() => onOpen(deal)} className={cn('cursor-pointer transition-colors', checked ? 'bg-tint' : 'hover:bg-sunken/70')}>
                <td className="py-1.5" onClick={(e) => e.stopPropagation()}>
                  <RowCheck label={`เลือก ${deal.title}`} checked={checked} onChange={() => onSelect(checked ? selectedIds.filter((id) => id !== deal.id) : [...selectedIds, deal.id])} />
                </td>
                <td className="max-w-[320px] px-3 py-3">
                  <div className="flex items-center gap-3">
                    <CompanyTile name={deal.company || deal.title} />
                    <div className="min-w-0">
                      <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(deal); }} className="-my-0.5 block max-w-full truncate py-0.5 text-left font-medium text-ink hover:underline">{deal.company || deal.title}</button>
                      {deal.company && <p className="truncate text-[13px] text-ink-3">{deal.title}</p>}
                    </div>
                  </div>
                </td>
                <td className="px-3 py-1.5" onClick={(e) => e.stopPropagation()}>
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: STAGE_COLORS[deal.stage] }} />
                    <select aria-label={`เปลี่ยนขั้นตอนของ ${deal.title}`} value={deal.stage} onChange={(e) => onMove(deal.id, e.target.value)} className="h-8 cursor-pointer rounded-md bg-transparent pr-1 text-[13px] text-ink hover:bg-sunken">
                      {STAGE_IDS.map((id) => <option key={id} value={id} className="bg-surface text-ink">{STAGE_LABELS[id]}</option>)}
                    </select>
                  </span>
                </td>
                <td className="px-3 py-1.5 text-right font-medium text-ink">{formatFullCurrency(deal.value)}</td>
                <td className="px-3 py-1.5 text-right text-ink-2">{deal.probability ?? 0}%</td>
                <td className={cn('whitespace-nowrap px-3 py-1.5', overdue ? 'text-bad' : 'text-ink-2')}>{closeDate(deal) ? formatThaiDate(closeDate(deal)) : 'ยังไม่ตั้ง'}</td>
                <td className={cn('whitespace-nowrap px-3 py-1.5 text-right', !closed && deal.agingDays > 7 ? 'text-warn' : 'text-ink-3')}>{closed ? '' : deal.agingDays ? `${deal.agingDays} วัน` : 'วันนี้'}</td>
                <td className="text-right" onClick={(e) => e.stopPropagation()}>
                  {!closed && <button type="button" className="icon-btn" aria-label={`ร่างข้อความติดตาม ${deal.title}`} title="ร่างข้อความติดตามด้วย AI" onClick={() => onDraft(deal)}><Sparkles size={15} /></button>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {end && <div ref={end} className="h-px" />}
    </div>
  );
}
