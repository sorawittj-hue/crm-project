import { useMemo, useState } from 'react';
import { Loader2, Plus, Search } from 'lucide-react';
import { useDeals } from '../../hooks/useDeals';
import { useSettleSheet, useSheetWork } from '../../hooks/useSheetCheck';
import { formatFullCurrency, formatThaiDate } from '../../lib/formatters';
import { focusDialogItself } from '../../lib/utils';
import { dealCandidates, likelyDeals, monthName, sumValue } from '../../utils/sheetCheck';
import { toISODate } from '../../utils/workQueue';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../ui/Dialog';
import Field from '../ui/Field';

const SHOWN = 40;
const EMPTY = [];

function PickForm({ month, onClose, onAdd }) {
  const { data: deals = EMPTY } = useDeals();
  const work = useSheetWork();
  const settle = useSettleSheet();
  const amount = month.unexplained || month.other;
  const first = `${month.year}-${String(month.month).padStart(2, '0')}-01`;
  const last = [toISODate(new Date(month.year, month.month, 0)), toISODate(new Date())].sort()[0];

  const waiting = useMemo(() => work.months.flatMap((m) => m.waiting), [work]);
  const candidates = useMemo(() => dealCandidates({ deals, amount, year: month.year, month: month.month, waiting }), [deals, amount, month, waiting]);
  const [picked, setPicked] = useState(() => new Set(likelyDeals(amount, waiting, candidates).map((d) => d.id)));
  const [search, setSearch] = useState('');
  const [date, setDate] = useState(last);

  const words = search.trim().toLowerCase();
  const found = words ? candidates.filter((d) => `${d.company} ${d.title}`.toLowerCase().includes(words)) : candidates;
  const chosen = candidates.filter((d) => picked.has(d.id));
  const closing = chosen.filter((d) => d.stage !== 'won');
  const rest = amount - sumValue(chosen);
  const toggle = (id) => setPicked((before) => {
    const next = new Set(before);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const submit = (e) => {
    e.preventDefault();
    settle.mutate({ month, waiting: chosen.filter((d) => d.stage === 'won'), closing, closeDate: date }, { onSuccess: onClose });
  };

  return (
    <form onSubmit={submit}>
      <DialogTitle className="pr-8">ยอด {formatFullCurrency(amount)} เดือน{monthName(month.month)} มาจากดีลไหน</DialogTitle>
      <DialogDescription className="mt-1">เลือกได้หลายดีล ดีลที่ยังเปิดอยู่จะเปลี่ยนเป็นปิดได้ให้ด้วย</DialogDescription>

      <div className="relative mt-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" size={15} />
        <input aria-label="ค้นหาดีล" placeholder="ค้นหาชื่อหรือบริษัท" value={search} onChange={(e) => setSearch(e.target.value)} className="field h-10 pl-9" />
      </div>
      <ul className="mt-2 max-h-[38vh] divide-y divide-line overflow-y-auto overscroll-contain border-y border-line">
        {found.slice(0, SHOWN).map((deal) => (
          <li key={deal.id}>
            <label className="flex cursor-pointer items-center gap-3 px-1 py-2.5 text-sm hover:bg-sunken">
              <input type="checkbox" className="h-4 w-4 shrink-0" checked={picked.has(deal.id)} onChange={() => toggle(deal.id)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-ink">{deal.company || deal.title}</span>
                <span className="block truncate text-[13px] text-ink-3">
                  {[deal.company && deal.title, deal.stage === 'won' ? 'รอลงไฟล์' : deal.expected_close_date ? `คาดปิด ${formatThaiDate(deal.expected_close_date)}` : 'ไม่มีวันคาดปิด'].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="font-medium tabular-nums text-ink">{formatFullCurrency(deal.value)}</span>
            </label>
          </li>
        ))}
        {!found.length && <li className="px-1 py-6 text-center text-[13px] text-ink-3">ไม่พบดีลที่เปิดอยู่</li>}
      </ul>
      {found.length > SHOWN && <p className="mt-1.5 text-xs text-ink-3">แสดง {SHOWN} จาก {found.length} ดีล ค้นหาชื่อเพื่อดูที่เหลือ</p>}
      <button type="button" className="mt-3 inline-flex items-center gap-1.5 text-[13px] link" onClick={() => onAdd({ date: last, inFile: !month.unexplained, ...(month.unexplained && { value: String(amount) }) })}><Plus size={14} /> ไม่มีในรายการ เพิ่มดีลใหม่</button>

      {closing.length > 0 && <Field className="mt-4" label={`วันที่ปิดของ ${closing.length} ดีลที่ยังเปิดอยู่`} type="date" required min={first} max={last} value={date} onChange={(e) => setDate(e.target.value)} />}
      <p className="mt-4 text-sm text-ink-2" aria-live="polite">
        เลือก {chosen.length} ดีล <span className="font-medium tabular-nums text-ink">{formatFullCurrency(sumValue(chosen))}</span>
        {chosen.length > 0 && Math.abs(rest) >= 1 && (rest > 0 ? ` · ที่เหลือ ${formatFullCurrency(rest)} นับเป็นยอดอื่น` : ` · เกินยอดในไฟล์ ${formatFullCurrency(-rest)}`)}
      </p>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
        <Button type="submit" disabled={!chosen.length || settle.isPending}>{settle.isPending && <Loader2 size={15} className="animate-spin" />} ยืนยัน {chosen.length} ดีล</Button>
      </DialogFooter>
    </form>
  );
}

/** Says which deals an amount in the file stands for. `month` comes from sheetCheck, null keeps it closed. */
export default function SheetPickDialog({ month, onClose, onAdd }) {
  return (
    <Dialog open={Boolean(month)} onOpenChange={(open) => !open && onClose()} className="max-w-lg">
      <DialogContent className="p-5 md:p-6" onOpenAutoFocus={focusDialogItself}>
        {month && <PickForm key={`${month.year}-${month.month}`} month={month} onClose={onClose} onAdd={onAdd} />}
      </DialogContent>
    </Dialog>
  );
}
