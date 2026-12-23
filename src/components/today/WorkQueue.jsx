import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, Check, CheckCircle2, ChevronRight, Phone, X } from 'lucide-react';
import { useAddActivity, useUpdateActivity } from '../../hooks/useActivities';
import { buildCloseUpdates, useDealWorkflow } from '../../hooks/useDealWorkflow';
import { useAppStore } from '../../store/useAppStore';
import { useToast } from '../ui/Toast';
import { Button } from '../ui/Button';
import CompanyTile from '../ui/CompanyTile';
import WinLossModal from '../pipeline/WinLossModal';
import { STAGE_LABELS } from '../../lib/constants';
import { formatCurrency } from '../../lib/formatters';
import { cn } from '../../lib/utils';
import { toLocalMorningISO } from '../../utils/bulkDealUpdates';
import { addDays, toISODate } from '../../utils/workQueue';

const PAGE = 8;

const CHANNELS = [
  { type: 'call', label: 'โทร' },
  { type: 'email', label: 'แชท / อีเมล' },
  { type: 'meeting', label: 'เจอลูกค้า' },
];

const NEXT_DATES = [
  { days: 1, label: 'พรุ่งนี้' },
  { days: 3, label: '3 วัน' },
  { days: 7, label: '7 วัน' },
  { days: 14, label: '14 วัน' },
];

const CLOSE_DATES = [
  { days: 7, label: '7 วัน' },
  { days: 14, label: '14 วัน' },
  { days: 30, label: '30 วัน' },
];

const toneText = { bad: 'text-bad', warn: 'text-warn', brand: 'text-brand' };

const Choice = ({ active, ...props }) => (
  <button
    type="button"
    aria-pressed={active}
    className={cn(
      'h-8 rounded-lg px-3 text-[13px] ring-1 ring-inset transition-colors',
      active ? 'bg-brand font-medium text-on-brand ring-brand' : 'bg-surface text-ink-2 ring-line-strong hover:text-ink hover:ring-ink-3',
    )}
    {...props}
  />
);

function DateChoice({ label, options, value, onChange }) {
  const today = new Date();
  const presets = options.map((o) => ({ ...o, date: toISODate(addDays(today, o.days)) }));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[13px] text-ink-2 sm:w-24">{label}</span>
      {presets.map((p) => (
        <Choice key={p.days} active={value === p.date} onClick={() => onChange(p.date)}>{p.label}</Choice>
      ))}
      <input
        type="date"
        aria-label={`${label} เลือกวันเอง`}
        min={toISODate(addDays(today, 1))}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="field h-8 w-auto px-2 text-[13px]"
      />
    </div>
  );
}

function FollowUpForm({ item, busy, onSave, onCancel }) {
  const [channel, setChannel] = useState('call');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => toISODate(addDays(new Date(), 3)));
  return (
    <form
      className="space-y-3 border-t border-line bg-canvas px-4 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(item, { channel, note: note.trim(), date });
      }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[13px] text-ink-2 sm:w-24">ติดตามทาง</span>
        {CHANNELS.map((c) => (
          <Choice key={c.type} active={channel === c.type} onClick={() => setChannel(c.type)}>{c.label}</Choice>
        ))}
      </div>
      <input
        aria-label="ผลที่ได้"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="ผลที่ได้ เช่น รอผู้จัดการอนุมัติงบ (ไม่ใส่ก็ได้)"
        className="field"
      />
      <DateChoice label="ตามอีกครั้ง" options={NEXT_DATES} value={date} onChange={setDate} />
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>ยกเลิก</Button>
        <Button size="sm" type="submit" disabled={busy || !date}>{busy ? 'กำลังบันทึก' : 'บันทึก'}</Button>
      </div>
    </form>
  );
}

function RescheduleForm({ item, busy, onSave, onCancel }) {
  const [date, setDate] = useState(() => toISODate(addDays(new Date(), 14)));
  return (
    <form
      className="space-y-3 border-t border-line bg-canvas px-4 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(item, date);
      }}
    >
      <DateChoice label="วันปิดใหม่" options={CLOSE_DATES} value={date} onChange={setDate} />
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>ยกเลิก</Button>
        <Button size="sm" type="submit" disabled={busy || !date}>{busy ? 'กำลังบันทึก' : 'เลื่อนวันปิด'}</Button>
      </div>
    </form>
  );
}

