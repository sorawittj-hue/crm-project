import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency } from '../../lib/formatters';
import ProgressRing from '../ui/ProgressRing';

const Stat = ({ label, value, note }) => (
  <div className="min-w-0">
    <dt className="truncate text-xs text-white/70">{label}</dt>
    <dd className="truncate text-lg font-semibold leading-snug tabular-nums">
      {value}
      {note && <span className="ml-1.5 text-xs font-normal text-white/70">{note}</span>}
    </dd>
  </div>
);

const NAV = 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-white';

/** One line of context above the board: which month, how it is going, what is open. */
export default function PipelineHeader({
  deals = [], selectedMonth, selectedYear, onMonthChange, onYearChange,
  monthlyTotal, monthlyCount, monthlyTarget, fileMonth, lastMonthTotal, weightedPipelineValue = 0,
}) {
  const today = new Date();
  const isCurrent = selectedMonth === today.getMonth() && selectedYear === today.getFullYear();
  // Real sales from the linked file say more about the target than the deals in the app
  const target = fileMonth?.target ?? monthlyTarget;
  const progress = target > 0 ? Math.round(((fileMonth?.amount ?? monthlyTotal) / target) * 100) : 0;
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
    <section className="hero flex flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 md:px-5" aria-label="สรุปประจำเดือน">
      <div className="flex items-center gap-0.5 max-md:w-full">
        <button type="button" onClick={() => step(-1)} aria-label="เดือนก่อน" className={`${NAV} -ml-2`}><ChevronLeft size={18} /></button>
        <span className="min-w-[118px] text-center text-[15px] font-semibold max-md:flex-1">
          {new Date(selectedYear, selectedMonth, 1).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}
        </span>
        <button type="button" onClick={() => step(1)} aria-label="เดือนถัดไป" className={NAV}><ChevronRight size={18} /></button>
        {!isCurrent && (
          <button type="button" onClick={() => goTo(today)} className="rounded-md bg-white/15 px-2.5 py-1 text-[13px] font-medium transition-colors hover:bg-white/25 focus-visible:outline-white">เดือนนี้</button>
        )}
      </div>

      <dl className="grid flex-1 grid-cols-2 items-center gap-x-6 gap-y-3 max-md:w-full max-md:flex-none sm:grid-cols-4">
        <Stat label={`ปิดได้ ${monthlyCount} ดีล`} value={formatCurrency(monthlyTotal)} note={change === null ? null : `${change > 0 ? '+' : ''}${change}% จากเดือนก่อน`} />
        <div className="flex min-w-0 items-center gap-3">
          <ProgressRing percent={progress} size={48} stroke={5} />
          <div className="min-w-0">
            <dt className="truncate text-xs text-white/70">{fileMonth ? 'ยอดจากไฟล์' : 'เทียบเป้า'}</dt>
            <dd className="truncate text-lg font-semibold leading-snug tabular-nums">
              {formatCurrency(fileMonth?.amount ?? target)}
              {fileMonth && <span className="ml-1.5 text-xs font-normal text-white/70 max-sm:hidden">เป้า {formatCurrency(target)}</span>}
            </dd>
          </div>
        </div>
        <Stat label="ยังเปิดอยู่ทั้งหมด" value={formatCurrency(openValue)} note={`${open.length} ดีล`} />
        <Stat label="คิดตามโอกาสปิด" value={formatCurrency(weightedPipelineValue)} />
      </dl>
    </section>
  );
}
