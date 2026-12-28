import { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useSheetCheck } from '../../hooks/useSheetCheck';
import { formatCurrency, formatFullCurrency } from '../../lib/formatters';
import { cn } from '../../lib/utils';
import { overdueByMonth } from '../../utils/workQueue';
import { Button } from '../ui/Button';
import CompanyTile from '../ui/CompanyTile';
import BulkDealActionsDialog from './BulkDealActionsDialog';

const OLD_DAYS = 90;
const OPEN_AT_START = 2;
const total = (deals) => deals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
const monthLabel = ({ year, month }) => new Date(year, month - 1, 1).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });

/** Every open deal past its planned close date, so old ones can be settled a month at a time. */
export default function OverdueBoard({ deals, onDealClick, onBulkDealAction, bulkProgress }) {
  const groups = useMemo(() => overdueByMonth(deals), [deals]);
  const fileMonths = useSheetCheck(new Date().getFullYear())?.months;
  const [selected, setSelected] = useState(() => new Set());
  const [folded, setFolded] = useState({});
  const [action, setAction] = useState(null);

  const all = groups.flatMap((g) => g.deals);
  const chosen = all.filter((d) => selected.has(d.id));
  const old = all.filter((d) => d.daysLate > OLD_DAYS);
  const select = (list, on) => setSelected((before) => {
    const next = new Set(before);
    list.forEach((d) => (on ? next.add(d.id) : next.delete(d.id)));
    return next;
  });

  if (!all.length) {
    return (
      <div className="card px-6 py-14 text-center">
        <p className="text-[15px] font-medium text-ink">ไม่มีดีลที่เลยวันปิดแล้ว</p>
        <p className="mt-1 text-sm text-ink-3">ตัวเลขคาดการณ์ตอนนี้ใช้ได้เต็มที่</p>
      </div>
    );
  }

  return (
    <div className={cn('space-y-4', chosen.length > 0 && 'pb-32')}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <p className="text-[15px] font-medium text-ink">เลยวันปิด {all.length} ดีล {formatFullCurrency(total(all))}</p>
          <p className="text-[13px] text-ink-3">เลือกดีลที่จบแล้วเป็นปิดได้หรือปิดไม่ได้ ที่ยังคุยอยู่ให้เลื่อนวัน</p>
        </div>
        {old.length > 0 && <Button variant="outline" size="sm" onClick={() => setSelected(new Set(old.map((d) => d.id)))}>เลือก {old.length} ดีลที่เลยเกิน {OLD_DAYS} วัน</Button>}
      </div>

      {groups.map((group, i) => {
        const label = monthLabel(group);
        const isOpen = folded[group.key] ?? i < OPEN_AT_START;
        const picked = group.deals.filter((d) => selected.has(d.id)).length;
        const file = fileMonths?.find((m) => m.year === group.year && m.month === group.month);
        return (
          <section key={group.key} className="card overflow-hidden" aria-label={label}>
            <header className="flex items-center gap-3 px-4 py-3">
              <input
                type="checkbox"
                className="h-4 w-4 shrink-0"
                aria-label={`เลือกทุกดีลของ${label}`}
                checked={picked === group.deals.length}
                ref={(el) => { if (el) el.indeterminate = picked > 0 && picked < group.deals.length; }}
                onChange={(e) => select(group.deals, e.target.checked)}
              />
              <button type="button" aria-expanded={isOpen} onClick={() => setFolded((f) => ({ ...f, [group.key]: !isOpen }))} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-ink">{label} <span className="font-normal text-ink-3">{group.deals.length} ดีล</span></span>
                  {file?.other >= 1 && <span className="block text-[13px] text-ink-3">ในไฟล์เดือนนี้มียอดที่ยังไม่มีดีล {formatCurrency(file.other)}</span>}
                </span>
                <span className="text-sm tabular-nums text-ink">{formatCurrency(total(group.deals))}</span>
                <ChevronDown size={16} className={cn('shrink-0 text-ink-3 transition-transform', isOpen && 'rotate-180')} />
              </button>
            </header>
            {isOpen && (
              <ul className="divide-y divide-line border-t border-line">
                {group.deals.map((deal) => (
                  <li key={deal.id} className={cn('flex items-center gap-3 px-4 py-2.5', selected.has(deal.id) && 'bg-tint')}>
                    <input type="checkbox" className="h-4 w-4 shrink-0" aria-label={`เลือก ${deal.title || deal.company}`} checked={selected.has(deal.id)} onChange={(e) => select([deal], e.target.checked)} />
                    <CompanyTile name={deal.company || deal.title} size="sm" className="max-sm:hidden" />
                    <button type="button" onClick={() => onDealClick(deal)} className="group min-w-0 flex-1 text-left">
                      <span className="block truncate text-sm text-ink group-hover:underline">{deal.company || deal.title}</span>
                      <span className="block truncate text-[13px] text-ink-3">{[deal.company && deal.title, `เลยมา ${deal.daysLate} วัน`].filter(Boolean).join(' · ')}</span>
                    </button>
                    <span className="text-sm font-medium tabular-nums text-ink">{formatFullCurrency(deal.value)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {chosen.length > 0 && (
        <div className="fixed bottom-20 left-1/2 z-40 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-surface px-4 py-3 text-ink shadow-pop lg:bottom-6">
          <p className="text-[13px] font-semibold">เลือก {chosen.length} ดีล <span className="font-normal tabular-nums text-ink-2">{formatCurrency(total(chosen))}</span></p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setAction('won')}>ปิดได้</Button>
            <Button size="sm" variant="outline" onClick={() => setAction('lost')}>ปิดไม่ได้</Button>
            <Button size="sm" variant="outline" onClick={() => setAction('reschedule')}>เลื่อนวัน</Button>
            <button type="button" onClick={() => setSelected(new Set())} className="px-1 text-[13px] text-ink-3 hover:text-ink">ยกเลิก</button>
          </div>
        </div>
      )}

      <BulkDealActionsDialog
        open={Boolean(action)}
        action={action}
        deals={chosen}
        progress={bulkProgress}
        onClose={() => setAction(null)}
        onConfirm={async (payload) => {
          const result = await onBulkDealAction({ deals: chosen, action, payload });
          setAction(null);
          if (result) select(result.succeeded, false); // Deals that could not be saved stay selected
        }}
      />
    </div>
  );
}
