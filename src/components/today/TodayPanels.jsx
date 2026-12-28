import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { STAGE_LABELS } from '../../lib/constants';
import { formatCurrency, formatFullCurrency } from '../../lib/formatters';
import { cn } from '../../lib/utils';
import { calendarDaysBetween, workingDaysLeft } from '../../utils/workQueue';
import { Button } from '../ui/Button';
import PaceLine from '../ui/PaceLine';

const OPEN_STAGES = ['lead', 'contact', 'proposal', 'negotiation'];
const stageColor = (stage) => `rgb(var(--c-stage-${stage}))`;

const Panel = ({ title, aside, children, className }) => (
  <section className={cn('section', className)}>
    <header className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      {aside && <span className="text-[13px] tabular-nums text-ink-3">{aside}</span>}
    </header>
    {children}
  </section>
);

/** The one number to move this month, and what it takes per working day. */
/** What the linked sales file still needs from the person. */
function FileLines({ work }) {
  const extra = work.months.filter((m) => m.unexplained > 0);
  const lines = [
    work.waitingCount > 0 && [`รอลงไฟล์ ${work.waitingCount} ดีล`, work.waitingTotal],
    extra.length > 0 && ['ในไฟล์ยังไม่รู้ว่าดีลไหน', extra.reduce((s, m) => s + m.unexplained, 0)],
  ].filter(Boolean);
  return lines.map(([label, value]) => (
    <div key={label} className="flex justify-between gap-3">
      <dt><Link to="/sales" className="link">{label}</Link></dt>
      <dd className="font-medium tabular-nums text-ink">{formatFullCurrency(value)}</dd>
    </div>
  ));
}

