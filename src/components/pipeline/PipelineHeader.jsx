import { TrendingUp, TrendingDown, Target, Activity, ChevronLeft, ChevronRight, CalendarDays, AlertTriangle, Download, Zap, Briefcase } from 'lucide-react';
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
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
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

  const goPrev = () => {
    if (selectedMonth === 0) { onMonthChange(11); onYearChange(selectedYear - 1); }
    else { onMonthChange(selectedMonth - 1); }
  };
  const goNext = () => {
    if (selectedMonth === 11) { onMonthChange(0); onYearChange(selectedYear + 1); }
    else { onMonthChange(selectedMonth + 1); }
  };
  const goToday = () => { onMonthChange(currentMonth); onYearChange(currentYear); };

  const formatValue = (val) =>
    new Intl.NumberFormat('th-TH', {
      style: 'currency', currency: 'THB',
      notation: 'compact', maximumFractionDigits: 1,
    }).format(val || 0);

  return (
    <div className="nova-pipeline-header">
      {/* MONTH NAVIGATOR */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[#FAF9F5]/90 dark:bg-[#1A1B1F]/90 backdrop-blur-md border border-black/[0.08] dark:border-white/10 rounded-full p-1 shadow-2xs gap-1">
            <button
              onClick={goPrev}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#5C5E64] dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#18181A] dark:hover:text-white transition-all cursor-pointer"
              aria-label="เดือนก่อน"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="flex items-center gap-2 px-3 min-w-[190px] justify-center select-none">
              <div className="w-6 h-6 rounded-full bg-[#FEF9C3] dark:bg-[#FACC15]/15 text-[#18181A] dark:text-[#FACC15] flex items-center justify-center">
                <CalendarDays size={13} />
              </div>
              <span className="text-xs md:text-sm font-extrabold text-[#18181A] dark:text-white tracking-wide">
                {MONTHS_TH[selectedMonth]} {selectedYear + 543}
              </span>
              {isCurrent && (
                <span className="text-[10px] font-black px-2 py-0.5 bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] rounded-full">
                  ปัจจุบัน
                </span>
              )}
            </div>
            <button
              onClick={goNext}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#5C5E64] dark:text-slate-400 hover:bg-black/5 dark:hover:bg-white/10 hover:text-[#18181A] dark:hover:text-white transition-all cursor-pointer"
              aria-label="เดือนถัดไป"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {!isCurrent && (
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              onClick={goToday}
              className="h-9 px-4 rounded-full bg-[#222326] dark:bg-[#FACC15] text-white dark:text-[#18181A] hover:bg-[#111214] dark:hover:bg-[#EAB308] text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
            >
              <Target size={13} /> กลับเดือนปัจจุบัน
            </motion.button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            const dataToExport = deals.map(d => ({
              'หัวข้อดีล': d.title || '', 'ชื่อบริษัท': d.company || '',
              'มูลค่าดีล': d.value || 0, 'ขั้นตอน': d.stage || '',
              'โอกาสสำเร็จ (%)': d.probability || 0,
              'วันที่สร้าง': d.created_at ? new Date(d.created_at).toLocaleDateString('th-TH') : '',
              'วันที่คาดว่าจะปิด': d.expected_close_date ? new Date(d.expected_close_date).toLocaleDateString('th-TH') : '',
            }));
            downloadCsv(dataToExport, `Deals_Export_${MONTHS_TH[selectedMonth]}_${selectedYear}`);
          }}
          className="h-9 px-3.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.08] text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
        >
          <Download size={13} /> ส่งออก CSV
        </button>
      </div>

      <details className="rounded-[24px] border border-black/[0.06] bg-[#FAF9F5]/80 p-4 dark:border-white/[0.08] dark:bg-[#1A1B1F]/90">
        <summary className="cursor-pointer font-semibold text-[#18181A] dark:text-white">สรุปยอดขายรายเดือน</summary>
      <div className="mt-4 grid grid-cols-2 lg:grid-cols-6 gap-3.5">
        {/* Monthly Target — Hero Card */}
        <div className="col-span-2 relative overflow-hidden rounded-[22px] border border-amber-300/60 bg-gradient-to-br from-[#FEF9C3]/70 via-[#FAF9F5] to-white p-5 shadow-sm transition-shadow hover:shadow-md dark:border-[#FACC15]/20 dark:from-[#222326] dark:via-[#1D1E22] dark:to-[#1A1B1F] md:p-6">

          <div className="relative z-10 space-y-3 md:space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#FACC15] text-[#18181A] flex items-center justify-center">
                  <Zap size={15} />
                </div>
                <div>
                  <p className="text-xs text-[#18181A] dark:text-white font-semibold flex items-center gap-1">
                    ยอดขายเดือนนี้
                  </p>
                  <p className="text-xs text-[#5C5E64] dark:text-slate-400 font-medium">เป้าหมายประจำเดือน</p>
                </div>
              </div>
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#222326] text-white dark:bg-[#FACC15] dark:text-[#18181A] text-xs font-bold">
                <Target size={12} />
                <AnimatedNumber value={Math.round(progress)} suffix="%" />
              </div>
            </div>

            <div className="flex items-baseline gap-2 flex-wrap pt-1">
              <span className="number-display text-2xl md:text-3xl lg:text-4xl text-slate-950 dark:text-white">
                <AnimatedNumber value={formatValue(monthlyTotal)} />
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">จากเป้า {formatValue(monthlyTarget)}</span>
            </div>

            <div className="space-y-1.5 pt-1">
              <div className="h-2 bg-slate-200 dark:bg-white/10 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, progress)}%` }}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                  className={cn(
                    'h-full rounded-full transition-all duration-500',
                    progress >= 100 ? 'bg-emerald-500' : 'bg-[#222326] dark:bg-[#FACC15]'
                  )}
                />
              </div>
              {progress >= 100 ? (
                <p className="text-xs text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-1">
                  🎉 ปิดเป้าหมายสำเร็จแล้ว
                </p>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  เหลืออีก {formatValue(Math.max(0, monthlyTarget - monthlyTotal))} เพื่อพิชิตเป้า
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Growth MoM — KPI Emerald / Rose */}
        <div className="p-4 md:p-5 rounded-[22px] border border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-[#1D1E22] shadow-sm relative overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md">
          <div className="relative z-10 flex justify-between items-start">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              การเติบโต
            </p>
            <div className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center',
              isPositiveTrend ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300'
            )}>
              {isPositiveTrend ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            </div>
          </div>
          <div className="relative z-10 mt-3">
            <h3 className="number-display text-2xl text-slate-950 dark:text-white">
              {trend > 0 ? '+' : ''}
              <AnimatedNumber value={trend.toFixed(1)} suffix="%" />
            </h3>
            <p className="text-xs mt-1 font-medium text-slate-500 dark:text-slate-400">เทียบกับเดือนก่อน</p>
          </div>
        </div>

        {/* Won deals count — KPI Amber */}
        <div className="p-4 md:p-5 rounded-[22px] border border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-[#1D1E22] shadow-sm relative overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md">
          <div className="relative z-10 flex justify-between items-start">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">ปิดได้เดือนนี้</p>
            <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-400/10 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <Activity size={14} />
            </div>
          </div>
          <div className="relative z-10 mt-3">
            <h3 className="number-display text-2xl text-slate-950 dark:text-white">
              <AnimatedNumber value={monthlyCount} />
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1 font-sans">ดีล</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">ในระบบ {totalDeals} ดีล</p>
          </div>
        </div>

        {/* At risk — KPI Rose */}
        <div className="col-span-2 lg:col-span-1 p-4 md:p-5 rounded-[22px] border border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-[#1D1E22] shadow-sm relative overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md">
          <div className="relative z-10 flex justify-between items-start">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">ดีลค้าง/เสี่ยง</p>
            <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-400/10 text-rose-700 dark:text-rose-300 flex items-center justify-center">
              <AlertTriangle size={14} />
            </div>
          </div>
          <div className="relative z-10 mt-3">
            <h3 className="number-display text-2xl text-slate-950 dark:text-white">
              <AnimatedNumber value={formatValue(atRiskValue)} />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium flex items-center gap-1">
              {atRiskCount} ดีล (&gt;7 วัน)
            </p>
          </div>
        </div>

        {/* Weighted Pipeline */}
        <div className="col-span-2 lg:col-span-1 p-4 md:p-5 rounded-[22px] border border-black/[0.06] bg-white dark:border-white/[0.08] dark:bg-[#1D1E22] shadow-sm relative overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md">
          <div className="relative z-10 flex justify-between items-start">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">Weighted</p>
            <div className="w-8 h-8 rounded-full bg-[#FEF9C3] dark:bg-[#FACC15]/15 text-[#18181A] dark:text-[#FACC15] flex items-center justify-center">
              <Briefcase size={14} />
            </div>
          </div>
          <div className="relative z-10 mt-3">
            <h3 className="number-display text-2xl text-slate-950 dark:text-white">
              <AnimatedNumber value={formatValue(weightedPipelineValue)} />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">มูลค่าถ่วงน้ำหนัก</p>
          </div>
        </div>
      </div>
      </details>
    </div>
  );
}
