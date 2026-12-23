import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts';
import { Pencil } from 'lucide-react';
import SafeResponsiveContainer from '../components/charts/SafeResponsiveContainer';
import { axis, niceMax } from '../components/charts/axis';
import PageHeader from '../components/layout/PageHeader';
import { Button } from '../components/ui/Button';
import ProgressRing from '../components/ui/ProgressRing';
import { useDeals } from '../hooks/useDeals';
import { useMonthlySales, useUpsertMonthlySale } from '../hooks/useSales';
import { useDealWorkflow } from '../hooks/useDealWorkflow';
import { useAppStore } from '../store/useAppStore';
import { formatCurrency, formatFullCurrency } from '../lib/formatters';
import { cn } from '../lib/utils';
import { buildYearSales } from '../utils/yearSales';

const percent = (value, target) => (target > 0 ? Math.round((value / target) * 100) : 0);

function Meter({ value, className, onDark }) {
  return (
    <div className={cn('h-1.5 overflow-hidden rounded-full', onDark ? 'bg-white/15' : 'bg-sunken', className)}>
      <div className={cn('h-full rounded-full', onDark ? 'bg-[#4ADE94]' : value >= 100 ? 'bg-good-fill' : 'bg-brand')} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

function ChartTip({ active, payload, target, cumulative }) {
  if (!active || !payload?.length) return null;
  const m = payload[0].payload;
  const goal = cumulative ? target * m.month : target;
  const value = cumulative ? m.cumulative : m.amount;
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] shadow-pop">
      <p className="text-ink-3">{cumulative ? `สะสมถึง${m.full}` : m.full}</p>
      <p className="font-semibold tabular-nums text-ink">{formatFullCurrency(value)}</p>
      {goal > 0 && <p className="text-xs text-ink-3">{percent(value, goal)}% ของเป้า</p>}
    </div>
  );
}

