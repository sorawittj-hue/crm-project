import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency } from '../../lib/formatters';
import { cn } from '../../lib/utils';

const Stat = ({ label, value, note, tone }) => (
  <div className="min-w-0">
    <dt className="truncate text-xs text-ink-3">{label}</dt>
    <dd className={cn('truncate text-[15px] font-semibold tabular-nums', tone || 'text-ink')}>
      {value}
      {note && <span className="ml-1.5 text-xs font-normal text-ink-3">{note}</span>}
    </dd>
  </div>
);

/** One line of context above the board: which month, how it is going, what is open. */
export default function PipelineHeader({
  deals = [], selectedMonth, selectedYear, onMonthChange, onYearChange,
  monthlyTotal, monthlyCount, monthlyTarget, lastMonthTotal, weightedPipelineValue = 0,
}) {
  const today = new Date();
  const isCurrent = selectedMonth === today.getMonth() && selectedYear === today.getFullYear();
  const progress = monthlyTarget > 0 ? Math.round((monthlyTotal / monthlyTarget) * 100) : 0;
  const isFuture = new Date(selectedYear, selectedMonth, 1) > today;
  const change = lastMonthTotal > 0 && !isFuture ? Math.round(((monthlyTotal - lastMonthTotal) / lastMonthTotal) * 100) : null;
  const open = deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost');
  const openValue = open.reduce((s, d) => s + (Number(d.value) || 0), 0);

  const goTo = (date) => {
    onMonthChange(date.getMonth());
    onYearChange(date.getFullYear());
  };
  const step = (months) => goTo(new Date(selectedYear, selectedMonth + months, 1));

  return (
    <section className="card flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3" aria-label="สรุปประจำเดือน">
      <div className="flex items-center gap-0.5 max-md:w-full">
        <button type="button" onClick={() => step(-1)} aria-label="เดือนก่อน" className="icon-btn -ml-2"><ChevronLeft size={18} /></button>
        <span className="min-w-[118px] text-center max-md:flex-1 text-sm font-semibold text-ink">
          {new Date(selectedYear, selectedMonth, 1).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}
        </span>
        <button type="button" onClick={() => step(1)} aria-label="เดือนถัดไป" className="icon-btn"><ChevronRight size={18} /></button>
        {!isCurrent && (
          <button type="button" onClick={() => goTo(today)} className="rounded-md px-2 py-1 text-[13px] font-medium text-brand hover:bg-brand-soft">เดือนนี้</button>
        )}
      </div>

      <dl className="grid flex-1 max-md:w-full max-md:flex-none grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
        <Stat label={`ปิดได้ ${monthlyCount} ดีล`} value={formatCurrency(monthlyTotal)} note={change === null ? null : `${change > 0 ? '+' : ''}${change}% จากเดือนก่อน`} />
        <div className="min-w-0">
          <dt className="truncate text-xs text-ink-3">เทียบเป้า {formatCurrency(monthlyTarget)}</dt>
          <dd className="flex items-center gap-2">
            <span className="text-[15px] font-semibold tabular-nums text-ink">{progress}%</span>
            <span className="h-1.5 max-w-28 flex-1 overflow-hidden rounded-full bg-sunken">
              <span className={cn('block h-full rounded-full', progress >= 100 ? 'bg-good-fill' : 'bg-brand')} style={{ width: `${Math.min(100, progress)}%` }} />
            </span>
          </dd>
        </div>
        <Stat label="ยังเปิดอยู่ทั้งหมด" value={formatCurrency(openValue)} note={`${open.length} ดีล`} />
        <Stat label="คิดตามโอกาสปิด" value={formatCurrency(weightedPipelineValue)} />
      </dl>
    </section>
  );
}
