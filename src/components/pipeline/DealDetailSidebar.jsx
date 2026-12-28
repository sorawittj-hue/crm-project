import { useState } from 'react';
import { Copy, Loader2, Trash2, X } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useDealActivities } from '../../hooks/useActivities';
import { useFollowsSheet } from '../../hooks/useSalesSheet';
import { useSubscription } from '../../hooks/useSubscription';
import { formatFullCurrency, formatThaiDate } from '../../lib/formatters';
import { STAGE_LABELS } from '../../lib/constants';
import { cn, focusDialogItself } from '../../lib/utils';
import { loadCustomFields } from '../../utils/customFields';
import { quotesOf } from '../../utils/quote';
import InFileField from '../sales/InFileField';
import { Button } from '../ui/Button';
import CompanyTile from '../ui/CompanyTile';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';
import AiTab from './deal/AiTab';
import Checklist from './deal/Checklist';
import ContactActions from './deal/ContactActions';
import EditTab from './deal/EditTab';
import HistoryTab from './deal/HistoryTab';
import InlineEdit from './deal/InlineEdit';
import NextStep from './deal/NextStep';
import QuotesTab from './deal/QuotesTab';

const OPEN_STAGES = ['lead', 'contact', 'proposal', 'negotiation'];
const TABS = [['overview', 'ทำต่อ'], ['history', 'ประวัติ'], ['quotes', 'ใบเสนอราคา'], ['ai', 'AI'], ['edit', 'แก้ไข']];

// Computed or per-record fields that a copy must not carry over
const CLONE_OMIT = new Set([
  'id', 'owner_id', 'actual_close_date', 'created_at', 'updated_at', 'last_activity', 'won_reason', 'lost_reason', 'metadata',
  '_agingDays', 'agingDays', 'focusScore', 'weightedValue', 'daysInactive', 'daysUntilClose', 'isActive', 'isAtRisk', 'recommendedAction',
  'daysOpen', 'healthScore', 'sheet_pending',
]);