export default function SalesTrackingPage() {
  const now = new Date();
  const thisYear = now.getFullYear();
  const [year, setYear] = useState(thisYear);
  const [view, setView] = useState('month');
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');

  const { monthlyTarget } = useAppStore();
  const { guard } = useDealWorkflow();
  const { data: deals = [] } = useDeals();
  const { data: records = [] } = useMonthlySales(year);
  const upsertSale = useUpsertMonthlySale();

  const months = useMemo(() => buildYearSales({ deals, records, year, now: new Date() }), [deals, records, year]);
  const passed = year < thisYear ? 12 : now.getMonth() + 1;
  const shown = months.map((m) => (m.month > passed ? { ...m, cumulative: null } : m));
  const total = months[11].cumulative;
  const annualTarget = monthlyTarget * 12;
  const toDateTarget = monthlyTarget * passed;
  const ahead = total - toDateTarget;
  const best = months.reduce((a, b) => (b.amount > a.amount ? b : a));
  const quarters = [0, 1, 2, 3].map((q) => ({
    label: `ไตรมาส ${q + 1}`,
    amount: months.slice(q * 3, q * 3 + 3).reduce((s, m) => s + m.amount, 0),
  }));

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
        rightContent={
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
        }
      />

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
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 self-center">
          {quarters.map((q) => (
            <div key={q.label}>
              <dt className="flex justify-between text-[13px] text-white/70">
                {q.label}
                {monthlyTarget > 0 && <span className="tabular-nums">{percent(q.amount, monthlyTarget * 3)}%</span>}
              </dt>
              <dd className="mt-0.5 text-[15px] font-semibold tabular-nums">{formatCurrency(q.amount)}</dd>
              <Meter onDark value={percent(q.amount, monthlyTarget * 3)} className="mt-1.5" />
            </div>
          ))}
        </dl>
      </section>

      <section className="card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ink">{view === 'month' ? 'ยอดรายเดือน' : 'ยอดสะสม'}</h2>
            <p className="text-[13px] text-ink-3">
              {monthlyTarget > 0 && 'เส้นประคือเป้า'}
              {best.amount > 0 && `${monthlyTarget > 0 ? ' · ' : ''}เดือนที่ดีที่สุดคือ${best.full} ${formatCurrency(best.amount)}`}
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
              <BarChart data={shown} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="short" axisLine={false} tickLine={false} tick={axis} />
                <YAxis width={56} axisLine={false} tickLine={false} tick={axis} tickCount={5} tickFormatter={formatCurrency} domain={[0, (max) => niceMax(Math.max(max, monthlyTarget))]} />
                <Tooltip cursor={{ fill: 'rgb(var(--c-sunken))' }} content={<ChartTip target={monthlyTarget} />} />
                <Bar dataKey="amount" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {shown.map((m) => (
                    <Cell key={m.month} fill={m.isCurrent ? 'rgb(var(--c-brand))' : 'rgb(var(--c-chart-mid))'} />
                  ))}
                </Bar>
                {monthlyTarget > 0 && <ReferenceLine y={monthlyTarget} stroke="rgb(var(--c-ink))" strokeDasharray="4 4" />}
              </BarChart>
            ) : (
              <AreaChart data={shown.map((m) => ({ ...m, goal: monthlyTarget * m.month }))} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
                <XAxis dataKey="short" axisLine={false} tickLine={false} tick={axis} />
                <YAxis width={56} axisLine={false} tickLine={false} tick={axis} tickCount={5} tickFormatter={formatCurrency} domain={[0, niceMax]} />
                <Tooltip content={<ChartTip target={monthlyTarget} cumulative />} />
                <Area dataKey="cumulative" type="linear" stroke="rgb(var(--c-brand))" strokeWidth={2} fill="rgb(var(--c-brand))" fillOpacity={0.12} isAnimationActive={false} />
                {monthlyTarget > 0 && <Area dataKey="goal" type="linear" stroke="rgb(var(--c-ink))" strokeWidth={1} strokeDasharray="4 4" fill="none" activeDot={false} isAnimationActive={false} />}
              </AreaChart>
            )}
          </SafeResponsiveContainer>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="px-5 pb-3 pt-4">
          <h2 className="text-[15px] font-semibold text-ink">ตัวเลขรายเดือน</h2>
          <p className="text-[13px] text-ink-3">
            คิดจากดีลที่ปิดได้ให้อัตโนมัติ แก้เองได้ถ้ามียอดที่ไม่ได้ลงเป็นดีล
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[560px] text-sm">
            <thead>
              <tr className="border-y border-line">
                <th className="px-5 py-2.5">เดือน</th>
                <th className="px-3 py-2.5 !text-right">ยอด</th>
                <th className="w-1/4 px-3 py-2.5">เทียบเป้า</th>
                <th className="px-3 py-2.5">ที่มา</th>
                <th className="px-5 py-2.5" aria-label="แก้ไข" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {months.map((m) => {
                const future = m.month > passed;
                const differs = m.source === 'manual' && m.fromDeals > 0 && Math.round(m.fromDeals) !== Math.round(m.amount);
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
                      {!future && monthlyTarget > 0 && (
                        <span className="flex items-center gap-2">
                          <Meter value={percent(m.amount, monthlyTarget)} className="max-w-32 flex-1" />
                          <span className="w-10 text-right text-[13px] tabular-nums text-ink-2">{percent(m.amount, monthlyTarget)}%</span>
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[13px] text-ink-3">
                      {m.source === 'manual' ? 'กรอกเอง' : m.source === 'deals' ? 'จากดีลที่ปิดได้' : ''}
                      {differs && (
                        <button type="button" onClick={() => save(m.month, m.fromDeals)} className="ml-2 text-brand hover:underline">
                          ใช้ยอดจากดีล {formatCurrency(m.fromDeals)}
                        </button>
                      )}
                    </td>
                    <td className="px-5 py-1.5 text-right">
                      {!m.isCurrent && !future && editing !== m.month && (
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
    </div>
  );
}
