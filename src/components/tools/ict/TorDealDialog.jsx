import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAddActivity } from '../../../hooks/useActivities';
import { useCompany } from '../../../hooks/useCompany';
import { useCustomers } from '../../../hooks/useCustomers';
import { useAddDeal, useDeals } from '../../../hooks/useDeals';
import { useAppStore } from '../../../store/useAppStore';
import { findCustomer } from '../../../utils/findCustomer';
import { cleanQuote, formatAmount, newQuote, nextQuoteNumber, quoteTotals } from '../../../utils/quote';
import { DEFAULT_STAGE_PROBABILITY } from '../../../utils/salesIntelligence';
import { addDays, toISODate } from '../../../utils/workQueue';
import { Button } from '../../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../../ui/Dialog';
import Field from '../../ui/Field';

const SPEC_LINES = 14; // On the quotation; a datasheet would fill the page
const STAGE = 'proposal';

/** Turns the chosen products into a deal with its quotation, then opens it. `lines`: [{ item, product, price }], price before VAT. */
export default function TorDealDialog({ title, lines, skipped, onClose }) {
  const navigate = useNavigate();
  const { data: customers = [] } = useCustomers();
  const { data: deals = [] } = useDeals();
  const company = useCompany();
  const addDeal = useAddDeal();
  const addActivity = useAddActivity();
  const setPendingOpenDeal = useAppStore((s) => s.setPendingOpenDeal);
  const [form, setForm] = useState({ company: '', title: title || '', close: toISODate(addDays(new Date(), 30)) });
  const [error, setError] = useState('');
  const set = (key) => (e) => { setError(''); setForm((f) => ({ ...f, [key]: e.target.value })); };
  const items = lines.map(({ item, product, price }) => ({
    description: [product.name, ...product.spec.split('\n').filter(Boolean).slice(0, SPEC_LINES)].join('\n'),
    qty: item.qty, unit: item.unit, price: price || 0,
  }));
  const totals = quoteTotals({ items });

  const submit = async (e) => {
    e.preventDefault();
    if (addDeal.isPending) return;
    const name = form.company.trim();
    if (!name) { setError('ใส่ชื่อลูกค้า'); return; }
    const customer = findCustomer(customers, name);
    const deal = { title: form.title.trim() || name, company: name, customer_id: customer?.id || null, value: Math.round(totals.net) };
    const now = new Date().toISOString();
    const quote = {
      ...cleanQuote({ ...newQuote({ deal, customer, profile: company.profile, number: nextQuoteNumber(deals, company.prefix) }), items }),
      id: crypto.randomUUID(), created_at: now, updated_at: now,
    };
    try {
      const saved = await addDeal.mutateAsync({
        ...deal, stage: STAGE, probability: DEFAULT_STAGE_PROBABILITY[STAGE], expected_close_date: form.close || null, actual_close_date: null, source: 'direct', metadata: { quotes: [quote] },
      });
      addActivity.mutate({ deal_id: saved.id, type: 'note', title: `ออกใบเสนอราคา ${quote.number} ยอด ฿${formatAmount(totals.total)}`, completed_at: now, silent: true });
      setPendingOpenDeal(saved);
      navigate('/pipeline');
    } catch (err) {
      setError(err?.message || 'บันทึกไม่สำเร็จ ลองอีกครั้ง');
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} confirmClose className="max-w-md">
      <DialogContent className="p-5 md:p-6">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <DialogTitle>สร้างดีลพร้อมใบเสนอราคา</DialogTitle>
            <DialogDescription>{lines.length} รายการ รวม {formatAmount(totals.total)} บาท รวม VAT แล้ว</DialogDescription>
          </div>
          <Field label="ลูกค้า" autoFocus list="tor-companies" value={form.company} onChange={set('company')} placeholder="ชื่อหน่วยงานหรือบริษัท" />
          <datalist id="tor-companies">{customers.map((c) => <option key={c.id} value={c.company || c.name} />)}</datalist>
          <Field label="ชื่อดีล" value={form.title} onChange={set('title')} placeholder="ชื่อโครงการ" />
          <Field label="คาดว่าจะปิด" type="date" value={form.close} onChange={set('close')} />
          {skipped > 0 && <p className="text-[13px] text-warn">อีก {skipped} รายการยังไม่ได้เลือกรุ่น จะไม่อยู่ในใบเสนอราคา</p>}
          {lines.some((l) => !l.price) && <p className="text-[13px] text-warn">บางรุ่นยังไม่มีราคา จะขึ้นเป็น 0 บาท</p>}
          {error && <p role="alert" className="text-[13px] text-bad">{error}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button type="submit" disabled={addDeal.isPending}>{addDeal.isPending ? 'กำลังบันทึก' : 'สร้างดีล'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