/** The whole deal. `inline` renders it inside a page instead of a dialog. */
export function DealPanel({ deal, inline, teamMembers, onUpdate, onClose, onRequestDelete, onRequestCloseStage, onRequestCloneDeal }) {
  const Title = inline ? 'h2' : DialogTitle;
  const [tab, setTab] = useState('overview');
  const [cloning, setCloning] = useState(false);
  const { guard, premium } = useAccessGuard();
  const { canUsePremiumFeatures } = useSubscription();
  const { data: activities = [], isLoading } = useDealActivities(deal.id);

  const followsSheet = useFollowsSheet();
  const isClosed = ['won', 'lost'].includes(deal.stage);
  const owner = teamMembers.find((m) => m.id === deal.assigned_to);
  const custom = loadCustomFields().filter((f) => deal.metadata?.custom_fields?.[f.key]);
  const reason = deal.stage === 'won' ? deal.won_reason : deal.metadata?.close_reason || deal.lost_reason;
  const counts = { history: activities.length, quotes: quotesOf(deal).length };
  // The hook reports a failed save, so quick edits have nothing more to do
  const quickUpdate = (id, changes) => Promise.resolve(onUpdate(id, changes)).catch(() => {});
  const save = (changes) => quickUpdate(deal.id, changes);

  const clone = () => guard(async () => {
    setCloning(true);
    const copy = Object.fromEntries(Object.entries(deal).filter(([key]) => !CLONE_OMIT.has(key)));
    await onRequestCloneDeal({ ...copy, title: `${deal.title} (สำเนา)`, stage: isClosed ? 'lead' : deal.stage, next_step: null });
    setCloning(false);
    onClose();
  });

  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 border-b border-line px-5 pt-4 md:px-6">
        <div className={cn('flex items-start gap-3', !inline && 'max-sm:flex-wrap')}>
          <CompanyTile name={deal.company || deal.title} size="lg" />
          <div className="min-w-0 flex-1 max-sm:basis-2/3">
            <Title className="text-xl font-semibold leading-snug text-ink">{deal.title || 'ไม่มีชื่อดีล'}</Title>
            <p className="mt-0.5 truncate text-sm text-ink-3">{[deal.company, deal.contact, owner && `ดูแลโดย ${owner.name}`].filter(Boolean).join(' · ') || 'ยังไม่ระบุบริษัท'}</p>
          </div>
          <div className={cn('flex shrink-0', !inline && '-mr-2 -mt-1 max-sm:order-first max-sm:-mb-2 max-sm:-mt-2 max-sm:basis-full max-sm:justify-end')}>
          <button type="button" className="icon-btn" aria-label="ทำสำเนาดีล" title="ทำสำเนาดีล" onClick={clone} disabled={cloning}>{cloning ? <Loader2 size={16} className="animate-spin" /> : <Copy size={16} />}</button>
          <button type="button" className="icon-btn hover:text-bad" aria-label="ลบดีล" title="ลบดีล" onClick={() => guard(() => onRequestDelete(deal.id))}><Trash2 size={16} /></button>
          {!inline && <button type="button" className="icon-btn" aria-label="ปิดหน้าต่าง" onClick={onClose}><X size={18} /></button>}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-[1.4fr_1fr_1.2fr] gap-3">
          <div className="min-w-0">
            <dt className="text-xs text-ink-3">มูลค่า</dt>
            <dd><InlineEdit label="มูลค่า" money value={deal.value} display={formatFullCurrency(deal.value)} className="number-display text-xl text-ink" onSave={(v) => save({ value: Math.max(0, Number(v) || 0) })} /></dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-3">โอกาสปิด</dt>
            <dd><InlineEdit label="โอกาสปิด" type="number" min="0" max="100" value={deal.probability} display={`${deal.probability ?? 0}%`} className="number-display text-xl text-ink" onSave={(v) => save({ probability: Math.min(100, Math.max(0, Number(v) || 0)) })} /></dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-ink-3">{isClosed ? 'ปิดเมื่อ' : 'วันปิดที่ตั้งไว้'}</dt>
            <dd className="leading-8">
              {isClosed
                ? <span className="text-sm font-medium text-ink">{formatThaiDate(deal.actual_close_date)}</span>
                : <InlineEdit label="วันปิดที่ตั้งไว้" type="date" value={deal.expected_close_date?.slice(0, 10)} display={deal.expected_close_date ? formatThaiDate(deal.expected_close_date) : 'ตั้งวัน'} className="text-sm font-medium text-ink" onSave={(v) => save({ expected_close_date: v || null })} />}
            </dd>
          </div>
        </dl>

        {deal.stage === 'won' && (
          <div className="mt-3"><InFileField shown={followsSheet} checked={!deal.sheet_pending} onChange={(inFile) => save({ sheet_pending: !inFile })} /></div>
        )}
        {isClosed ? (
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className={cn('text-sm font-medium', deal.stage === 'won' ? 'text-good' : 'text-bad')}>
              {STAGE_LABELS[deal.stage]}{reason && <span className="font-normal text-ink-2"> · {reason}</span>}
            </p>
            <Button variant="outline" size="sm" onClick={() => save({ stage: 'negotiation', actual_close_date: null, won_reason: null, lost_reason: null })}>เปิดดีลอีกครั้ง</Button>
          </div>
        ) : (
          <div className={cn('mt-3', inline ? 'flex items-center gap-4' : 'space-y-3')}>
            <div className="grid min-w-0 flex-1 grid-cols-4 gap-1.5" role="group" aria-label="ขั้นตอนดีล">
              {OPEN_STAGES.map((id, i) => {
                const current = deal.stage === id;
                const reached = i <= OPEN_STAGES.indexOf(deal.stage);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={current}
                    title={current ? 'ขั้นตอนตอนนี้' : `ย้ายไป ${STAGE_LABELS[id]}`}
                    onClick={() => !current && save({ stage: id })}
                    className={cn(
                      'truncate border-t-[3px] pt-1.5 text-left text-xs transition-colors touch:min-h-11',
                      reached ? 'border-brand text-ink' : 'border-line text-ink-3 hover:border-line-strong hover:text-ink',
                      current && 'font-medium text-brand-ink',
                    )}
                  >
                    {STAGE_LABELS[id]}
                  </button>
                );
              })}
            </div>
            <div className={cn('grid grid-cols-2 gap-2', inline && 'w-52 shrink-0')}>
              <Button variant="emerald" size="sm" onClick={() => guard(() => onRequestCloseStage('won'))}>ปิดได้</Button>
              <Button variant="outline" size="sm" onClick={() => guard(() => onRequestCloseStage('lost'))}>ปิดไม่ได้</Button>
            </div>
          </div>
        )}

        <div role="tablist" className="no-scrollbar -mb-px mt-3 flex gap-4 overflow-x-auto sm:gap-5">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cn('min-w-9 shrink-0 border-b-2 py-2.5 text-sm transition-colors touch:min-h-11 touch:min-w-11', tab === id ? 'border-brand font-medium text-ink' : 'border-transparent text-ink-3 hover:text-ink')}>
              {label}{counts[id] > 0 && <span className="ml-1 text-xs text-ink-3">{counts[id]}</span>}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 md:px-6">
        {tab === 'overview' && (
          <div className="space-y-7">
            {!isClosed && <NextStep deal={deal} activities={activities} onUpdate={quickUpdate} canUseAi={canUsePremiumFeatures} />}
            <ContactActions deal={deal} onEdit={() => setTab('edit')} />
            <Checklist deal={deal} onUpdate={quickUpdate} />
            {(deal.description || custom.length > 0) && (
              <section>
                <h3 className="text-[15px] font-semibold text-ink">รายละเอียด</h3>
                {deal.description && <p className="mt-1 whitespace-pre-wrap text-sm text-ink-2">{deal.description}</p>}
                {custom.length > 0 && (
                  <dl className="mt-2 divide-y divide-line">
                    {custom.map((f) => <div key={f.key} className="flex justify-between gap-4 py-2 text-sm"><dt className="text-ink-3">{f.label}</dt><dd className="text-right text-ink">{f.type === 'date' ? formatThaiDate(deal.metadata.custom_fields[f.key]) : deal.metadata.custom_fields[f.key]}</dd></div>)}
                  </dl>
                )}
              </section>
            )}
          </div>
        )}
        {tab === 'history' && <HistoryTab deal={deal} activities={activities} isLoading={isLoading} />}
        {tab === 'quotes' && <QuotesTab deal={deal} onUpdate={onUpdate} />}
        {tab === 'ai' && <AiTab deal={deal} activities={activities} canUseAi={canUsePremiumFeatures} onLocked={() => premium(() => {})} />}
        {tab === 'edit' && <EditTab deal={deal} teamMembers={teamMembers} onUpdate={onUpdate} onDone={() => setTab('overview')} />}
      </div>
    </div>
  );
}

export default function DealDetailSidebar({ isOpen, deal, onClose, ...rest }) {
  if (!deal) return null;
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()} placement="right" confirmClose>
      <DialogContent showCloseButton={false} onOpenAutoFocus={focusDialogItself}>
        <DealPanel key={deal.id} deal={deal} onClose={onClose} {...rest} />
      </DialogContent>
    </Dialog>
  );
}