export function TargetPanel({ target, won, expected, now, mine, fromFile, work }) {
  const navigate = useNavigate();
  if (!(target > 0)) {
    return (
      <Panel title="เป้าเดือนนี้">
        <p className="text-sm text-ink-2">ตั้งเป้าไว้ แล้วหน้านี้จะบอกว่าต้องปิดอีกเท่าไรต่อวัน</p>
        <Button size="sm" className="mt-3" onClick={() => navigate(mine ? '/settings' : '/settings?section=targets')}>ตั้งเป้า</Button>
      </Panel>
    );
  }
  const remaining = Math.max(0, target - won);
  const percent = Math.round((won / target) * 100);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const timePercent = (now.getDate() / daysInMonth) * 100;
  const daysLeft = workingDaysLeft(now);

  return (
    <section className="hero p-6">
      <header className="flex items-baseline justify-between gap-3 text-[13px] text-ink-2">
        <h2>{remaining ? 'ขาดอีก' : fromFile ? 'ถึงเป้าแล้ว ขายได้' : 'ถึงเป้าแล้ว ปิดได้'}</h2>
        <span>{now.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}</span>
      </header>
      <p className="number-display mt-1 text-[44px] text-ink">{formatCurrency(remaining || won)}</p>
      <PaceLine percent={percent} pace={timePercent} className="mt-5" />
      <p className="mt-3 flex justify-between gap-3 text-[13px] text-ink-2">
        <span><span className="font-medium tabular-nums text-brand-ink">{percent}%</span> ของเป้า {formatCurrency(target)}</span>
        <span>เหลือ {daysLeft} วันทำการ</span>
      </p>
      <dl className="mt-5 space-y-2 border-t border-ink/[0.08] pt-4 text-[13px]">
        <div className="flex justify-between gap-3">
          <dt className="text-ink-2">{fromFile ? 'ยอดจริงจากไฟล์' : 'ปิดได้แล้ว'}</dt>
          <dd className="font-medium tabular-nums text-ink">{formatFullCurrency(won)}</dd>
        </div>
        {fromFile && <FileLines work={work} />}
        {remaining > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="text-ink-2">ต้องปิดต่อวันทำการ</dt>
            <dd className="font-medium tabular-nums text-ink">{daysLeft ? formatCurrency(remaining / daysLeft) : '—'}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3">
          <dt className="text-ink-2" title="ยอดตอนนี้ รวมกับดีลที่มีกำหนดปิดเดือนนี้คูณโอกาสปิด">คาดว่าจบเดือนที่</dt>
          <dd className="font-medium tabular-nums text-ink">{formatCurrency(expected)}</dd>
        </div>
      </dl>
    </section>
  );
}

const dayLabel = (date, now) => {
  const diff = calendarDaysBetween(now, date);
  const text = date.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' });
  return diff === 0 ? `วันนี้ ${text}` : diff === 1 ? `พรุ่งนี้ ${text}` : text;
};

export function AgendaPanel({ groups, now, onAddTask }) {
  const navigate = useNavigate();
  const { setPendingOpenDeal } = useAppStore();
  const openDeal = (deal) => {
    setPendingOpenDeal(deal);
    navigate('/pipeline');
  };
  const rowClass = 'flex w-full items-baseline gap-3 rounded-md py-1.5 text-left text-[13px] enabled:hover:underline touch:min-h-11 touch:items-center';

  return (
    <Panel title="7 วันข้างหน้า" aside={<button type="button" onClick={onAddTask} className="link">เพิ่มนัด</button>}>
      {groups.length === 0 && <p className="text-sm text-ink-3">ยังไม่มีนัดหรือดีลที่ครบกำหนดในสัปดาห์นี้</p>}
      <div className="max-h-80 space-y-4 overflow-y-auto">
        {groups.map((g) => (
          <div key={g.date.toISOString()}>
            <h3 className="text-xs text-ink-3">{dayLabel(g.date, now)}</h3>
            {g.tasks.map(({ task, deal }) => (
              <button key={task.id} type="button" disabled={!deal} onClick={() => openDeal(deal)} className={rowClass}>
                <span className="w-11 shrink-0 tabular-nums text-ink-3">
                  {new Date(task.scheduled_at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="min-w-0 truncate text-ink">{task.title}</span>
              </button>
            ))}
            {g.closing.slice(0, 4).map((deal) => (
              <button key={deal.id} type="button" onClick={() => openDeal(deal)} className={rowClass}>
                <span className="w-11 shrink-0 text-ink-3">ปิด</span>
                <span className="min-w-0 flex-1 truncate text-ink">{deal.company || deal.title}</span>
                <span className="shrink-0 tabular-nums text-ink-3">{formatCurrency(deal.value)}</span>
              </button>
            ))}
            {g.closing.length > 4 && <p className="py-1 pl-14 text-xs text-ink-3">และอีก {g.closing.length - 4} ดีลครบกำหนด</p>}
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function PipelinePanel({ deals }) {
  const navigate = useNavigate();
  const rows = OPEN_STAGES.map((stage) => {
    const list = deals.filter((d) => d.stage === stage);
    return { stage, count: list.length, value: list.reduce((s, d) => s + (Number(d.value) || 0), 0) };
  });
  const total = rows.reduce((s, r) => s + r.value, 0);

  return (
    <Panel title="มูลค่าที่ยังเปิดอยู่" aside={formatCurrency(total)}>
      <div className="flex h-2 gap-0.5" aria-hidden="true">
        {total === 0 && <div className="flex-1 rounded-full bg-sunken" />}
        {rows.filter((r) => r.value > 0).map((r) => (
          <div key={r.stage} title={`${STAGE_LABELS[r.stage]} ${formatFullCurrency(r.value)}`} className="min-w-1 rounded-full" style={{ flexGrow: r.value / total, flexBasis: 0, background: stageColor(r.stage) }} />
        ))}
      </div>
      <table className="mt-4 text-sm">
        <thead className="sr-only"><tr><th>ขั้นตอน</th><th>จำนวนดีล</th><th>มูลค่า</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.stage} className="cursor-pointer hover:bg-sunken" onClick={() => navigate('/pipeline')}>
              <td className="rounded-l-lg py-2.5 pl-1 text-ink">
                <span className="mr-3 inline-block h-2 w-2 rounded-full" style={{ background: stageColor(r.stage) }} />
                {STAGE_LABELS[r.stage]}
              </td>
              <td className="py-2.5 text-right text-[13px] text-ink-3">{r.count} ดีล</td>
              <td className="rounded-r-lg py-2.5 pr-1 text-right font-medium text-ink">{formatCurrency(r.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

/** Closed revenue for the last six months against the monthly target. */
export function RevenuePanel({ months, target }) {
  const max = Math.max(target || 0, ...months.map((m) => m.actual), 1) * 1.12;
  return (
    <Panel title="ยอดขาย 6 เดือน" aside={target > 0 ? `เส้นประคือเป้า ${formatCurrency(target)}` : null}>
      <div className="relative h-44 border-b border-line">
        {target > 0 && <div className="absolute inset-x-0 border-t border-dashed border-ink-3" style={{ bottom: `${(target / max) * 100}%` }} />}
        <div className="flex h-full items-end">
          {months.map((m, i) => (
            <div key={`${m.year}-${m.month}`} className="group flex h-full flex-1 flex-col items-center justify-end" title={`${m.name} ${m.year + 543}: ${formatFullCurrency(m.actual)}`}>
              <span className="relative bg-canvas px-1 text-xs tabular-nums text-ink-2">{m.actual > 0 ? formatCurrency(m.actual) : '0'}</span>
              <span
                className={cn('relative mt-1 w-6 rounded-t group-hover:opacity-80', i === months.length - 1 ? 'bg-chart' : 'bg-chart-mid')}
                style={{ height: `${(m.actual / max) * 100}%`, minHeight: m.actual > 0 ? 3 : 0 }}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex text-xs text-ink-3">
        {months.map((m, i) => (
          <span key={`${m.year}-${m.month}`} className={cn('flex-1 text-center', i === months.length - 1 && 'font-medium text-ink')}>{m.name}</span>
        ))}
      </div>
    </Panel>
  );
}

export function TeamPanel({ members, onSelect }) {
  return (
    <Panel title="ทีมเดือนนี้" className="overflow-x-auto">
      <table className="min-w-[480px] text-[13px]">
        <thead>
          <tr>
            <th className="pb-2">ชื่อ</th>
            <th className="pb-2 !text-right">ปิดได้</th>
            <th className="w-1/4 pb-2 pl-6">เทียบเป้า</th>
            <th className="pb-2 !text-right">ดีลเปิด</th>
            <th className="pb-2 !text-right">อัตราปิดได้</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-t border-line">
          {members.map((m) => (
            <tr key={m.id}>
              <td className="py-2"><button type="button" onClick={() => onSelect(m.id)} className="font-medium text-ink hover:underline">{m.name}</button></td>
              <td className="py-2 text-right text-ink">{formatCurrency(m.won)}</td>
              <td className="py-2 pl-6">
                {m.goal > 0 ? (
                  <span className="flex items-center gap-2">
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
                      <span className="block h-full rounded-full bg-chart" style={{ width: `${Math.min(100, (m.won / m.goal) * 100)}%` }} />
                    </span>
                    <span className="w-9 text-right text-ink-2">{Math.round((m.won / m.goal) * 100)}%</span>
                  </span>
                ) : <span className="text-ink-3">ไม่มีเป้า</span>}
              </td>
              <td className="py-2 text-right text-ink-2">{m.openCount} · {formatCurrency(m.openValue)}</td>
              <td className="py-2 text-right text-ink-2">{m.winRate === null ? '—' : `${m.winRate}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

export function RenewalsPanel({ deals }) {
  const navigate = useNavigate();
  const { setPendingOpenDeal } = useAppStore();
  if (!deals.length) return null;
  return (
    <Panel title="สัญญาที่ต้องต่ออายุ" aside="ใน 90 วัน">
      <ul className="divide-y divide-line">
        {deals.slice(0, 6).map((d) => (
          <li key={d.id}>
            <button
              type="button"
              onClick={() => {
                setPendingOpenDeal(d);
                navigate('/pipeline');
              }}
              className="flex w-full items-baseline gap-3 py-2 text-left text-[13px] hover:underline"
            >
              <span className="min-w-0 flex-1 truncate text-ink">{d.company || d.title}</span>
              <span className="tabular-nums text-ink-3">{formatCurrency(d.value)}</span>
              <span className={cn('w-16 shrink-0 text-right tabular-nums', d.diffDays <= 30 ? 'font-medium text-warn' : 'text-ink-3')}>อีก {d.diffDays} วัน</span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