function QueueRow({ item, first, mode, busy, onMode, onOpen, onFollowUp, onReschedule, onClose, onTaskDone }) {
  const { deal, tasks, reason } = item;
  const task = tasks[0];
  const phone = deal?.contact_phone;
  const title = deal ? deal.company || deal.title : task.title;
  const detail = deal
    ? [deal.company && deal.title !== deal.company ? deal.title : null, STAGE_LABELS[deal.stage]].filter(Boolean).join(' · ')
    : 'งานที่ไม่ได้ผูกกับดีล';

  return (
    <li>
      <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4', first ? 'py-4' : 'py-3')}>
        <button type="button" onClick={() => (deal ? onOpen(deal) : onTaskDone(item))} disabled={!deal} className="group flex min-w-0 flex-1 basis-60 items-start gap-3 text-left">
          <CompanyTile name={title} className="mt-0.5" />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline gap-2">
              <span className={cn('truncate font-medium text-ink group-enabled:group-hover:text-brand', first ? 'text-base' : 'text-sm')}>{title}</span>
              {deal && <span className="shrink-0 text-sm tabular-nums text-ink-2">{formatCurrency(deal.value)}</span>}
            </span>
            <span className="block truncate text-[13px] text-ink-3">{detail}</span>
            <span className={cn('block truncate text-[13px] font-medium', toneText[reason.tone])}>
              {reason.text}
              {task && deal && <span className="font-normal text-ink-2"> · {task.title}</span>}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-1">
          {deal ? (
            <>
              {phone && (
                <a href={`tel:${phone}`} aria-label={`โทรหา ${deal.contact || title} ${phone}`} title={phone} className="icon-btn">
                  <Phone size={17} />
                </a>
              )}
              <Button size="sm" variant={first ? 'default' : 'outline'} aria-expanded={mode === 'follow'} onClick={() => onMode('follow')}>
                <Check size={15} /> ติดตามแล้ว
              </Button>
              <button type="button" onClick={() => onMode('move')} aria-expanded={mode === 'move'} aria-label="เลื่อนวันปิด" title="เลื่อนวันปิด" className="icon-btn">
                <CalendarClock size={17} />
              </button>
              <button type="button" onClick={() => onClose(item, 'won')} aria-label="ปิดได้" title="ปิดได้" className="icon-btn hover:bg-good-soft hover:text-good">
                <CheckCircle2 size={17} />
              </button>
              <button type="button" onClick={() => onClose(item, 'lost')} aria-label="ปิดไม่ได้" title="ปิดไม่ได้" className="icon-btn hover:bg-bad-soft hover:text-bad">
                <X size={17} />
              </button>
            </>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onTaskDone(item)}>
              <Check size={15} /> ทำแล้ว
            </Button>
          )}
        </div>
      </div>
      {mode === 'follow' && <FollowUpForm item={item} busy={busy} onSave={onFollowUp} onCancel={() => onMode(null)} />}
      {mode === 'move' && <RescheduleForm item={item} busy={busy} onSave={onReschedule} onCancel={() => onMode(null)} />}
    </li>
  );
}

/**
 * The next deals that need a person, each with its reason and the four things
 * you can do about it. Finishing one brings up the next.
 */
