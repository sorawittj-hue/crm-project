import {
  TrendingUp,
  TrendingDown,
  Target,
  Activity,
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  AlertTriangle,
  Download,
  Zap,
  Briefcase,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { motion } from 'framer-motion';
import { downloadCsv } from '../../utils/exportUtils';

const MONTHS_TH = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];

function AnimatedNumber({ value, prefix = '', suffix = '' }) {
  return (
    <motion.span
      key={value}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
      {prefix}{value}{suffix}
    </motion.span>
  );
}

export default function PipelineHeader({
  deals = [],
  selectedMonth,
  selectedYear,
  onMonthChange,
  onYearChange,
  monthlyTotal,
  monthlyCount,
  totalDeals,
  monthlyTarget,
  lastMonthTotal,
  atRiskValue,
  atRiskCount,
  weightedPipelineValue = 0,
}) {
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();

  const progress = monthlyTarget > 0 ? (monthlyTotal / monthlyTarget) * 100 : 0;
  const trend = lastMonthTotal > 0 ? ((monthlyTotal - lastMonthTotal) / lastMonthTotal) * 100 : 0;
  const isPositiveTrend = trend >= 0;
  const isCurrent = selectedMonth === currentMonth && selectedYear === currentYear;

  const activeDeals = deals.filter((d) => !['won', 'lost'].includes(d.stage));
  const activePipelineValue = activeDeals.reduce((s, d) => s + (Number(d.value) || 0), 0);

  const goPrev = () => {
    if (selectedMonth === 0) {
      onMonthChange(11);
      onYearChange(selectedYear - 1);
    } else {
      onMonthChange(selectedMonth - 1);
    }
  };

  const goNext = () => {
    if (selectedMonth === 11) {
      onMonthChange(0);
      onYearChange(selectedYear + 1);
    } else {
      onMonthChange(selectedMonth + 1);
    }
  };

  const goToday = () => {
    onMonthChange(currentMonth);
    onYearChange(currentYear);
  };

  const formatValue = (val) =>
    new Intl.NumberFormat('th-TH', {
      style: 'currency',
      currency: 'THB',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(val || 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
      {/* 1. HERO CHARCOAL CARD: Month Selector + Monthly Target Progress */}
      <div className="lg:col-span-5 rounded-[26px] bg-[#222326] text-white p-5 shadow-[0_16px_36px_-14px_rgba(24,24,26,0.28)] border border-white/10 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-[#FACC15]/10 blur-2xl pointer-events-none" />

        {/* Top row: Inline Month Switcher + Target Pill */}
        <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center bg-white/[0.08] border border-white/10 rounded-full p-0.5 gap-0.5">
            <button
              type="button"
              onClick={goPrev}
              className="w-7 h-7 rounded-full flex items-center justify-center text-white/70 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
              aria-label="เดือนก่อน"
            >
              <ChevronLeft size={14} />
            </button>
            <div className="flex items-center gap-1.5 px-2.5 select-none">
              <CalendarDays size={13} className="text-[#FACC15]" />
              <span className="text-xs font-bold tracking-wide text-white">
                {MONTHS_TH[selectedMonth]} {selectedYear + 543}
              </span>
              {isCurrent && (
                <span className="text-[9px] font-black px-1.5 py-0.5 bg-[#FACC15] text-[#18181A] rounded-full uppercase">
                  ปัจจุบัน
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={goNext}
              className="w-7 h-7 rounded-full flex items-center justify-center text-white/70 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
              aria-label="เดือนถัดไป"
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {!isCurrent && (
              <button
                type="button"
                onClick={goToday}
                className="h-7 px-2.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-[#FACC15] flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Target size={11} /> เดือนนี้
              </button>
            )}
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FACC15] text-[#18181A] text-xs font-black">
              <Zap size={11} className="fill-current" />
              <AnimatedNumber value={Math.round(progress)} suffix="% ของเป้า" />
            </span>
          </div>
        </div>

        {/* Middle row: Won Revenue vs Monthly Target */}
        <div className="relative z-10 my-3.5 flex items-baseline justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[11px] font-semibold text-white/60 uppercase tracking-wider">
              ยอดปิดได้เดือนนี้ (Won Revenue)
            </p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="number-display text-2xl md:text-3xl text-white">
                <AnimatedNumber value={formatValue(monthlyTotal)} />
              </span>
              <span className="text-xs text-white/60 font-medium">
                / เป้า {formatValue(monthlyTarget)}
              </span>
            </div>
          </div>

          <div className={cn(
            'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border',
            isPositiveTrend
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
          )}>
            {isPositiveTrend ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            <span>{trend > 0 ? '+' : ''}{trend.toFixed(1)}% MoM</span>
          </div>
        </div>

        {/* Bottom row: Progress Bar */}
        <div className="relative z-10 space-y-1.5">
          <div className="h-2 bg-white/10 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, progress)}%` }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className={cn(
                'h-full rounded-full',
                progress >= 100 ? 'bg-emerald-400' : 'bg-[#FACC15]'
              )}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-white/65 font-medium">
            <span>ปิดสำเร็จ {monthlyCount} ดีล (จากทั้งหมด {totalDeals} ดีล)</span>
            <span>
              {progress >= 100
                ? '🎉 ทะลุเป้าหมายเดือนนี้แล้ว!'
                : `ขาดอีก ${formatValue(Math.max(0, monthlyTarget - monthlyTotal))}`}
            </span>
          </div>
        </div>
      </div>

      {/* 2. RIGHT BENTO METRICS (Active Pipeline, Weighted Forecast, Health & CSV) */}
      <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Card A: Active In-Flight Pipeline */}
        <div className="rounded-[24px] bg-[#FAF9F5] dark:bg-[#1A1B1F] border border-black/[0.06] dark:border-white/[0.08] p-4 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#5C5E64] dark:text-slate-400">
              ดีลกำลังเจรจา
            </span>
            <div className="w-8 h-8 rounded-full bg-[#222326] dark:bg-[#FACC15] text-[#FACC15] dark:text-[#18181A] flex items-center justify-center shrink-0">
              <Briefcase size={14} />
            </div>
          </div>
          <div className="my-2">
            <p className="number-display text-2xl text-[#18181A] dark:text-white">
              <AnimatedNumber value={formatValue(activePipelineValue)} />
            </p>
            <p className="text-[11px] font-semibold text-[#5C5E64] dark:text-slate-400 mt-1">
              {activeDeals.length} ดีลที่กำลังเดินหน้า
            </p>
          </div>
          <div className="pt-2 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between text-[11px]">
            <span className="text-slate-400">เฉลี่ยต่อดีล</span>
            <span className="font-bold text-[#18181A] dark:text-white tabular-nums">
              {formatValue(activeDeals.length > 0 ? activePipelineValue / activeDeals.length : 0)}
            </span>
          </div>
        </div>

        {/* Card B: Weighted Pipeline Forecast */}
        <div className="rounded-[24px] bg-[#FEF9C3]/65 dark:bg-[#1D1E22] border border-[#FACC15]/50 dark:border-[#FACC15]/25 p-4 flex flex-col justify-between shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#713F12] dark:text-[#FACC15]">
              คาดการณ์ถ่วงน้ำหนัก
            </span>
            <div className="w-8 h-8 rounded-full bg-[#FACC15] text-[#18181A] flex items-center justify-center shrink-0">
              <Activity size={14} />
            </div>
          </div>
          <div className="my-2">
            <p className="number-display text-2xl text-[#18181A] dark:text-white">
              <AnimatedNumber value={formatValue(weightedPipelineValue)} />
            </p>
            <p className="text-[11px] font-semibold text-[#713F12]/80 dark:text-slate-400 mt-1">
              คำนวณตาม % โอกาสชนะจริง
            </p>
          </div>
          <div className="pt-2 border-t border-[#FACC15]/40 dark:border-white/[0.06] flex items-center justify-between text-[11px]">
            <span className="text-[#713F12]/80 dark:text-slate-400">สัดส่วนความแม่นยำ</span>
            <span className="font-bold text-[#18181A] dark:text-[#FACC15] tabular-nums">
              {activePipelineValue > 0 ? Math.round((weightedPipelineValue / activePipelineValue) * 100) : 0}%
            </span>
          </div>
        </div>

        {/* Card C: Stagnation / Risk Pulse + Export CSV */}
        <div className={cn(
          'rounded-[24px] border p-4 flex flex-col justify-between shadow-xs',
          atRiskCount > 0
            ? 'bg-rose-50/60 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-800/40'
            : 'bg-[#FAF9F5] dark:bg-[#1A1B1F] border-black/[0.06] dark:border-white/[0.08]'
        )}>
          <div className="flex items-center justify-between gap-2">
            <span className={cn(
              'text-xs font-bold',
              atRiskCount > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-[#5C5E64] dark:text-slate-400'
            )}>
              ดีลค้าง / ต้องเร่งตาม
            </span>
            <div className={cn(
              'w-8 h-8 rounded-full flex items-center justify-center shrink-0',
              atRiskCount > 0
                ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-300'
                : 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
            )}>
              {atRiskCount > 0 ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
            </div>
          </div>

          <div className="my-2">
            <p className="number-display text-2xl text-[#18181A] dark:text-white">
              {atRiskCount > 0 ? (
                <AnimatedNumber value={formatValue(atRiskValue)} />
              ) : (
                <span className="text-emerald-600 dark:text-emerald-400 text-xl font-black">คล่องตัวดีเยี่ยม</span>
              )}
            </p>
            <p className="text-[11px] font-semibold text-[#5C5E64] dark:text-slate-400 mt-1">
              {atRiskCount > 0 ? `${atRiskCount} ดีลนิ่งเกิน 7 วัน` : 'ไม่มีดีลค้างเกิน 7 วัน'}
            </p>
          </div>

          <div className="pt-2 border-t border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                const dataToExport = deals.map((d) => ({
                  'หัวข้อดีล': d.title || '',
                  'ชื่อบริษัท': d.company || '',
                  'มูลค่าดีล': d.value || 0,
                  'ขั้นตอน': d.stage || '',
                  'โอกาสสำเร็จ (%)': d.probability || 0,
                  'วันที่สร้าง': d.created_at ? new Date(d.created_at).toLocaleDateString('th-TH') : '',
                  'วันที่คาดว่าจะปิด': d.expected_close_date ? new Date(d.expected_close_date).toLocaleDateString('th-TH') : '',
                }));
                downloadCsv(dataToExport, `Deals_Export_${MONTHS_TH[selectedMonth]}_${selectedYear}`);
              }}
              className="w-full h-7 px-2.5 rounded-full bg-white dark:bg-white/[0.06] hover:bg-[#FEF9C3] dark:hover:bg-white/15 border border-black/[0.08] dark:border-white/10 text-[11px] font-bold text-[#18181A] dark:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download size={12} /> ส่งออกรายงาน CSV ({deals.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
