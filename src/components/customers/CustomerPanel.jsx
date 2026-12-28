import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Mail, Phone, Plus, Trash2, X } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useSubscription } from '../../hooks/useSubscription';
import { STAGE_LABELS } from '../../lib/constants';
import { formatCurrency, formatFullCurrency, formatThaiDate } from '../../lib/formatters';
import { cn, focusDialogItself } from '../../lib/utils';
import { aiText, callGeminiAPI } from '../../services/ai';
import { useAppStore } from '../../store/useAppStore';
import { suggestTierUpgrade } from '../../utils/customerIntelligence';
import { Button } from '../ui/Button';
import CompanyTile from '../ui/CompanyTile';
import { Dialog, DialogContent, DialogTitle } from '../ui/Dialog';
import Tag from '../ui/Tag';
import ContactsTab from './ContactsTab';
import CustomerForm from './CustomerForm';
import CustomerTimeline from './CustomerTimeline';
import { healthOf, lifetimeValue } from './health';

const TABS = [['care', 'ดูแล'], ['deals', 'ดีล'], ['timeline', 'ประวัติ'], ['contacts', 'ผู้ติดต่อ'], ['profile', 'ข้อมูล']];

function DealsTab({ deals }) {
  const navigate = useNavigate();
  const setPendingOpenDeal = useAppStore((s) => s.setPendingOpenDeal);
  if (!deals.length) return <p className="text-sm text-ink-3">ยังไม่มีดีลกับลูกค้ารายนี้</p>;
  const isClosed = (d) => ['won', 'lost'].includes(d.stage);
  const sorted = [...deals].sort((a, b) => isClosed(a) - isClosed(b) || Number(b.value || 0) - Number(a.value || 0));
  return (
    <ul className="divide-y divide-line border-y border-line">
      {sorted.map((deal) => (
        <li key={deal.id}>
          <button type="button" onClick={() => { setPendingOpenDeal(deal); navigate('/pipeline'); }} className="flex w-full items-center gap-3 py-3 text-left hover:bg-sunken/60">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-ink">{deal.title}</span>
              <span className="block text-[13px] text-ink-3">
                {isClosed(deal)
                  ? `ปิดเมื่อ ${formatThaiDate(deal.actual_close_date)}`
                  : `โอกาส ${deal.probability || 0}%${deal.expected_close_date ? ` · ปิด ${formatThaiDate(deal.expected_close_date)}` : ''}`}
              </span>
            </span>
            <span className="text-right">
              <span className="block text-sm font-medium tabular-nums text-ink">{formatFullCurrency(deal.value)}</span>
              <Tag tone={{ won: 'good', lost: 'bad' }[deal.stage]}>{STAGE_LABELS[deal.stage] || deal.stage}</Tag>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function CareTab({ customer }) {
  const [ai, setAi] = useState({ status: 'idle' });
  const { canUsePremiumFeatures } = useSubscription();
  const { premium } = useAccessGuard();
  const { score = 0, winRate = 0, riskCount = 0, inactiveDays, nextAction } = customer.health || {};
  const quiet = inactiveDays == null ? 'ยังไม่มีบันทึก' : inactiveDays ? `${inactiveDays} วัน` : 'คุยวันนี้';
  const upgrade = suggestTierUpgrade(customer.dealStats.wonValue || 0, customer.tier);

  const ask = () => premium(async () => {
    setAi({ status: 'loading' });
    const text = aiText(await callGeminiAPI(`แนะนำวิธีดูแลลูกค้า B2B รายนี้เป็นภาษาไทย 4 ข้อ ข้อละไม่เกินสองประโยค ใช้เฉพาะข้อมูลที่ให้ ไม่ใช้เครื่องหมาย markdown
ลูกค้า: ${customer.company || customer.name}
อุตสาหกรรม: ${customer.industry || 'ไม่ระบุ'} ระดับ: ${customer.tier}
ยอดที่ปิดได้: ${formatFullCurrency(customer.dealStats.wonValue)} ดีลที่เปิดอยู่: ${formatFullCurrency(customer.dealStats.activeValue)}
จำนวนดีลทั้งหมด: ${customer.dealStats.total} อัตราปิดได้: ${winRate}% ไม่มีความเคลื่อนไหวมา: ${quiet}`));
    setAi(text ? { status: 'done', text } : { status: 'error' });
  });

  return (
    <div className="space-y-6">
      {nextAction && (
        <section>
          <h3 className="text-[15px] font-semibold text-ink">ควรทำต่อ</h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-2">{nextAction}</p>
          {upgrade?.shouldUpgrade && <p className="mt-2 text-[13px] text-ink-2">ยอดซื้อถึงเกณฑ์ {upgrade.suggestedTier} แล้ว เปลี่ยนระดับได้ในแท็บข้อมูล</p>}
        </section>
      )}
      <dl className="divide-y divide-line border-y border-line text-sm">
        {[
          ['คะแนนความสัมพันธ์', `${score} จาก 100`],
          ['อัตราปิดได้', customer.dealStats.won + customer.dealStats.lost ? `${winRate}%` : 'ยังไม่มีดีลที่จบ'],
          ['เงียบมา', quiet],
          ['ดีลที่เสี่ยง', `${riskCount} ดีล`],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2.5"><dt className="text-ink-2">{label}</dt><dd className="font-medium tabular-nums text-ink">{value}</dd></div>
        ))}
      </dl>
      <section>
        {ai.status === 'done' && <p className="mb-3 whitespace-pre-line text-sm leading-relaxed text-ink-2">{ai.text}</p>}
        {ai.status === 'error' && <p role="alert" className="mb-3 text-[13px] text-bad">AI ยังตอบไม่ได้ตอนนี้ ลองใหม่อีกครั้ง</p>}
        <Button variant="outline" size="sm" onClick={ask} disabled={ai.status === 'loading'}>
          {ai.status === 'loading' && <Loader2 size={14} className="animate-spin" />}
          {ai.status === 'done' ? 'ขอคำแนะนำใหม่' : 'ขอคำแนะนำจาก AI'}{!canUsePremiumFeatures && ' (Pro)'}
        </Button>
      </section>
    </div>
  );
}

function PanelBody({ customer, activities, onClose, onSave, onCreate, onRequestDelete }) {
  const [tab, setTab] = useState(customer._fromDeals ? 'profile' : 'care');
  const { guard } = useAccessGuard();
  const navigate = useNavigate();
  const setPendingNewDealCustomer = useAppStore((s) => s.setPendingNewDealCustomer);
  const health = healthOf(customer);

  const addDeal = () => guard(() => {
    setPendingNewDealCustomer({
      id: customer._fromDeals ? null : customer.id,
      name: customer.name,
      company: customer.company || '',
      email: customer.email || '',
      phone: customer.phone || '',
    });
    navigate('/pipeline');
  });

  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 border-b border-line px-5 pt-4 md:px-6">
        <div className="flex items-start gap-3 max-sm:flex-wrap">
          <CompanyTile name={customer.company || customer.name} size="lg" />
          <div className="min-w-0 flex-1 max-sm:basis-2/3">
            <DialogTitle className="text-xl leading-snug">{customer.company || customer.name}</DialogTitle>
            <p className="mt-0.5 truncate text-sm text-ink-3">{[customer.company && customer.name !== customer.company && customer.name, customer.industry, customer.tier].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="-mr-2 -mt-1 flex shrink-0 max-sm:order-first max-sm:-mb-2 max-sm:-mt-2 max-sm:basis-full max-sm:justify-end">
          {customer.phone && <a href={`tel:${customer.phone}`} aria-label="โทรออก" title={customer.phone} className="icon-btn"><Phone size={17} /></a>}
          {customer.email && <a href={`mailto:${customer.email}`} aria-label="ส่งอีเมล" title={customer.email} className="icon-btn"><Mail size={17} /></a>}
          <button type="button" onClick={onClose} aria-label="ปิดหน้าต่าง" className="icon-btn"><X size={18} /></button>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3">
          {[
            ['มูลค่ารวม', formatCurrency(lifetimeValue(customer)), 'text-ink'],
            ['ดีล', `${customer.dealStats.total} (ปิดได้ ${customer.dealStats.won})`, 'text-ink'],
            ['ความสัมพันธ์', health.label, health.text],
          ].map(([label, value, tone]) => (
            <div key={label}>
              <dt className="text-xs text-ink-3">{label}</dt>
              <dd className={cn('text-[15px] font-semibold tabular-nums', tone)}>{value}</dd>
            </div>
          ))}
        </dl>
        <Button size="sm" className="mt-4 w-full" onClick={addDeal}><Plus size={15} /> เพิ่มดีลให้ลูกค้านี้</Button>
        <div className="-mx-5 mt-3 flex overflow-x-auto px-5 no-scrollbar md:-mx-6 md:px-6" role="tablist">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn('-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm transition-colors', tab === id ? 'border-brand font-medium text-ink' : 'border-transparent text-ink-3 hover:text-ink')}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 md:px-6" role="tabpanel">
        {tab === 'care' && <CareTab customer={customer} />}
        {tab === 'deals' && <DealsTab deals={customer.dealStats.deals} />}
        {tab === 'timeline' && <CustomerTimeline customer={customer} activities={activities} />}
        {tab === 'contacts' && <ContactsTab customer={customer} />}
        {tab === 'profile' && (
          <>
            {customer._fromDeals && <p className="mb-4 text-[13px] text-ink-2">ชื่อนี้มาจากดีลของคุณ ยังไม่ได้บันทึกเป็นลูกค้า บันทึกแล้วจะเก็บข้อมูลติดต่อและประวัติรวมไว้ที่เดียวได้</p>}
            <CustomerForm
              customer={customer}
              saveLabel={customer._fromDeals ? 'บันทึกเป็นลูกค้า' : 'บันทึก'}
              onSave={customer._fromDeals ? onCreate : onSave}
              extra={!customer._fromDeals && <Button variant="ghost" className="text-bad hover:text-bad" onClick={() => guard(onRequestDelete)}><Trash2 size={15} /> ลบลูกค้า</Button>}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default function CustomerPanel({ customer, onClose, ...rest }) {
  return (
    <Dialog open={Boolean(customer)} onOpenChange={(open) => !open && onClose()} placement="right" confirmClose>
      <DialogContent showCloseButton={false} onOpenAutoFocus={focusDialogItself}>
        {customer && <PanelBody key={customer.id} customer={customer} onClose={onClose} {...rest} />}
      </DialogContent>
    </Dialog>
  );
}
