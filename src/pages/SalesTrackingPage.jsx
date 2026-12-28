import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';
import { FileSpreadsheet, Pencil } from 'lucide-react';
import SafeResponsiveContainer from '../components/charts/SafeResponsiveContainer';
import { axis, niceMax } from '../components/charts/axis';
import PageHeader from '../components/layout/PageHeader';
import DailyChanges from '../components/sales/DailyChanges';
import SheetBar from '../components/sales/SheetBar';
import SheetLinkDialog from '../components/sales/SheetLinkDialog';
import SheetPickDialog from '../components/sales/SheetPickDialog';
import SheetWork from '../components/sales/SheetWork';
import QuickWinModal from '../components/pipeline/QuickWinModal';
import { Button } from '../components/ui/Button';
import MoneyInput from '../components/ui/MoneyInput';
import PaceLine from '../components/ui/PaceLine';
import { PageSkeleton } from '../components/ui/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useDeals } from '../hooks/useDeals';
import { useMonthlySales, useUpsertMonthlySale } from '../hooks/useSales';
import { useSalesSheet } from '../hooks/useSalesSheet';
import { useSheetCheck } from '../hooks/useSheetCheck';
import { useSubscription } from '../hooks/useSubscription';
import { useMyProfile } from '../hooks/useUserProfiles';
import { useDealWorkflow } from '../hooks/useDealWorkflow';
import { useAppStore } from '../store/useAppStore';
import { formatCurrency, formatFullCurrency } from '../lib/formatters';
import { cn } from '../lib/utils';
import { sheetMonths } from '../utils/salesSheet';
import { monthName } from '../utils/sheetCheck';
import { buildYearSales } from '../utils/yearSales';

const EMPTY = [];
const SOURCES = { sheet: 'จากไฟล์', manual: 'กรอกเอง', deals: 'จากดีลที่ปิดได้' };
const sum = (list, key) => list.reduce((total, m) => total + m[key], 0);
const percent = (value, target) => (target > 0 ? Math.round((value / target) * 100) : 0);

function ChartTip({ active, payload, cumulative }) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  const goal = cumulative ? m.goal : m.target;
  const value = cumulative ? m.cumulative : m.amount;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] shadow-pop">
      <p className="text-ink-3">{cumulative ? `สะสมถึง${m.full}` : m.full}</p>
      <p className="font-semibold tabular-nums text-ink">{formatFullCurrency(value)}</p>
      {goal > 0 && <p className="text-xs text-ink-3">{percent(value, goal)}% ของเป้า</p>}
    </div>
  );
}

/** Shades the whole month under the pointer. Drawn over the bars, so it has to be see-through. */
function MonthCursor({ points, top, width, height }) {
  const band = width / 12;
  return <rect x={points[0].x - band / 2} y={top} width={band} height={height} fill="rgb(var(--c-ink))" fillOpacity={0.06} />;
}

/** Which part of a month in the file has a deal behind it. */
function FileParts({ part, onSort }) {
  return (
    <>
      ดีล {formatCurrency(part.dealTotal)}
      {part.other >= 1 && <> · <button type="button" className="link" onClick={() => onSort(part)} aria-label={`เลือกดีลของยอดอื่นเดือน${monthName(part.month)}`}>ยอดอื่น {formatCurrency(part.other)}</button></>}
      {part.other <= -1 && <span className="text-warn"> · เกินไฟล์ {formatCurrency(-part.other)}</span>}
    </>
  );
}

