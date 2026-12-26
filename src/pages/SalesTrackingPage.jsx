import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';
import { FileSpreadsheet, Pencil } from 'lucide-react';
import SafeResponsiveContainer from '../components/charts/SafeResponsiveContainer';
import { axis, niceMax } from '../components/charts/axis';
import PageHeader from '../components/layout/PageHeader';
import DailyChanges from '../components/sales/DailyChanges';
import SheetBar from '../components/sales/SheetBar';
import SheetLinkDialog from '../components/sales/SheetLinkDialog';
import { Button } from '../components/ui/Button';
import ProgressRing from '../components/ui/ProgressRing';
import { useAuth } from '../hooks/useAuth';
import { useDeals } from '../hooks/useDeals';
import { useMonthlySales, useUpsertMonthlySale } from '../hooks/useSales';
import { useSalesSheet } from '../hooks/useSalesSheet';
import { useSubscription } from '../hooks/useSubscription';
import { useMyProfile } from '../hooks/useUserProfiles';
import { useDealWorkflow } from '../hooks/useDealWorkflow';
import { useAppStore } from '../store/useAppStore';
import { formatCurrency, formatFullCurrency } from '../lib/formatters';
import { cn } from '../lib/utils';
import { sheetMonths } from '../utils/salesSheet';
import { buildYearSales } from '../utils/yearSales';

const EMPTY = [];
const SOURCES = { sheet: 'จากไฟล์', manual: 'กรอกเอง', deals: 'จากดีลที่ปิดได้' };
const sum = (list, key) => list.reduce((total, m) => total + m[key], 0);
const percent = (value, target) => (target > 0 ? Math.round((value / target) * 100) : 0);

