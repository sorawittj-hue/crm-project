import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../../lib/formatters';
import PaceLine from '../ui/PaceLine';

const Stat = ({ label, value, note, children }) => (
  <div className="min-w-0">
    <dt className="truncate text-xs text-ink-3">{label}</dt>
    <dd className="mt-0.5 text-ink">
      <span className="block truncate">
        <span className="number-display text-[22px]">{value}</span>
        {note && <span className="ml-2 text-xs tabular-nums text-ink-3">{note}</span>}
      </span>
      {children}
    </dd>
  </div>
);

/** One line of context above the board: which month, how it is going, what is open. */
export default function PipelineHeader({
  deals = [], selectedMonth, selectedYear, onMonthChange, onYearChange,
  monthlyTotal, monthlyCount, monthlyTarget, fileMonth, waitingTotal = 0, lastMonthTotal, weightedPipelineValue = 0,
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
    <section className="flex flex-wrap items-start gap-x-12 gap-y-4 pb-1" aria-label="สรุปประจำเดือน">
      <div className="flex items-center gap-0.5 self-center max-lg:w-full">
        <button type="button" onClick={() => step(-1)} aria-label="เดือนก่อน" className="icon-btn -ml-2"><ChevronLeft size={18} /></button>
        <span className="min-w-[118px] text-center text-[15px] font-medium text-ink max-md:flex-1">
          {new Date(selectedYear, selectedMonth, 1).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}
        </span>
        <button type="button" onClick={() => step(1)} aria-label="เดือนถัดไป" className="icon-btn"><ChevronRight size={18} /></button>
        {!isCurrent && (
          <button type="button" onClick={() => goTo(today)} className="rounded-md bg-brand-soft px-2.5 py-1 text-[13px] font-medium text-brand-ink hover:bg-brand">เดือนนี้</button>
        )}
      </div>

      <dl className="grid flex-1 grid-cols-2 gap-x-8 gap-y-4 max-lg:w-full max-lg:flex-none sm:grid-cols-4">
        <Stat
          label={fileMonth ? `ยอดขายจากไฟล์ เป้า ${formatCurrency(target)}` : `เทียบเป้า ${target > 0 ? formatCurrency(target) : ''}`}
          value={fileMonth ? formatCurrency(fileMonth.amount) : target > 0 ? `${progress}%` : 'ยังไม่ตั้ง'}
          note={fileMonth && target > 0 ? `${progress}%` : null}
        >
          {target > 0 && <PaceLine percent={progress} pace={isCurrent ? (today.getDate() / new Date(selectedYear, selectedMonth + 1, 0).getDate()) * 100 : null} className="mt-2 h-1 max-w-44" />}
        </Stat>
        <Stat
          label={`${fileMonth ? 'ดีลที่ปิดได้' : 'ปิดได้'} ${monthlyCount} ดีล`}
          value={formatCurrency(monthlyTotal)}
          note={waitingTotal > 0 ? <Link to="/sales" className="link">รอลงไฟล์ {formatCurrency(waitingTotal)}</Link>
            : change === null ? null : <span title="เทียบเดือนก่อน">{change > 0 && '+'}{change}%<span className="max-xl:hidden"> จากเดือนก่อน</span></span>}
        />
        <Stat label="ยังเปิดอยู่ทั้งหมด" value={formatCurrency(openValue)} note={`${open.length} ดีล`} />
        <Stat label="คิดตามโอกาสปิด" value={formatCurrency(weightedPipelineValue)} />
      </dl>
    </section>
  );
}