export default function WorkQueue({ items, doneToday }) {
  const navigate = useNavigate();
  const toast = useToast();
  const { setPendingOpenDeal } = useAppStore();
  const { updateDeal, guard } = useDealWorkflow();
  const { mutateAsync: addActivity } = useAddActivity();
  const { mutateAsync: updateActivity } = useUpdateActivity();
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState({ id: null, mode: null });
  const [closing, setClosing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const run = async (item, work, message) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await work();
      setOpen({ id: null, mode: null });
      toast.success(message);
    } catch (error) {
      console.error('Queue action failed', error);
      toast.error('บันทึกไม่สำเร็จ ข้อมูลเดิมยังอยู่ ลองอีกครั้ง');
    } finally {
      setBusyId(null);
    }
  };

  const finishTasks = (item, result = null) =>
    Promise.all(
      item.tasks.map((t) =>
        updateActivity({ id: t.id, silent: true, updates: { completed_at: new Date().toISOString(), ...(result ? { result } : {}) } }),
      ),
    );

  const followUp = (item, { channel, note, date }) =>
    guard(() =>
      run(
        item,
        async () => {
          const { deal } = item;
          const name = deal.company || deal.title;
          // Plan the next step first: if that fails the deal must stay in the queue
          await addActivity({ silent: true, deal_id: deal.id, type: 'task', title: `ติดตาม ${name}`, description: note || null, scheduled_at: toLocalMorningISO(date) });
          await addActivity({
            silent: true,
            deal_id: deal.id,
            type: channel,
            title: note || `${CHANNELS.find((c) => c.type === channel).label} ${name}`,
            completed_at: new Date().toISOString(),
          });
          await finishTasks(item, note);
          await updateDeal(deal.id, { last_activity: new Date().toISOString() });
        },
        'บันทึกแล้ว ดีลนี้จะกลับมาในวันที่นัดไว้',
      ),
    );

  const reschedule = (item, date) =>
    guard(() =>
      run(
        item,
        async () => {
          await updateDeal(item.deal.id, { expected_close_date: date, last_activity: new Date().toISOString() });
          await finishTasks(item);
        },
        'เลื่อนวันปิดแล้ว',
      ),
    );

  const taskDone = (item) => guard(() => run(item, () => finishTasks(item), 'ปิดงานแล้ว'));

  const closeDeal = (reason, closeDate, lostReason) => {
    const { item, stage } = closing;
    setClosing(null);
    run(
      item,
      async () => {
        await updateDeal(item.deal.id, buildCloseUpdates(item.deal, stage, { reason, closeDate, lostReason }));
        await finishTasks(item);
      },
      stage === 'won' ? 'ปิดดีลได้แล้ว ยินดีด้วยครับ' : 'บันทึกผลแล้ว',
    );
  };

  const overdueCount = items.filter((i) => i.reason.kind === 'close_overdue').length;
  const total = items.length + doneToday;

  return (
    <section className="card overflow-hidden" aria-labelledby="queue-title">
      <header className="px-4 pb-3 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 id="queue-title" className="text-lg font-semibold text-ink">
            {items.length ? `ต้องตาม ${items.length.toLocaleString('th-TH')} รายการ` : 'คิววันนี้ว่างแล้ว'}
          </h2>
          <p className="text-[13px] text-ink-3">ทำไปแล้ววันนี้ <span className="font-medium tabular-nums text-ink">{doneToday}</span></p>
        </div>
        {items.length > 0 && <p className="text-[13px] text-ink-3">นัดหมายมาก่อน ที่เหลือเรียงตามมูลค่า × โอกาสปิด</p>}
        {total > 0 && (
          <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-good-fill transition-[width] duration-500" style={{ width: `${(doneToday / total) * 100}%` }} />
          </div>
        )}
      </header>

      {items.length === 0 ? (
        <div className="border-t border-line px-4 py-10 text-center">
          <p className="text-sm text-ink-2">ไม่มีดีลที่เลยกำหนด ใกล้ปิด หรือเงียบหายไป</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => navigate('/pipeline')}>ดูดีลทั้งหมด</Button>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-line border-t border-line">
            {items.slice(0, limit).map((item, index) => (
              <QueueRow
                key={item.id}
                item={item}
                first={index === 0}
                mode={open.id === item.id ? open.mode : null}
                busy={busyId === item.id}
                onMode={(mode) => setOpen((cur) => (cur.id === item.id && cur.mode === mode ? { id: null, mode: null } : { id: item.id, mode }))}
                onOpen={(deal) => {
                  setPendingOpenDeal(deal);
                  navigate('/pipeline');
                }}
                onFollowUp={followUp}
                onReschedule={reschedule}
                onClose={(it, stage) => guard(() => setClosing({ item: it, stage }))}
                onTaskDone={taskDone}
              />
            ))}
          </ul>
          {(items.length > limit || overdueCount > 5) && <footer className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5">
            {items.length > limit && (
              <Button variant="ghost" size="sm" className="-ml-3" onClick={() => setLimit((v) => v + PAGE * 2)}>
                แสดงเพิ่ม (เหลืออีก {items.length - limit})
              </Button>
            )}
            {overdueCount > 5 && (
              <Button variant="ghost" size="sm" className="-mr-3 ml-auto" onClick={() => navigate('/pipeline?filter=overdue')}>
                เคลียร์ {overdueCount} ดีลที่เลยกำหนดพร้อมกัน <ChevronRight size={15} />
              </Button>
            )}
          </footer>}
        </>
      )}

      <WinLossModal open={Boolean(closing)} targetStage={closing?.stage} onClose={() => setClosing(null)} onConfirm={closeDeal} />
    </section>
  );
}