function Meter({ value, className, onDark }) {
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full', onDark ? 'bg-white/15' : 'bg-sunken', className)}>
      <div className={cn('h-full rounded-full', onDark ? 'bg-[#4ADE94]' : value >= 100 ? 'bg-good-fill' : 'bg-brand')} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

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

export default function SalesTrackingPage() {
  const now = new Date();
  const thisYear = now.getFullYear();
  const [year, setYear] = useState(thisYear);
  const [view, setView] = useState('month');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');

  const [picking, setPicking] = useState(false);
  const [pickedWho, setWho] = useState('mine');

  const { monthlyTarget } = useAppStore();
  const { guard } = useDealWorkflow();
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();
  const { data: profile } = useMyProfile(user?.id);
  const { data: deals = EMPTY } = useDeals();
  const { data: records = EMPTY } = useMonthlySales(year);
  const upsertSale = useUpsertMonthlySale();
  const { data: sheet, rows: readings, fileName, readAt } = useSalesSheet(year);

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
  const fromFile = months.filter((m) => m.source === 'sheet');
  const notInDeals = mine ? sum(fromFile, 'amount') - sum(fromFile, 'fromDeals') : 0;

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
    <div className="space-y-4">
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
          {!sheet && !isGuestAccount && <Button variant="outline" size="sm" onClick={() => guard(() => setPicking(true))}><FileSpreadsheet size={15} /> เชื่อมไฟล์ Excel</Button>}
        </div>}
      />

      {sheet && <SheetBar fileName={fileName} readAt={readAt} year={year} person={sheet.people[sheet.me]?.name} onPick={() => guard(() => setPicking(true))} />}
      <SheetLinkDialog open={picking} onOpenChange={setPicking} onLinked={setYear} />

      <section className="hero grid gap-x-10 gap-y-5 p-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="flex items-center gap-5">
          {annualTarget > 0 && <ProgressRing percent={percent(total, annualTarget)} size={96} stroke={9} />}
          <div className="min-w-0">
          <p className="text-[13px] text-white/70">ยอดสะสมปี {year + 543}</p>
          <p className="number-display mt-0.5 text-4xl">{formatCurrency(total)}</p>
          {annualTarget > 0 ? (
            <>
              <p className="mt-1.5 text-[13px] text-white/75">
                เป้าทั้งปี {formatCurrency(annualTarget)}
                {' · '}
                <span className={ahead >= 0 ? 'font-semibold text-[#7BE8AE]' : 'font-semibold text-[#FFB9AE]'}>
                  {ahead >= 0 ? 'นำเป้า' : 'ตามหลังเป้า'} {formatCurrency(Math.abs(ahead))}
                </span>{' '}
                {year === thisYear ? 'ถึงเดือนนี้' : 'ทั้งปี'}
              </p>
            </>
          ) : (
            <p className="mt-3 text-[13px] text-white/70">ตั้งเป้ารายเดือนในหน้าตั้งค่าเพื่อเทียบกับยอดจริง</p>
          )}
          {lastYearToDate > 0 && <p className="mt-1 text-[13px] text-white/75">ช่วงเดียวกันปีก่อน {formatCurrency(lastYearToDate)} {total >= lastYearToDate ? 'เพิ่มขึ้น' : 'ลดลง'} {Math.abs(percent(total, lastYearToDate) - 100)}%</p>}
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 self-center">
          {quarters.map((q) => (
            <div key={q.label}>
              <dt className="flex justify-between text-[13px] text-white/70">
                {q.label}
                {q.target > 0 && <span className="tabular-nums">{percent(q.amount, q.target)}%</span>}
              </dt>
              <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{formatCurrency(q.amount)}</dd>
              <Meter onDark value={percent(q.amount, q.target)} className="mt-1.5" />
            </div>
          ))}
        </dl>
      </section>

      <section className="card p-5">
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
          <SafeResponsiveContainer width="100%" height="100%">
            {view === 'month' ? (
              <ComposedChart data={shown} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="short" axisLine={false} tickLine={false} tick={axis} />
                <YAxis width={56} axisLine={false} tickLine={false} tick={axis} tickCount={5} tickFormatter={formatCurrency} domain={[0, (max) => niceMax(Math.max(max, highestTarget))]} />
                <Tooltip cursor={<MonthCursor />} content={<ChartTip />} />
                <Bar dataKey="amount" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {shown.map((m) => (
                    <Cell key={m.month} fill={m.isCurrent ? 'rgb(var(--c-brand))' : 'rgb(var(--c-chart-mid))'} />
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
                <Area dataKey="cumulative" type="linear" stroke="rgb(var(--c-brand))" strokeWidth={2} fill="rgb(var(--c-brand))" fillOpacity={0.12} isAnimationActive={false} />
                {hasTarget && <Area dataKey="goal" type="linear" stroke="rgb(var(--c-ink))" strokeWidth={1} strokeDasharray="4 4" fill="none" activeDot={false} isAnimationActive={false} />}
              </AreaChart>
            )}
          </SafeResponsiveContainer>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="px-5 pb-3 pt-4">
          <h2 className="text-[15px] font-semibold text-ink">ตัวเลขรายเดือน</h2>
          <p className="text-[13px] text-ink-3">
            {!sheet ? 'คิดจากดีลที่ปิดได้ให้อัตโนมัติ แก้เองได้ถ้ามียอดที่ไม่ได้ลงเป็นดีล'
              : notInDeals >= 1 ? `มียอดในไฟล์ที่ยังไม่ได้ลงเป็นดีลในแอพ ${formatFullCurrency(notInDeals)}`
                : 'ใช้ยอดจากไฟล์ Excel'}
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[560px] text-sm">
            <thead>
              <tr className="border-y border-line">
                <th className="px-5 py-2.5">เดือน</th>
                <th className="px-3 py-2.5 !text-right">ยอด</th>
                <th className="w-1/4 px-3 py-2.5">เทียบเป้า</th>
                {compareYears && <th className="px-3 py-2.5 !text-right">ปีก่อน</th>}
                <th className="px-3 py-2.5">ที่มา</th>
                <th className="px-5 py-2.5" aria-label="แก้ไข" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {months.map((m) => {
                const future = m.month > passed;
                const differs = m.source !== 'deals' && m.fromDeals > 0 && Math.round(m.fromDeals) !== Math.round(m.amount);
                return (
                  <tr key={m.month} className={cn(future && 'text-ink-3', m.isCurrent && 'bg-brand-soft/50')}>
                    <td className="px-5 py-2.5">
                      <span className={cn(!future && 'text-ink', m.isCurrent && 'font-semibold')}>{m.full}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {editing === m.month ? (
                        <form
                          className="flex items-center justify-end gap-1.5"
                          onSubmit={(e) => {
                            e.preventDefault();
                            save(m.month, Math.max(0, Number(draft) || 0));
                          }}
                        >
                          <input
                            autoFocus
                            type="number"
                            min="0"
                            step="any"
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
                    <td className="px-3 py-2.5">
                      {!future && m.target > 0 && (
                        <span className="flex items-center gap-2">
                          <Meter value={percent(m.amount, m.target)} className="max-w-32 flex-1" />
                          <span className="w-10 text-right text-[13px] tabular-nums text-ink-2">{percent(m.amount, m.target)}%</span>
                        </span>
                      )}
                    </td>
                    {compareYears && <td className="px-3 py-2.5 text-right tabular-nums text-ink-3">{m.lastYear > 0 ? formatCurrency(m.lastYear) : '–'}</td>}
                    <td className="px-3 py-2.5 text-[13px] text-ink-3">
                      {SOURCES[m.source]}
                      {differs && m.source === 'sheet' && ` · ลงเป็นดีลแล้ว ${formatCurrency(m.fromDeals)}`}
                      {differs && m.source === 'manual' && (
                        <button type="button" onClick={() => save(m.month, m.fromDeals)} className="ml-2 text-brand hover:underline">
                          ใช้ยอดจากดีล {formatCurrency(m.fromDeals)}
                        </button>
                      )}
                    </td>
                    <td className="px-5 py-1.5 text-right">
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
    </div>
  );
}
