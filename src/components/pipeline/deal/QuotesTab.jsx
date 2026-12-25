import { useState } from 'react';
import { Copy, FileText, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAccessGuard } from '../../../hooks/useAccessGuard';
import { useAddActivity } from '../../../hooks/useActivities';
import { useAuth } from '../../../hooks/useAuth';
import { useCompany } from '../../../hooks/useCompany';
import { useCustomers } from '../../../hooks/useCustomers';
import { useDeals } from '../../../hooks/useDeals';
import { useMyProfile } from '../../../hooks/useUserProfiles';
import { formatThaiDate } from '../../../lib/formatters';
import { findCustomer } from '../../../utils/findCustomer';
import { cleanQuote, formatAmount, newQuote, nextQuoteNumber, quotesOf, quoteTotals } from '../../../utils/quote';
import { toISODate } from '../../../utils/workQueue';
import QuoteEditor from '../../quotes/QuoteEditor';
import QuotePreview from '../../quotes/QuotePreview';
import { Button } from '../../ui/Button';
import ConfirmDialog from '../../ui/ConfirmDialog';
import Tag from '../../ui/Tag';

/** Quotations of one deal. They are stored with the deal, so they move and back up with it. */
export default function QuotesTab({ deal, onUpdate }) {
  const { guard } = useAccessGuard();
  const { user } = useAuth();
  const { data: profile } = useMyProfile(user?.id);
  const { data: customers = [] } = useCustomers();
  const { data: deals = [] } = useDeals();
  const addActivity = useAddActivity();
  const company = useCompany();
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null); // id
  const [removing, setRemoving] = useState(null);

  const quotes = quotesOf(deal);
  const allQuotes = deals.flatMap(quotesOf);
  const seller = profile?.full_name || '';
  const today = toISODate(new Date());
  const shown = quotes.find((q) => q.id === viewing);
  const store = (list, changes = {}) => onUpdate(deal.id, { ...changes, metadata: { ...(deal.metadata || {}), quotes: list } });
  const number = () => nextQuoteNumber(deals, company.prefix);

  const create = () => guard(() => setEditing(newQuote({
    deal,
    customer: customers.find((c) => c.id === deal.customer_id) || findCustomer(customers, deal.company),
    profile: company.profile,
    number: number(),
  })));
  const copy = (quote) => guard(() => {
    const fresh = newQuote({ deal, profile: company.profile, number: number() });
    setEditing({ ...quote, id: undefined, number: fresh.number, date: fresh.date, valid_until: fresh.valid_until });
  });

  const save = async (form, dealChanges) => {
    const now = new Date().toISOString();
    const quote = { ...cleanQuote(form), id: form.id || crypto.randomUUID(), created_at: form.created_at || now, updated_at: now };
    await store(form.id ? quotes.map((q) => (q.id === quote.id ? quote : q)) : [quote, ...quotes], { ...dealChanges, last_activity: now });
    if (!form.id) {
      addActivity.mutate({ deal_id: deal.id, type: 'note', title: `ออกใบเสนอราคา ${quote.number} ยอด ฿${formatAmount(quoteTotals(quote).total)}`, completed_at: now, silent: true });
    }
    setEditing(null);
    setViewing(quote.id);
  };

  return (
    <div>
      {quotes.length > 0 ? (
        <>
          <ul className="divide-y divide-line border-y border-line">
            {quotes.map((quote) => (
              <li key={quote.id} className="flex items-center gap-1 py-2">
                <button type="button" onClick={() => setViewing(quote.id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-1.5 text-left hover:bg-sunken">
                  <FileText size={18} className="shrink-0 text-ink-3" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{quote.number}</span>
                    <span className="block truncate text-[13px] text-ink-3">{formatThaiDate(`${quote.date}T12:00:00`)} · {quote.items.length} รายการ</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-medium tabular-nums text-ink">฿{formatAmount(quoteTotals(quote).total)}</span>
                    {quote.valid_until && quote.valid_until < today && <Tag tone="warn">เลยวันยืนราคา</Tag>}
                  </span>
                </button>
                <button type="button" className="icon-btn" aria-label={`แก้ไข ${quote.number}`} onClick={() => guard(() => setEditing(quote))}><Pencil size={15} /></button>
                <button type="button" className="icon-btn" aria-label={`ทำสำเนา ${quote.number}`} onClick={() => copy(quote)}><Copy size={15} /></button>
                <button type="button" className="icon-btn hover:text-bad" aria-label={`ลบ ${quote.number}`} onClick={() => guard(() => setRemoving(quote))}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" className="mt-4" onClick={create}><Plus size={15} /> ออกใบใหม่</Button>
        </>
      ) : (
        <div className="py-8 text-center">
          <p className="text-sm text-ink-2">ออกใบเสนอราคาจากดีลนี้ แล้วพิมพ์หรือบันทึกเป็น PDF ส่งลูกค้าได้เลย</p>
          <Button className="mt-4" onClick={create}><Plus size={16} /> ออกใบเสนอราคา</Button>
        </div>
      )}

      {editing && <QuoteEditor quote={editing} deal={deal} others={allQuotes} onSave={save} onClose={() => setEditing(null)} />}
      {shown && !editing && <QuotePreview quote={shown} seller={seller} onEdit={() => guard(() => setEditing(shown))} onClose={() => setViewing(null)} />}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`ลบ ${removing?.number || ''}?`}
        description="ใบเสนอราคานี้จะหายไปจากดีลและกู้คืนไม่ได้"
        confirmLabel="ลบ"
        onConfirm={() => store(quotes.filter((q) => q.id !== removing.id))}
      />
    </div>
  );
}