export default function SalesTrackingPage() {
  const now = new Date();
  const thisYear = now.getFullYear();
  const [year, setYear] = useState(thisYear);
  const [view, setView] = useState('month');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');

  const [picking, setPicking] = useState(false);
  const [sorting, setSorting] = useState(null); // The month whose other sales are being given a deal
  const [adding, setAdding] = useState(null);
  const [pickedWho, setWho] = useState('mine');

  const { monthlyTarget } = useAppStore();
  const { guard } = useDealWorkflow();
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();
  const { data: profile } = useMyProfile(user?.id);
  const { data: deals = EMPTY, isLoading: dealsLoading } = useDeals();
  const { data: records = EMPTY, isLoading: recordsLoading } = useMonthlySales(year);
  const upsertSale = useUpsertMonthlySale();
  const { data: sheet, rows: readings, fileName, readAt, settled } = useSalesSheet(year);
  // Zeroes would look like real figures
  const loading = dealsLoading || recordsLoading || !(settled || isGuestAccount);

  const check = useSheetCheck(year);

  // With the sales file linked, the page can show me, the whole team or one colleague
  const others = sheet?.everyone ? sheet.people.flatMap((p, i) => (i === sheet.me ? [] : [{ id: i, name: p.name }])) : EMPTY;
  const who = others.length && (pickedWho === 'team' || others.some((p) => p.id === pickedWho)) ? pickedWho : 'mine';
  const mine = who === 'mine';
  const ownTarget = (sheet && Number(profile?.personal_target)) || monthlyTarget;

  // Deals, typed figures and the target are my own, so they never fill gaps in somebody else's numbers
  const months = useMemo(
    () => buildYearSales({ ...(mine && { deals, records, target: ownTarget }), sheet: sheetMonths(sheet, who), year, now: new Date() }),
    [deals, records, sheet, who, mine, ownTarget, year],
  );
  const passed = year < thisYear ? 12 : now.getMonth() + 1;
  const shown = months.map((m) => (m.month > passed ? { ...m, cumulative: null } : m));
  const total = months[11].cumulative;
  const annualTarget = months[11].goal;
  const ahead = total - months[passed - 1].goal;
  const hasTarget = annualTarget > 0;
  const evenTarget = months.every((m) => m.target === months[0].target);
  const highestTarget = Math.max(...months.map((m) => m.target));
  const best = months.reduce((a, b) => (b.amount > a.amount ? b : a));
  const quarters = [0, 1, 2, 3].map((q) => {
    const part = months.slice(q * 3, q * 3 + 3);
    return { label: `ไตรมาส ${q + 1}`, amount: sum(part, 'amount'), target: sum(part, 'target') };
  });
  const compareYears = months.some((m) => m.lastYear > 0);
  const lastYearToDate = sum(months.slice(0, passed).filter((m) => m.lastYear > 0), 'lastYear');
  // How much of each month in the file has a deal behind it
  const parts = mine && check ? check.months : EMPTY;

  const sortOther = (month) => guard(() => setSorting(month));

  const save = (month, amount) =>
    guard(async () => {
      try {
        await upsertSale.mutateAsync({ year, month, amount });
        setEditing(null);
      } catch {
        // the mutation shows the reason
      }
    });

  return (
    <div className="space-y-10">
      <PageHeader
        title="ยอดขาย"
        className="mb-0"
        rightContent={<div className="flex flex-wrap items-center gap-2">
          {others.length > 0 && (
            <select
              aria-label="ยอดของใคร" value={who} className="field h-9 w-auto pr-8 text-[13px]"
              onChange={(e) => { setWho(['mine', 'team'].includes(e.target.value) ? e.target.value : Number(e.target.value)); setEditing(null); }}
            >
              <option value="mine">ของฉัน</option>
              <option value="team">ทั้งทีม</option>
              {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          <select
            aria-label="ปีที่แสดงยอดขาย"
            value={year}
            onChange={(e) => {
              setYear(Number(e.target.value));
              setEditing(null);
            }}
            className="field h-9 w-auto pr-8 text-[13px]"
          >
            {Array.from({ length: 5 }, (_, i) => thisYear - i).map((y) => (
              <option key={y} value={y}>ปี {y + 543}</option>
            ))}
          </select>
          {!sheet && !loading && !isGuestAccount && <Button variant="outline" size="sm" onClick={() => guard(() => setPicking(true))}><FileSpreadsheet size={15} /> เชื่อมไฟล์ Excel</Button>}
        </div>}
      />

      <div className="space-y-3 empty:hidden">
        {sheet && <SheetBar fileName={fileName} readAt={readAt} year={year} person={sheet.people[sheet.me]?.name} onPick={() => guard(() => setPicking(true))} />}
        {year >= thisYear - 1 && <SheetWork />}
      </div>
      <SheetLinkDialog open={picking} onOpenChange={setPicking} onLinked={setYear} />

      {loading ? <PageSkeleton shape="sales" title={false} /> : <>
      <section className="grid items-end gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="hero p-6">
          <p className="text-[13px] text-ink-2">ยอดสะสมปี {year + 543}</p>
          <p className="number-display mt-1 text-[52px] text-ink">{formatCurrency(total)}</p>
          {annualTarget > 0 ? (
            <>
              <PaceLine percent={percent(total, annualTarget)} pace={year === thisYear ? (sum(months.filter((m) => m.month <= passed), 'target') / annualTarget) * 100 : null} label="เป้าสะสมถึงเดือนนี้" className="mt-5" />
              <p className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[13px] text-ink-2">
                <span><span className="font-medium tabular-nums text-brand-ink">{percent(total, annualTarget)}%</span> ของเป้าทั้งปี {formatCurrency(annualTarget)}</span>
                <span>
                  <span className={cn('font-medium', ahead >= 0 ? 'text-good' : 'text-bad')}>{ahead >= 0 ? 'นำเป้า' : 'ตามหลังเป้า'} {formatCurrency(Math.abs(ahead))}</span>{' '}
                  {year === thisYear ? 'ถึงเดือนนี้' : 'ทั้งปี'}
                </span>
              </p>
            </>
          ) : (
            <p className="mt-3 text-[13px] text-ink-2">ตั้งเป้ารายเดือนในหน้าตั้งค่าเพื่อเทียบกับยอดจริง</p>
          )}
          {lastYearToDate > 0 && <p className="mt-1 text-[13px] text-ink-2">ช่วงเดียวกันปีก่อน {formatCurrency(lastYearToDate)} {total >= lastYearToDate ? 'เพิ่มขึ้น' : 'ลดลง'} {Math.abs(percent(total, lastYearToDate) - 100)}%</p>}
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-7 self-center sm:gap-x-10">
          {quarters.map((q) => (
            <div key={q.label}>
              <dt className="flex justify-between text-[13px] text-ink-3">
                {q.label}
                {q.target > 0 && <span className="tabular-nums">{percent(q.amount, q.target)}%</span>}
              </dt>
              <dd className="mt-1">
                <span className="number-display text-2xl text-ink">{formatCurrency(q.amount)}</span>
                <PaceLine percent={percent(q.amount, q.target)} className="mt-3 h-1" />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="section">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">{view === 'month' ? 'ยอดรายเดือน' : 'ยอดสะสม'}</h2>
            <p className="text-[13px] text-ink-3">
              {hasTarget && 'เส้นประคือเป้า'}
              {best.amount > 0 && `${hasTarget ? ' · ' : ''}เดือนที่ดีที่สุดคือ${best.full} ${formatCurrency(best.amount)}`}
            </p>
          </div>
          <div className="seg" role="group" aria-label="มุมมองกราฟ">
            <button type="button" aria-pressed={view === 'month'} onClick={() => setView('month')}>รายเดือน</button>
            <button type="button" aria-pressed={view === 'total'} onClick={() => setView('total')}>สะสม</button>
          </div>
        </div>
        <div className="h-64">
          <SafeResponsiveContainer
            label={`${view === 'month' ? 'ยอดรายเดือน' : 'ยอดสะสม'} ปี ${year + 543}`}
            table={{
              head: ['เดือน', 'ยอด', 'เป้า'],
              rows: shown.slice(0, passed).map((m) => [m.full, ...(view === 'month' ? [m.amount, m.target] : [m.cumulative, m.goal]).map(formatFullCurrency)]),
            }}
          >
            {view === 'month' ? (
              <ComposedChart data={shown} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="short" axisLine={false} tickLine={false} tick={axis} />
                <YAxis width={56} axisLine={false} tickLine={false} tick={axis} tickCount={5} tickFormatter={formatCurrency} domain={[0, (max) => niceMax(Math.max(max, highestTarget))]} />
                <Tooltip cursor={<MonthCursor />} content={<ChartTip />} />
                <Bar dataKey="amount" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {shown.map((m) => (
                    <Cell key={m.month} fill={m.isCurrent ? 'rgb(var(--c-chart))' : 'rgb(var(--c-chart-mid))'} />
                  ))}
                </Bar>
                {hasTarget && (evenTarget
                  ? <ReferenceLine y={highestTarget} stroke="rgb(var(--c-ink))" strokeDasharray="4 4" />
                  : <Line dataKey="target" type="step" stroke="rgb(var(--c-ink))" strokeWidth={1} strokeDasharray="4 4" dot={false} activeDot={false} isAnimationActive={false} />)}
              </ComposedChart>
            ) : (
              <AreaChart data={shown} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="short" axisLine={false} tickLine={false} tick={axis} />
                <YAxis width={56} axisLine={false} tickLine={false} tick={axis} tickCount={5} tickFormatter={formatCurrency} domain={[0, niceMax]} />
                <Tooltip content={<ChartTip cumulative />} />
                <Area dataKey="cumulative" type="linear" stroke="rgb(var(--c-chart))" strokeWidth={2} fill="rgb(var(--c-chart))" fillOpacity={0.12} isAnimationActive={false} />
                {hasTarget && <Area dataKey="goal" type="linear" stroke="rgb(var(--c-ink))" strokeWidth={1} strokeDasharray="4 4" fill="none" activeDot={false} isAnimationActive={false} />}
              </AreaChart>
            )}
          </SafeResponsiveContainer>
        </div>
      </section>

      <section className="section">
        <div className="pb-3">
          <h2 className="text-[15px] font-semibold text-ink">ตัวเลขรายเดือน</h2>
          <p className="text-[13px] text-ink-3">
            {!sheet ? 'คิดจากดีลที่ปิดได้ให้อัตโนมัติ แก้เองได้ถ้ามียอดที่ไม่ได้ลงเป็นดีล'
              : parts.length ? 'ใช้ยอดจากไฟล์ Excel ส่วนที่ไม่มีดีลในแอพนับเป็นยอดอื่น กดที่ยอดอื่นเพื่อเลือกดีล'
                : 'ใช้ยอดจากไฟล์ Excel'}
          </p>
        </div>
        <div className="table-open">
          <table className="text-sm sm:min-w-[560px]">
            <thead>
              <tr className="border-b border-line">
                <th className="px-3 py-3">เดือน</th>
                <th className="px-3 py-3 !text-right">ยอด</th>
                <th className="w-1/4 px-3 py-2.5">เทียบเป้า</th>
                {compareYears && <th className="px-3 py-3 !text-right max-sm:hidden">ปีก่อน</th>}
                <th className="px-3 py-3 max-sm:hidden">ที่มา</th>
                <th className="px-3 py-3" aria-label="แก้ไข" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {months.map((m) => {
                const future = m.month > passed;
                const part = m.source === 'sheet' ? parts[m.month - 1] : null;
                const differs = m.source === 'manual' && m.fromDeals > 0 && Math.round(m.fromDeals) !== Math.round(m.amount);
                return (
                  <tr key={m.month} className={cn(future && 'text-ink-3', m.isCurrent && 'bg-tint')}>
                    <td className="px-3 py-3">
                      <span className={cn(!future && 'text-ink', m.isCurrent && 'font-semibold')}>{m.full}</span>
                      {part && m.amount > 0 && <span className="block text-xs text-ink-3 sm:hidden"><FileParts part={part} onSort={sortOther} /></span>}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {editing === m.month ? (
                        <form
                          className="flex items-center justify-end gap-1.5"
                          onSubmit={(e) => {
                            e.preventDefault();
                            save(m.month, Math.max(0, Number(draft) || 0));
                          }}
                        >
                          <MoneyInput
                            autoFocus
                            aria-label={`ยอดขายเดือน${m.full}`}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => e.key === 'Escape' && setEditing(null)}
                            className="field h-9 w-36 text-right"
                          />
                          <Button type="submit" size="sm" disabled={upsertSale.isPending}>บันทึก</Button>
                          <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>ยกเลิก</Button>
                        </form>
                      ) : (
                        <span className={cn('tabular-nums', m.amount > 0 && 'font-medium text-ink')}>
                          {m.amount > 0 ? formatFullCurrency(m.amount) : '–'}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {!future && m.target > 0 && (
                        <span className="flex items-center gap-2">
                          <PaceLine percent={percent(m.amount, m.target)} className="h-1 max-w-32 flex-1" />
                          <span className="w-10 text-right text-[13px] tabular-nums text-ink-2">{percent(m.amount, m.target)}%</span>
                        </span>
                      )}
                    </td>
                    {compareYears && <td className="px-3 py-3 text-right tabular-nums text-ink-3 max-sm:hidden">{m.lastYear > 0 ? formatCurrency(m.lastYear) : '–'}</td>}
                    <td className="px-3 py-3 text-[13px] text-ink-3 max-sm:hidden">
                      {part && m.amount > 0 ? <FileParts part={part} onSort={sortOther} /> : SOURCES[m.source]}
                      {differs && (
                        <button type="button" onClick={() => save(m.month, m.fromDeals)} className="ml-2 link">
                          ใช้ยอดจากดีล {formatCurrency(m.fromDeals)}
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      {mine && m.source !== 'sheet' && !m.isCurrent && !future && editing !== m.month && (
                        <button
                          type="button"
                          aria-label={`แก้ไขยอดเดือน${m.full}`}
                          onClick={() => {
                            setEditing(m.month);
                            setDraft(String(m.amount || ''));
                          }}
                          className="icon-btn"
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {sheet && <DailyChanges rows={readings} who={who} />}
      </>}
      <SheetPickDialog month={sorting} onClose={() => setSorting(null)} onAdd={(sale) => { setSorting(null); setAdding(sale); }} />
      {adding && <QuickWinModal open initial={adding} onOpenChange={(open) => !open && setAdding(null)} />}
    </div>
  );
}
